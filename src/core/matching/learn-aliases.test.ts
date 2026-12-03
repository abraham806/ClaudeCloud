import { describe, expect, it } from "vitest";
import { HARD_NAMES, sampleRoster } from "../fixtures";
import type { MatchResult } from "../schemas";
import { learnAliases } from "./learn-aliases";
import { matchName } from "./match-name";

const validated: MatchResult = {
  matchNumber: 1,
  teams: [
    {
      teamId: "t_lions",
      placement: 1,
      players: [
        // Renamed player, confirmed by the organizer.
        { rawName: "ᴷⁱⁿᵍ_Simba", playerId: "p_lion", nameOnPoster: "ᴷⁱⁿᵍ_Simba", kills: 5 },
        // Partial reading fixed by pasting the exact name.
        {
          rawName: "꧁ᴮᴼˢˢ亗Ndi�ye꧂",
          playerId: "p_boss",
          nameOnPoster: "꧁ᴮᴼˢˢ亗Ndiaye꧂ ",
          kills: 3,
        },
        // Already known name.
        { rawName: "Moussa10", playerId: "p_moussa", nameOnPoster: "Moussa10", kills: 1 },
        // Unregistered substitute.
        { rawName: "NewGuy", playerId: null, nameOnPoster: "NewGuy", kills: 0 },
      ],
    },
  ],
};

describe("learnAliases", () => {
  it("adds new validated names as aliases, with their exact characters", () => {
    const { roster, added } = learnAliases(validated, sampleRoster());
    expect(added).toEqual([{ playerId: "p_lion", alias: "ᴷⁱⁿᵍ_Simba" }]);
    const lion = roster[0].players.find((p) => p.id === "p_lion")!;
    expect(lion.aliases).toEqual(["ᴷⁱⁿᵍ_Simba"]);
    expect(lion.displayName).toBe(HARD_NAMES.lion);
  });

  it("never learns partial readings, duplicates or unlinked players", () => {
    const { roster } = learnAliases(validated, sampleRoster());
    const boss = roster[0].players.find((p) => p.id === "p_boss")!;
    expect(boss.aliases).toEqual(["BOSS Ndiaye"]); // exact name (trimmed) is already the display name
    expect(roster[0].players).toHaveLength(5);
    expect(
      roster.flatMap((t) => t.players.flatMap((p) => p.aliases)).some((a) => a.includes("�")),
    ).toBe(false);
  });

  it("is pure and idempotent", () => {
    const original = sampleRoster();
    const snapshot = structuredClone(original);
    const once = learnAliases(validated, original);
    expect(original).toEqual(snapshot);
    const twice = learnAliases(validated, once.roster);
    expect(twice.added).toEqual([]);
    expect(twice.roster).toEqual(once.roster);
  });

  it("makes the next tournament recognize the new name exactly", () => {
    expect(matchName("ᴷⁱⁿᵍ_Simba", sampleRoster())).toEqual([]);
    const { roster } = learnAliases(validated, sampleRoster());
    expect(matchName("ᴷⁱⁿᵍ_Simba", roster)[0]).toMatchObject({ playerId: "p_lion", kind: "exact" });
  });
});
