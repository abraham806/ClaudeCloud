import { describe, expect, it } from "vitest";
import { CYRILLIC_LOOKALIKES, HARD_NAMES } from "../fixtures";
import { canonical, comparableForm, hasUnreadable, normalizeName, splitClanTag } from "./normalize";

describe("normalizeName — difficult names", () => {
  it.each([
    [HARD_NAMES.boss, "bossndiaye"],
    [HARD_NAMES.raptor, "xraptor"],
    [HARD_NAMES.sen, "sen"],
    [HARD_NAMES.fr, "fr"],
    [HARD_NAMES.god, "godkiller"],
    [HARD_NAMES.lion, "lion221"],
  ])("%s → %s", (input, expected) => {
    expect(normalizeName(input)).toBe(expected);
  });

  it("folds the plain spelling to the same skeleton", () => {
    expect(normalizeName("BOSS Ndiaye")).toBe(normalizeName(HARD_NAMES.boss));
    expect(normalizeName("X_Raptor")).toBe(normalizeName(HARD_NAMES.raptor));
    expect(normalizeName("SEN")).toBe(normalizeName(HARD_NAMES.sen));
    expect(normalizeName("God Killer")).toBe(normalizeName(HARD_NAMES.god));
  });
});

describe("normalizeName — look-alike characters", () => {
  it("maps Cyrillic look-alikes to Latin", () => {
    expect(normalizeName(CYRILLIC_LOOKALIKES.killer)).toBe("killer");
    expect(normalizeName(CYRILLIC_LOOKALIKES.moussa)).toBe("moussa");
    expect(normalizeName(CYRILLIC_LOOKALIKES.pop)).toBe("pop");
    // Same visual name, different code points: raw strings differ, skeletons are equal.
    expect(CYRILLIC_LOOKALIKES.killer).not.toBe("Killer");
    expect(normalizeName(CYRILLIC_LOOKALIKES.killer)).toBe(normalizeName("Killer"));
  });

  it("maps small capitals, Greek and full-width letters", () => {
    expect(normalizeName("ʀᴀᴘᴛᴏʀ")).toBe("raptor");
    expect(normalizeName("ΚΙΝG")).toBe("king");
    expect(normalizeName("ＫＩＮＧ")).toBe("king");
    expect(normalizeName("𝓚𝓲𝓷𝓰")).toBe("king");
  });

  it("strips accents, spaces and decorations", () => {
    expect(normalizeName("Élan Noir ★彡")).toBe("elannoir");
    expect(normalizeName("꧁༺ Awa ༻꧂")).toBe("awa");
  });

  it("keeps unreadable characters as wildcards", () => {
    expect(normalizeName("Ndi�ye")).toBe("ndi?ye");
    expect(hasUnreadable("Ndi�ye")).toBe(true);
    expect(hasUnreadable("Ndiaye")).toBe(false);
  });
});

describe("comparableForm and canonical", () => {
  it("falls back to the raw form for names made only of symbols", () => {
    expect(normalizeName("亗亗")).toBe("");
    expect(comparableForm("亗亗")).toBe("亗亗");
    expect(comparableForm(" 亗 亗 ")).toBe("亗亗");
  });

  it("canonical keeps stylized characters (exact comparison)", () => {
    expect(canonical(`  ${HARD_NAMES.boss}  `)).toBe(HARD_NAMES.boss);
    expect(canonical("BOSS   Ndiaye")).toBe("BOSS Ndiaye");
    expect(canonical(HARD_NAMES.raptor)).not.toBe("X_Raptor");
  });
});

describe("splitClanTag", () => {
  it.each([
    ["OF · DEATH_S", { tag: "of", core: "deaths" }],
    ["GŁ · Stay.hard", { tag: "gl", core: "stayhard" }],
    ["Ł · DNSuser", { tag: "l", core: "dnsuser" }],
    ["DGSঔZenTaX", { tag: "dgs", core: "zentax" }],
    ["MOR_BOUDIOUMAN", { tag: "mor", core: "boudiouman" }],
  ])("%s → tag + core", (input, expected) => {
    expect(splitClanTag(input)).toEqual(expected);
  });

  it.each(["MIKE_ROSS", "oldpapa.tk", "まJHONNY-sdt", "Ɣ_yashira", "ᐁSİNYOR1sT", "Killer", "亗亗"])(
    "%s → no tag",
    (input) => {
      expect(splitClanTag(input)).toBeNull();
    },
  );
});
