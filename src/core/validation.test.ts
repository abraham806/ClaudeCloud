import { describe, expect, it } from "vitest";
import { HARD_NAMES, extraction, xPlayer, xTeam } from "./fixtures";
import { sameReading, validateExtraction } from "./validation";

const squad = { teamSize: 4 };
const codes = (issues: { code: string }[]) => issues.map((i) => i.code);

describe("validateExtraction — schema", () => {
  it("accepts a clean reading", () => {
    const v = validateExtraction(
      extraction([
        xTeam(1, [xPlayer(HARD_NAMES.boss, 4), xPlayer(HARD_NAMES.lion, 2)], {
          displayed_team_kills: 6,
        }),
        xTeam(2, [xPlayer(HARD_NAMES.raptor, 1)], { incomplete: true }),
      ]),
      squad,
    );
    expect(v.ok).toBe(true);
    expect(v.errors).toEqual([]);
    expect(codes(v.warnings)).toEqual(["team_incomplete"]);
    expect(v.data!.teams[0].players[0].raw_name).toBe(HARD_NAMES.boss);
  });

  it("rejects a reading that does not match the schema", () => {
    const v = validateExtraction({ teams: [{ placement: "1st" }] }, squad);
    expect(v.ok).toBe(false);
    expect(v.data).toBeNull();
    expect(v.errors.length).toBeGreaterThan(0);
    expect(v.errors.every((e) => e.code === "schema")).toBe(true);
  });

  it("rejects non-JSON-object input", () => {
    expect(validateExtraction("not json", squad).ok).toBe(false);
    expect(validateExtraction(null, squad).ok).toBe(false);
  });

  it("passes the AI's own warnings through", () => {
    const v = validateExtraction(
      extraction([xTeam(1, [xPlayer("A", 0)])], ["ligne coupée en bas"]),
      squad,
    );
    expect(v.warnings[0]).toMatchObject({
      code: "ai_warning",
      message: "IA : ligne coupée en bas",
    });
  });
});

describe("validateExtraction — coherence checks", () => {
  it("duplicate placements are blocking", () => {
    const v = validateExtraction(
      extraction([xTeam(3, [xPlayer("A", 0)]), xTeam(3, [xPlayer("B", 0)])]),
      squad,
    );
    expect(codes(v.errors)).toEqual(["placement_duplicate"]);
    expect(v.ok).toBe(false);
  });

  it("missing or invalid placement is blocking", () => {
    expect(
      codes(validateExtraction(extraction([xTeam(null, [xPlayer("A", 0)])]), squad).errors),
    ).toEqual(["placement_missing"]);
    expect(
      codes(validateExtraction(extraction([xTeam(0, [xPlayer("A", 0)])]), squad).errors),
    ).toEqual(["placement_invalid"]);
  });

  it("unreadable or negative kills are blocking", () => {
    const v = validateExtraction(
      extraction([xTeam(1, [xPlayer("A", null), xPlayer("B", -1)])]),
      squad,
    );
    expect(codes(v.errors)).toEqual(["kills_missing", "kills_negative"]);
  });

  it("too many players for the mode is blocking", () => {
    const v = validateExtraction(
      extraction([xTeam(1, [xPlayer("A", 0), xPlayer("B", 0), xPlayer("C", 0)])]),
      { teamSize: 2 },
    );
    expect(codes(v.errors)).toEqual(["team_too_big"]);
  });

  it("empty team, empty name and no team at all are blocking", () => {
    expect(codes(validateExtraction(extraction([xTeam(1, [])]), squad).errors)).toEqual([
      "team_empty",
    ]);
    expect(
      codes(validateExtraction(extraction([xTeam(1, [xPlayer("  ", 0)])]), squad).errors),
    ).toEqual(["name_empty"]);
    expect(codes(validateExtraction(extraction([]), squad).errors)).toEqual(["no_teams"]);
  });

  it("sum of kills ≠ displayed team total: error, or warning if players are missing", () => {
    const full = validateExtraction(
      extraction([xTeam(1, [xPlayer("A", 3), xPlayer("B", 2)], { displayed_team_kills: 6 })]),
      squad,
    );
    expect(full.errors[0]).toMatchObject({
      code: "kills_total_mismatch",
      message: "Équipe 1 : total des kills 5 ≠ 6 affiché.",
    });
    const partial = validateExtraction(
      extraction([
        xTeam(1, [xPlayer("A", 3), xPlayer("B", 2)], { displayed_team_kills: 6, incomplete: true }),
      ]),
      squad,
    );
    expect(partial.ok).toBe(true);
    expect(codes(partial.warnings)).toContain("kills_total_mismatch");
  });

  it("partial and low-confidence names are warnings, never blocking", () => {
    const v = validateExtraction(
      extraction([xTeam(1, [xPlayer("Ndi�ye", 1), xPlayer("Awa", 0, { name_confidence: 0.3 })])]),
      squad,
    );
    expect(v.ok).toBe(true);
    expect(codes(v.warnings)).toEqual(["name_partial", "name_low_confidence"]);
  });

  it("the same name in two different teams is blocking", () => {
    const v = validateExtraction(
      extraction([xTeam(1, [xPlayer("Awa", 0)]), xTeam(2, [xPlayer("Awa", 0), xPlayer("Bob", 0)])]),
      squad,
    );
    // Different placements → not merged.
    expect(codes(v.errors)).toEqual(["player_in_two_teams"]);
  });
});

describe("validateExtraction — rows seen on two captures", () => {
  it("merges the same team read on two scrolled captures", () => {
    const v = validateExtraction(
      extraction([
        xTeam(
          5,
          [xPlayer("Awa", 2, { source_screens: [0] }), xPlayer("Bob", 1, { source_screens: [0] })],
          { incomplete: true },
        ),
        xTeam(
          5,
          [
            xPlayer("Bob", 1, { source_screens: [1] }),
            xPlayer("Cid", 0, { source_screens: [1] }),
            xPlayer("Dan", 3, { source_screens: [1] }),
          ],
          { incomplete: true },
        ),
      ]),
      squad,
    );
    expect(v.ok).toBe(true);
    expect(v.data!.teams).toHaveLength(1);
    const team = v.data!.teams[0];
    expect(team.players.map((p) => p.raw_name)).toEqual(["Awa", "Bob", "Cid", "Dan"]);
    expect(team.players[1].source_screens).toEqual([0, 1]);
    expect(team.incomplete).toBe(false); // all 4 players now visible
  });

  it("merges a details capture without placement into the ranking row", () => {
    const v = validateExtraction(
      extraction([
        xTeam(2, [xPlayer(HARD_NAMES.sen, null), xPlayer(HARD_NAMES.god, null)], {
          matched_team_id: "t_r",
        }),
        xTeam(
          null,
          [
            xPlayer(HARD_NAMES.sen, 4, { source_screens: [1] }),
            xPlayer(HARD_NAMES.god, 1, { source_screens: [1] }),
          ],
          { displayed_team_kills: 5 },
        ),
      ]),
      { teamSize: 2 },
    );
    expect(v.ok).toBe(true);
    expect(v.data!.teams).toEqual([
      expect.objectContaining({ placement: 2, matched_team_id: "t_r", displayed_team_kills: 5 }),
    ]);
    expect(v.data!.teams[0].players.map((p) => p.kills)).toEqual([4, 1]);
  });

  it("keeps the fully readable version when one capture has �", () => {
    const v = validateExtraction(
      extraction([
        xTeam(1, [xPlayer("꧁ᴮᴼˢˢ亗Ndi�ye꧂", 4, { name_confidence: 0.5 })]),
        xTeam(1, [xPlayer(HARD_NAMES.boss, 4, { name_confidence: 0.4, source_screens: [1] })]),
      ]),
      squad,
    );
    expect(v.data!.teams[0].players).toHaveLength(1);
    expect(v.data!.teams[0].players[0]).toMatchObject({
      raw_name: HARD_NAMES.boss,
      name_confidence: 0.5,
    });
  });

  it("different kills for the same row on two captures is blocking", () => {
    const v = validateExtraction(
      extraction([xTeam(1, [xPlayer("Awa", 2)]), xTeam(1, [xPlayer("Awa", 3)])]),
      squad,
    );
    expect(codes(v.errors)).toEqual(["kills_conflict"]);
  });

  it("two different displayed totals for the same team is a warning", () => {
    const v = validateExtraction(
      extraction([
        xTeam(1, [xPlayer("Awa", 2)], { displayed_team_kills: 2 }),
        xTeam(1, [xPlayer("Awa", 2)], { displayed_team_kills: 3 }),
      ]),
      squad,
    );
    expect(codes(v.warnings)).toContain("displayed_kills_conflict");
  });
});

describe("sameReading", () => {
  it("compares skeletons with wildcards", () => {
    expect(sameReading("BOSS Ndiaye", HARD_NAMES.boss)).toBe(true);
    expect(sameReading("Ndi�ye", "Ndiaye")).toBe(true);
    expect(sameReading("Ndiaye", "Ndiayes")).toBe(false);
    expect(sameReading("★", "Ndiaye")).toBe(false);
  });
});
