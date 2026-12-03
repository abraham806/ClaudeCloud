import { describe, expect, it } from "vitest";
import { ExtractionResultSchema, MatchResultSchema } from "./schemas";

describe("ExtractionResultSchema", () => {
  it("accepts the example of prompts/extraction-v1.md", () => {
    const example = {
      screens: [{ index: 0, screen_type: "ranking", notes: "" }],
      teams: [
        {
          placement: 1,
          matched_team_id: "t_12",
          displayed_team_kills: 14,
          displayed_points: null,
          incomplete: false,
          players: [
            {
              raw_name: "꧁ᴮᴼˢˢ亗Ndiaye꧂",
              matched_player_id: "p_45",
              name_confidence: 0.92,
              kills: 6,
              source_screens: [0, 1],
            },
          ],
        },
      ],
      warnings: [],
    };
    expect(ExtractionResultSchema.parse(example)).toEqual(example);
  });

  it("rejects an out-of-range confidence", () => {
    const bad = {
      screens: [],
      teams: [
        {
          placement: 1,
          matched_team_id: null,
          displayed_team_kills: null,
          displayed_points: null,
          incomplete: false,
          players: [
            {
              raw_name: "A",
              matched_player_id: null,
              name_confidence: 1.5,
              kills: 0,
              source_screens: [],
            },
          ],
        },
      ],
      warnings: [],
    };
    expect(ExtractionResultSchema.safeParse(bad).success).toBe(false);
  });
});

describe("MatchResultSchema", () => {
  const p = { rawName: "A", playerId: null, nameOnPoster: "A", kills: 0 };
  it("accepts a valid match", () => {
    expect(
      MatchResultSchema.safeParse({
        matchNumber: 1,
        teams: [
          { teamId: "a", placement: 1, players: [p] },
          { teamId: "b", placement: 2, players: [p] },
        ],
      }).success,
    ).toBe(true);
  });
  it("rejects duplicate placements, duplicate teams and negative kills", () => {
    expect(
      MatchResultSchema.safeParse({
        matchNumber: 1,
        teams: [
          { teamId: "a", placement: 1, players: [p] },
          { teamId: "b", placement: 1, players: [p] },
        ],
      }).success,
    ).toBe(false);
    expect(
      MatchResultSchema.safeParse({
        matchNumber: 1,
        teams: [
          { teamId: "a", placement: 1, players: [p] },
          { teamId: "a", placement: 2, players: [p] },
        ],
      }).success,
    ).toBe(false);
    expect(
      MatchResultSchema.safeParse({
        matchNumber: 1,
        teams: [{ teamId: "a", placement: 1, players: [{ ...p, kills: -1 }] }],
      }).success,
    ).toBe(false);
  });
});
