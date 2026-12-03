import { describe, expect, it } from "vitest";
import { match, player, simpleTeams } from "./fixtures";
import { DEFAULT_SCORING } from "./scoring";
import type { MatchResult, Scoring, Team } from "./schemas";
import { computeStandings } from "./standings";

/** Small preset that makes tie scenarios easy to build. */
const SMALL: Scoring = {
  placementPoints: [
    { from: 1, to: 1, points: 10 },
    { from: 2, to: 2, points: 6 },
    { from: 3, to: 3, points: 4 },
    { from: 4, to: 4, points: 3 },
    { from: 5, to: 5, points: 2 },
    { from: 6, to: 6, points: 1 },
  ],
  killPoints: 1,
  tiebreakers: ["wins", "totalKills", "bestPlacement", "lastMatchPlacement"],
};
const T = (scoring: Scoring = SMALL, posterNameSource: "ingame" | "registered" = "ingame") => ({
  scoring,
  posterNameSource,
});
const order = (s: ReturnType<typeof computeStandings>) => s.teams.map((t) => t.teamId);

describe("computeStandings — basics", () => {
  it("sums points over 3 matches with the default preset", () => {
    const teams = simpleTeams("A", "B", "C");
    const s = computeStandings(T(DEFAULT_SCORING), teams, [
      match(1, [
        ["A", 1, 5],
        ["B", 2, 3],
        ["C", 3, 0],
      ]),
      match(2, [
        ["A", 3, 1],
        ["B", 1, 6],
        ["C", 2, 2],
      ]),
      match(3, [
        ["A", 2, 2],
        ["B", 4, 0],
        ["C", 1, 4],
      ]),
    ]);
    // A: 15+10+12 = 37 + 8 kills = 45 ; B: 12+15+8 = 35 + 9 = 44 ; C: 10+12+15 = 37 + 6 = 43
    expect(
      s.teams.map((t) => [t.teamId, t.placementPoints, t.killPoints, t.total, t.rank]),
    ).toEqual([
      ["A", 37, 8, 45, 1],
      ["B", 35, 9, 44, 2],
      ["C", 37, 6, 43, 3],
    ]);
    expect(s.teams[0].perMatch.map((m) => m.total)).toEqual([20, 11, 14]);
    expect(s.teams[0].wins).toBe(1);
    expect(s.teams[0].bestPlacement).toBe(1);
    expect(s.teams[0].lastMatchPlacement).toBe(2);
  });

  it("gives 0 point to a team absent from a match and still lists it", () => {
    const teams = simpleTeams("A", "B", "C");
    const s = computeStandings(T(), teams, [
      match(1, [
        ["A", 1, 2],
        ["B", 2, 0],
      ]),
      match(2, [
        ["A", 2, 0],
        ["B", 1, 1],
        ["C", 3, 0],
      ]),
    ]);
    const c = s.teams.find((t) => t.teamId === "C")!;
    expect(c.perMatch[0]).toEqual({
      matchNumber: 1,
      placement: null,
      placementPoints: 0,
      kills: 0,
      killPoints: 0,
      penaltyPoints: 0,
      total: 0,
    });
    expect(c.total).toBe(4);
    expect(c.matchesPlayed).toBe(1);
    expect(order(s)).toEqual(["A", "B", "C"]);
  });

  it("lists a team that played no match at all with 0 point", () => {
    const s = computeStandings(T(), simpleTeams("A", "Z"), [match(1, [["A", 1, 0]])]);
    const z = s.teams.find((t) => t.teamId === "Z")!;
    expect(z.total).toBe(0);
    expect(z.bestPlacement).toBeNull();
    expect(z.lastMatchPlacement).toBeNull();
    expect(z.rank).toBe(2);
  });

  it("handles a 5-match tournament given out of order", () => {
    const teams = simpleTeams("A", "B");
    const matches: MatchResult[] = [
      match(5, [
        ["A", 2, 1],
        ["B", 1, 0],
      ]),
      match(1, [
        ["A", 1, 3],
        ["B", 2, 2],
      ]),
      match(3, [
        ["A", 1, 0],
        ["B", 2, 0],
      ]),
      match(2, [
        ["A", 2, 0],
        ["B", 1, 4],
      ]),
      match(4, [
        ["A", 3, 2],
        ["B", 4, 1],
      ]),
    ];
    const s = computeStandings(T(), teams, matches);
    const a = s.teams.find((t) => t.teamId === "A")!;
    expect(a.perMatch.map((m) => m.matchNumber)).toEqual([1, 2, 3, 4, 5]);
    // A: 10+6+10+4+6 = 36 + 6 kills = 42 ; B: 6+10+6+3+10 = 35 + 7 = 42 → tie, A has 2 wins vs 2 → kills: B 7 > A 6
    expect(a.total).toBe(42);
    expect(a.lastMatchPlacement).toBe(2);
    expect(order(s)).toEqual(["B", "A"]);
  });

  it("throws on duplicate match numbers or unknown teams", () => {
    const teams = simpleTeams("A");
    expect(() =>
      computeStandings(T(), teams, [match(1, [["A", 1, 0]]), match(1, [["A", 1, 0]])]),
    ).toThrow();
    expect(() => computeStandings(T(), teams, [match(1, [["X", 1, 0]])])).toThrow(/inconnue/);
  });
});

describe("computeStandings — tie-breakers, level by level", () => {
  it("1. equal points → more wins first", () => {
    const s = computeStandings(T(), simpleTeams("A", "B", "C"), [
      match(1, [
        ["A", 1, 0],
        ["B", 2, 1],
        ["C", 3, 0],
      ]),
      match(2, [
        ["A", 6, 0],
        ["B", 3, 0],
        ["C", 1, 0],
      ]),
    ]);
    // A = 11 (1 win), B = 6+1+4 = 11 (0 win)
    expect(s.teams.find((t) => t.teamId === "A")!.total).toBe(11);
    expect(s.teams.find((t) => t.teamId === "B")!.total).toBe(11);
    expect(order(s).indexOf("A")).toBeLessThan(order(s).indexOf("B"));
  });

  it("2. equal points and wins → more kills first", () => {
    // A: 2nd (6) + 3 kills + 4th (3) = 12, 3 kills ; B: 3rd (4) + 2 kills + 2nd (6) = 12, 2 kills
    const s = computeStandings(T(), simpleTeams("A", "B"), [
      match(1, [
        ["A", 2, 3],
        ["B", 3, 2],
      ]),
      match(2, [
        ["A", 4, 0],
        ["B", 2, 0],
      ]),
    ]);
    expect(s.teams.map((t) => [t.teamId, t.total, t.wins, t.totalKills])).toEqual([
      ["A", 12, 0, 3],
      ["B", 12, 0, 2],
    ]);
  });

  it("3. equal points, wins and kills → best single placement first", () => {
    // A: 2nd + 6th = 7 ; B: 3rd + 4th = 7 ; 1 kill each per match
    const s = computeStandings(T(), simpleTeams("A", "B"), [
      match(1, [
        ["A", 2, 1],
        ["B", 3, 1],
      ]),
      match(2, [
        ["A", 6, 1],
        ["B", 4, 1],
      ]),
    ]);
    expect(s.teams.map((t) => [t.teamId, t.total, t.totalKills, t.bestPlacement])).toEqual([
      ["A", 9, 2, 2],
      ["B", 9, 2, 3],
    ]);
    expect(s.teams[0].rank).toBe(1);
    expect(s.teams[1].rank).toBe(2);
  });

  it("4. still equal → better placement in the last match first", () => {
    const s = computeStandings(T(), simpleTeams("A", "B"), [
      match(1, [
        ["A", 2, 1],
        ["B", 4, 1],
      ]),
      match(2, [
        ["A", 4, 1],
        ["B", 2, 1],
      ]),
    ]);
    expect(order(s)).toEqual(["B", "A"]);
    expect(s.teams.every((t) => !t.tied)).toBe(true);
  });

  it("a team absent from the last match loses the last tie-breaker", () => {
    const s = computeStandings(T(), simpleTeams("A", "B", "C"), [
      match(1, [
        ["A", 1, 0],
        ["B", 3, 0],
        ["C", 2, 0],
      ]),
      match(2, [
        ["B", 1, 0],
        ["C", 2, 0],
      ]),
    ]);
    // A = 10 (1 win, best 1, absent last) ; B = 4+10 = 14 ; C = 12 → no tie here; check A's last placement
    expect(s.teams.find((t) => t.teamId === "A")!.lastMatchPlacement).toBeNull();
  });

  it("5. equal on every criterion → shared rank, next rank skipped", () => {
    const scoring: Scoring = { ...SMALL, tiebreakers: ["wins", "totalKills", "bestPlacement"] };
    const s = computeStandings(T(scoring), simpleTeams("A", "B", "C"), [
      match(1, [
        ["A", 2, 1],
        ["B", 4, 1],
        ["C", 5, 0],
      ]),
      match(2, [
        ["A", 4, 1],
        ["B", 2, 1],
        ["C", 5, 0],
      ]),
    ]);
    expect(s.teams.map((t) => [t.teamId, t.rank, t.tied])).toEqual([
      ["A", 1, true],
      ["B", 1, true],
      ["C", 3, false],
    ]);
  });

  it("follows the configured tie-breaker order", () => {
    // A: 1 win, 0 kills ; B: 0 win, 4 kills ; same total
    const matches = [
      match(1, [
        ["A", 1, 0],
        ["B", 3, 4],
      ]),
      match(2, [
        ["A", 6, 0],
        ["B", 5, 0],
      ]),
    ];
    // A = 11 ; B = 4+4+2 = 10 → make B equal by giving 1 more kill
    matches[1].teams[1].players[0].kills = 1;
    const winsFirst = computeStandings(T(), simpleTeams("A", "B"), matches);
    const killsFirst = computeStandings(
      T({ ...SMALL, tiebreakers: ["totalKills", "wins"] }),
      simpleTeams("A", "B"),
      matches,
    );
    expect(winsFirst.teams[0].total).toBe(winsFirst.teams[1].total);
    expect(order(winsFirst)).toEqual(["A", "B"]);
    expect(order(killsFirst)).toEqual(["B", "A"]);
  });
});

describe("computeStandings — players, subs and MVP", () => {
  const roster: Team[] = [
    {
      id: "L",
      name: "Lions",
      players: [
        player("l1", "Lion🔥221"),
        player("l2", "Moussa10"),
        player("l3", "PapeSub", { isSub: true }),
      ],
    },
    { id: "R", name: "Raptors", players: [player("r1", "𝕏_𝓡𝓪𝓹𝓽𝓸𝓻")] },
  ];
  const matches: MatchResult[] = [
    {
      matchNumber: 1,
      teams: [
        {
          teamId: "L",
          placement: 1,
          players: [
            { rawName: "Lion🔥221", playerId: "l1", nameOnPoster: "Lion🔥221", kills: 3 },
            { rawName: "Moussa10", playerId: "l2", nameOnPoster: "Moussa10", kills: 2 },
          ],
        },
        {
          teamId: "R",
          placement: 2,
          players: [{ rawName: "𝕏_𝓡𝓪𝓹𝓽𝓸𝓻", playerId: "r1", nameOnPoster: "𝕏_𝓡𝓪𝓹𝓽𝓸𝓻", kills: 5 }],
        },
      ],
    },
    {
      matchNumber: 2,
      teams: [
        {
          teamId: "L",
          placement: 2,
          players: [
            // l1 changed name between matches; registered sub plays; unregistered sub plays.
            { rawName: "KingLion", playerId: "l1", nameOnPoster: "KingLion", kills: 4 },
            { rawName: "PapeSub", playerId: "l3", nameOnPoster: "PapeSub", kills: 1 },
            { rawName: "ツNewGuy", playerId: null, nameOnPoster: "ツNewGuy", kills: 2 },
          ],
        },
        {
          teamId: "R",
          placement: 1,
          players: [{ rawName: "𝕏_𝓡𝓪𝓹𝓽𝓸𝓻", playerId: "r1", nameOnPoster: "𝕏_𝓡𝓪𝓹𝓽𝓸𝓻", kills: 1 }],
        },
      ],
    },
  ];

  it("counts kills of registered and unregistered substitutes for the team", () => {
    const s = computeStandings(T(), roster, matches);
    const lions = s.teams.find((t) => t.teamId === "L")!;
    expect(lions.totalKills).toBe(12);
    expect(lions.players.map((p) => [p.name, p.kills])).toEqual([
      ["KingLion", 7],
      ["Moussa10", 2],
      ["ツNewGuy", 2],
      ["PapeSub", 1],
    ]);
    expect(lions.players.find((p) => p.playerId === null)!.killsByMatch).toEqual({ 2: 2 });
  });

  it("uses the latest in-game name by default, the registered name on option", () => {
    const ingame = computeStandings(T(), roster, matches);
    const registered = computeStandings(T(SMALL, "registered"), roster, matches);
    expect(ingame.mvps.map((p) => p.name)).toEqual(["KingLion"]);
    expect(registered.mvps.map((p) => p.name)).toEqual(["Lion🔥221"]);
    // Unlinked players keep their in-game name in both modes.
    expect(
      registered.teams.find((t) => t.teamId === "L")!.players.some((p) => p.name === "ツNewGuy"),
    ).toBe(true);
  });

  it("MVP = most kills over the tournament; ties give several MVPs", () => {
    const s = computeStandings(T(), roster, matches);
    expect(s.mvps).toHaveLength(1);
    expect(s.mvps[0].kills).toBe(7);
    const tied = structuredClone(matches);
    tied[1].teams[1].players[0].kills = 2; // raptor: 5 + 2 = 7, like KingLion
    const s2 = computeStandings(T(), roster, tied);
    expect(s2.mvps.map((p) => p.playerId).sort()).toEqual(["l1", "r1"]);
  });

  it("no MVP when nobody scored", () => {
    const s = computeStandings(T(), simpleTeams("A"), [match(1, [["A", 1, 0]])]);
    expect(s.mvps).toEqual([]);
  });
});

describe("computeStandings — solo mode", () => {
  it("ranks individual players (teams of one)", () => {
    const solo: Team[] = [
      { id: "s1", name: "꧁ᴮᴼˢˢ亗Ndiaye꧂", players: [player("p1", "꧁ᴮᴼˢˢ亗Ndiaye꧂")] },
      { id: "s2", name: "ツＳＥＮ★", players: [player("p2", "ツＳＥＮ★")] },
      { id: "s3", name: "乂Ғ尺乂", players: [player("p3", "乂Ғ尺乂")] },
    ];
    const one = (n: number, rows: [string, string, number, number][]): MatchResult => ({
      matchNumber: n,
      teams: rows.map(([teamId, pid, placement, kills]) => ({
        teamId,
        placement,
        players: [
          {
            rawName: pid,
            playerId: pid,
            nameOnPoster: solo.find((t) => t.id === teamId)!.name,
            kills,
          },
        ],
      })),
    });
    const s = computeStandings(T(DEFAULT_SCORING), solo, [
      one(1, [
        ["s1", "p1", 1, 6],
        ["s2", "p2", 2, 3],
        ["s3", "p3", 30, 0],
      ]),
      one(2, [
        ["s1", "p1", 9, 1],
        ["s2", "p2", 1, 8],
        ["s3", "p3", 2, 2],
      ]),
      one(3, [
        ["s1", "p1", 3, 2],
        ["s2", "p2", 14, 0],
        ["s3", "p3", 1, 5],
      ]),
    ]);
    // s1: 15+3+10 = 28 + 9 = 37 ; s2: 12+15+1 = 28 + 11 = 39 ; s3: 0+12+15 = 27 + 7 = 34
    expect(s.teams.map((t) => [t.teamName, t.total])).toEqual([
      ["ツＳＥＮ★", 39],
      ["꧁ᴮᴼˢˢ亗Ndiaye꧂", 37],
      ["乂Ғ尺乂", 34],
    ]);
    expect(s.mvps[0].name).toBe("ツＳＥＮ★");
  });
});

describe("computeStandings — penalties and team-level kills", () => {
  it("applies penalties to the total and reports them", () => {
    const m = match(1, [
      ["A", 1, 0],
      ["B", 2, 0],
    ]);
    m.teams[0].penaltyPoints = 20;
    const s = computeStandings(T(), simpleTeams("A", "B"), [m]);
    const a = s.teams.find((t) => t.teamId === "A")!;
    expect(a).toMatchObject({ placementPoints: 10, penaltyPoints: 20, total: -10 });
    expect(a.perMatch[0].penaltyPoints).toBe(20);
    expect(order(s)).toEqual(["B", "A"]);
  });

  it("team-level kills count for the team but never for a player or the MVP", () => {
    const m: MatchResult = {
      matchNumber: 1,
      teams: [{ teamId: "A", placement: 1, players: [], unattributedKills: 9 }],
    };
    const s = computeStandings(T(), simpleTeams("A"), [m]);
    expect(s.teams[0]).toMatchObject({ totalKills: 9, killPoints: 9, total: 19 });
    expect(s.teams[0].players).toEqual([]);
    expect(s.mvps).toEqual([]);
  });
});

describe("computeStandings — teams that never played", () => {
  it("are fully tied: shared rank, flagged as tied (regression: ∞ − ∞ = NaN)", () => {
    const s = computeStandings(T(), simpleTeams("A", "Y", "Z", "W"), [match(1, [["A", 1, 0]])]);
    expect(s.teams.map((t) => [t.teamId, t.rank, t.tied])).toEqual([
      ["A", 1, false],
      ["W", 2, true],
      ["Y", 2, true],
      ["Z", 2, true],
    ]);
  });

  it("rank after a played team that is absent from the last match", () => {
    const s = computeStandings(
      T({ ...SMALL, tiebreakers: ["lastMatchPlacement"] }),
      simpleTeams("A", "B"),
      [
        match(1, [
          ["A", 1, 0],
          ["B", 2, 4],
        ]),
        match(2, [["B", 3, 0]]),
      ],
    );
    // A = 10, B = 6 + 4 + 4 = 14: no tie; check null handling does not throw
    expect(s.teams[0].teamId).toBe("B");
  });
});
