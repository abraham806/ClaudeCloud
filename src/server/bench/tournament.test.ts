import { describe, expect, it } from "vitest";
import { computeStandings } from "@/core";
import { player } from "@/core/fixtures";
import { checkStandings, matchFromExpected } from "./tournament";

const scoring = {
  placementPoints: [
    { from: 1, to: 1, points: 100 },
    { from: 2, to: 2, points: 80 },
  ],
  killPoints: 10,
  tiebreakers: ["wins" as const],
};
const roster = [
  { id: "a", name: "Alpha", players: [player("a1", "A1")] },
  { id: "b", name: "Bravo", players: [player("b1", "B1")] },
  { id: "y", name: "Y", players: [] },
  { id: "z", name: "Z", players: [] },
];

describe("matchFromExpected", () => {
  it("converts players and keeps team-level kills as unattributed", () => {
    const m = matchFromExpected(
      {
        teams: [
          {
            team_id: "a",
            placement: 1,
            players: [{ name: "A1", player_id: "a1", kills: 3 }],
            team_kills: 5,
          },
          { team_id: "b", placement: 2, players: [], team_kills: 4 },
        ],
      },
      3,
    );
    expect(m.matchNumber).toBe(3);
    expect(m.teams[0]).toMatchObject({
      unattributedKills: 2,
      players: [{ rawName: "A1", nameOnPoster: "A1", kills: 3 }],
    });
    expect(m.teams[1].unattributedKills).toBe(4);
  });

  it("rejects team kills below the sum of the players", () => {
    expect(() =>
      matchFromExpected(
        {
          teams: [
            {
              team_id: "a",
              placement: 1,
              players: [{ name: "A1", player_id: "a1", kills: 3 }],
              team_kills: 1,
            },
          ],
        },
        1,
      ),
    ).toThrow(/team_kills/);
  });
});

describe("checkStandings", () => {
  const standings = computeStandings({ scoring, posterNameSource: "ingame" }, roster, [
    matchFromExpected(
      {
        teams: [
          { team_id: "a", placement: 1, players: [], team_kills: 2 },
          { team_id: "b", placement: 2, players: [], team_kills: 0 },
        ],
      },
      1,
    ),
  ]);
  const official = [
    { rank: 1, team_id: "a", matches: 1, placement_points: 100, kills: 2, total: 120 },
    { rank: 2, team_id: "b", matches: 1, placement_points: 80, kills: 0, total: 80 },
    { rank: 3, team_id: "y", matches: 0, placement_points: 0, kills: 0, total: 0 },
    { rank: 4, team_id: "z", matches: 0, placement_points: 0, kills: 0, total: 0 },
  ];

  it("accepts an identical ranking, with tied teams numbered one after the other", () => {
    expect(checkStandings(standings, official).every((r) => r.ok)).toBe(true);
  });

  it("flags any difference", () => {
    const wrong = official.map((o) => (o.team_id === "b" ? { ...o, kills: 1 } : o));
    expect(
      checkStandings(standings, wrong)
        .filter((r) => !r.ok)
        .map((r) => r.teamId),
    ).toEqual(["b"]);
  });

  it("flags a team missing from the official ranking", () => {
    const rows = checkStandings(standings, official.slice(0, 3));
    expect(rows.find((r) => r.teamId === "z")).toMatchObject({ official: null, ok: false });
  });
});
