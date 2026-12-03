import { describe, expect, it } from "vitest";
import { DEFAULT_SCORING, computeMatchPoints, placementPointsFor } from "./scoring";
import { ScoringSchema, TournamentSchema } from "./schemas";

describe("default scoring preset", () => {
  it.each([
    [1, 15],
    [2, 12],
    [3, 10],
    [4, 8],
    [5, 7],
    [6, 6],
    [7, 5],
    [8, 4],
    [9, 3],
    [10, 2],
    [11, 1],
    [12, 1],
    [13, 1],
    [14, 1],
    [15, 0],
    [50, 0],
  ])("place %i → %i points", (place, points) => {
    expect(placementPointsFor(place, DEFAULT_SCORING)).toBe(points);
  });

  it("is a valid Scoring", () => {
    expect(ScoringSchema.safeParse(DEFAULT_SCORING).success).toBe(true);
  });
});

describe("ScoringSchema", () => {
  it("rejects overlapping placement ranges", () => {
    const r = ScoringSchema.safeParse({
      placementPoints: [
        { from: 1, to: 3, points: 10 },
        { from: 3, to: 5, points: 5 },
      ],
      killPoints: 1,
      tiebreakers: [],
    });
    expect(r.success).toBe(false);
  });

  it("rejects an inverted range and duplicate tie-breakers", () => {
    expect(
      ScoringSchema.safeParse({
        placementPoints: [{ from: 5, to: 2, points: 1 }],
        killPoints: 1,
        tiebreakers: [],
      }).success,
    ).toBe(false);
    expect(
      ScoringSchema.safeParse({ placementPoints: [], killPoints: 1, tiebreakers: ["wins", "wins"] })
        .success,
    ).toBe(false);
  });
});

describe("TournamentSchema", () => {
  it("fills defaults (2 subs, in-game names on the poster)", () => {
    const t = TournamentSchema.parse({
      id: "tour_1",
      name: "Coupe de Dakar",
      date: "2026-12-03",
      mode: "squad",
      teamSize: 4,
      matchCount: 3,
      scoring: DEFAULT_SCORING,
    });
    expect(t.maxSubs).toBe(2);
    expect(t.posterNameSource).toBe("ingame");
  });
});

describe("computeMatchPoints", () => {
  it("adds placement points and kill points from every player", () => {
    const pts = computeMatchPoints(
      {
        matchNumber: 1,
        teams: [
          {
            teamId: "a",
            placement: 1,
            players: [
              { rawName: "x", playerId: "p1", nameOnPoster: "x", kills: 4 },
              { rawName: "y", playerId: null, nameOnPoster: "y", kills: 2 },
            ],
          },
          {
            teamId: "b",
            placement: 12,
            players: [{ rawName: "z", playerId: "p3", nameOnPoster: "z", kills: 0 }],
          },
        ],
      },
      DEFAULT_SCORING,
    );
    expect(pts).toEqual([
      {
        teamId: "a",
        placement: 1,
        kills: 6,
        placementPoints: 15,
        killPoints: 6,
        penaltyPoints: 0,
        total: 21,
      },
      {
        teamId: "b",
        placement: 12,
        kills: 0,
        placementPoints: 1,
        killPoints: 0,
        penaltyPoints: 0,
        total: 1,
      },
    ]);
  });

  it("applies a custom kill value", () => {
    const [p] = computeMatchPoints(
      {
        matchNumber: 1,
        teams: [
          {
            teamId: "a",
            placement: 20,
            players: [{ rawName: "x", playerId: null, nameOnPoster: "x", kills: 3 }],
          },
        ],
      },
      { ...DEFAULT_SCORING, killPoints: 2 },
    );
    expect(p.total).toBe(6);
  });
});

describe("penalties and team-level kills", () => {
  it("removes penalty points from the match total", () => {
    const [p] = computeMatchPoints(
      {
        matchNumber: 1,
        teams: [
          {
            teamId: "a",
            placement: 1,
            players: [{ rawName: "x", playerId: null, nameOnPoster: "x", kills: 3 }],
            penaltyPoints: 40,
            penaltyReason: "Ravager Launcher",
          },
        ],
      },
      DEFAULT_SCORING,
    );
    expect(p).toMatchObject({ placementPoints: 15, killPoints: 3, penaltyPoints: 40, total: -22 });
  });

  it("counts kills known only at team level", () => {
    const [p] = computeMatchPoints(
      {
        matchNumber: 3,
        teams: [{ teamId: "a", placement: 2, players: [], unattributedKills: 41 }],
      },
      { ...DEFAULT_SCORING, killPoints: 10 },
    );
    expect(p).toMatchObject({ kills: 41, killPoints: 410, total: 422 });
  });

  it("accepts penalty presets in the scoring", () => {
    const r = ScoringSchema.safeParse({
      ...DEFAULT_SCORING,
      penaltyPresets: [
        { label: "Arme interdite", points: 20 },
        { label: "Ravager Launcher", points: 40 },
      ],
    });
    expect(r.success).toBe(true);
    expect(
      ScoringSchema.safeParse({ ...DEFAULT_SCORING, penaltyPresets: [{ label: "x", points: -5 }] })
        .success,
    ).toBe(false);
  });
});
