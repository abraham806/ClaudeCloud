import { describe, expect, it } from "vitest";
import { CYRILLIC_LOOKALIKES, HARD_NAMES, player, sampleRoster } from "../fixtures";
import type { Team } from "../schemas";
import { matchName, recognizedCandidate, scoreNames, type NameCandidate } from "./match-name";

const roster = sampleRoster();

describe("scoreNames", () => {
  it("ranks exact > same skeleton > similar", () => {
    const exact = scoreNames(HARD_NAMES.boss, HARD_NAMES.boss);
    const skeleton = scoreNames("BOSS Ndiaye", HARD_NAMES.boss);
    const similar = scoreNames("BOSS Ndiay", HARD_NAMES.boss);
    expect(exact).toEqual({ score: 1, kind: "exact" });
    expect(skeleton.kind).toBe("skeleton");
    expect(similar.kind).toBe("similar");
    expect(exact.score).toBeGreaterThan(skeleton.score);
    expect(skeleton.score).toBeGreaterThan(similar.score);
  });

  it("refuses fuzzy matching when too few characters are readable", () => {
    expect(scoreNames("�a�", "Awa").score).toBe(0);
  });
});

describe("matchName", () => {
  it.each(Object.entries(HARD_NAMES))("finds %s from its exact reading", (_, name) => {
    const [top] = matchName(name, roster);
    expect(top.kind).toBe("exact");
    expect(top.score).toBe(1);
  });

  it("finds stylized names from plain readings (and the reverse)", () => {
    expect(matchName("X_Raptor", roster)[0]).toMatchObject({
      playerId: "p_raptor",
      kind: "skeleton",
    });
    expect(matchName("SEN", roster)[0]).toMatchObject({ playerId: "p_sen", kind: "skeleton" });
    expect(matchName("FR", roster)[0]).toMatchObject({ playerId: "p_fr", kind: "skeleton" });
    expect(matchName("God×Killer", roster)[0]).toMatchObject({
      playerId: "p_god",
      kind: "skeleton",
    });
    expect(matchName("Lion221", roster)[0]).toMatchObject({ playerId: "p_lion", kind: "skeleton" });
  });

  it("uses aliases", () => {
    const [top] = matchName("BOSS Ndiaye", roster);
    expect(top).toMatchObject({ playerId: "p_boss", kind: "exact", matchedName: "BOSS Ndiaye" });
  });

  it("matches Cyrillic look-alikes through the skeleton, never as exact", () => {
    const [top] = matchName(CYRILLIC_LOOKALIKES.killer, roster);
    expect(top).toMatchObject({ playerId: "p_killer", kind: "skeleton" });
  });

  it("returns nothing for an unknown name", () => {
    expect(matchName("TotallyNew", roster)).toEqual([]);
  });

  it("handles a partial reading with �", () => {
    const [top] = matchName("꧁ᴮᴼˢˢ亗Ndi�ye꧂", roster);
    expect(top).toMatchObject({
      playerId: "p_boss",
      kind: "similar",
      matchedName: HARD_NAMES.boss,
    });
    expect(top.score).toBeGreaterThanOrEqual(0.85);
    expect(top.score).toBeLessThan(0.97);
  });

  it("respects a custom minimum score", () => {
    expect(matchName("Moussa", roster, { minScore: 0.99 })).toEqual([]);
    expect(matchName("Moussa", roster, { minScore: 0.5 }).length).toBeGreaterThan(0);
  });
});

describe("recognizedCandidate", () => {
  it("rejects ambiguous readings between two players", () => {
    const twins: Team[] = [
      { id: "a", name: "A", players: [player("x1", "Lion221")] },
      { id: "b", name: "B", players: [player("x2", "Lion222")] },
    ];
    const candidates = matchName("Lion22�", twins);
    expect(candidates).toHaveLength(2);
    expect(recognizedCandidate(candidates)).toBeNull();
    expect(recognizedCandidate(matchName("Lion221", twins))).toMatchObject({ playerId: "x1" });
  });

  it("rejects weak candidates", () => {
    const weak: NameCandidate[] = [
      {
        playerId: "p_moussa",
        teamId: "t_lions",
        score: 0.82,
        kind: "similar",
        matchedName: "Moussa10",
      },
    ];
    expect(recognizedCandidate(weak)).toBeNull();
    expect(recognizedCandidate([])).toBeNull();
  });
});

describe("scoreNames — clan tags", () => {
  it("members of the same clan do not look alike because of the tag", () => {
    expect(scoreNames("OF · DELFA", "OF · DEATH_S").score).toBeLessThan(0.85);
    expect(scoreNames("GŁ · Shawarma", "GŁ · Stay.hard").score).toBeLessThan(0.75);
    expect(scoreNames("DGSঔZenTaX", "DGSঔAZHØR.TT").score).toBeLessThan(0.75);
  });

  it("the same player is still recognized", () => {
    expect(scoreNames("OF · DELFA", "OF · DELFA").kind).toBe("exact");
    expect(scoreNames("OF·DELFA", "OF · DELFA").kind).toBe("skeleton");
    expect(scoreNames("OF · DELF\uFFFD", "OF · DELFA").score).toBeGreaterThanOrEqual(0.85);
    expect(scoreNames("OF · DELFAA", "OF · DELFA").score).toBeGreaterThanOrEqual(0.85);
  });

  it("a misread tag falls back to the whole name", () => {
    expect(scoreNames("0F · DELFA", "OF · DELFA").score).toBeGreaterThanOrEqual(0.85);
  });
});
