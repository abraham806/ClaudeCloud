/**
 * Name normalization: turns a stylized in-game name into a comparable "skeleton".
 *
 *   NFKC  →  look-alike table (+ lowercase)  →  strip accents  →  keep [a-z0-9]
 *
 * NFKC already folds most stylized letters (𝓐, 𝕏, ᴬ, Ａ…). The table below handles
 * what NFKC leaves alone: small capitals (ᴀ ʙ ᴄ), Cyrillic/Greek look-alikes, and the
 * CJK characters players use as Latin letters (尺 = R…), in the spirit of Unicode
 * UTS #39 "confusables". Decorative symbols (꧁ ꧂ 亗 乂 ★ ツ emoji…) are dropped.
 */

/** Marks an unreadable character in an AI reading. Kept as a wildcard in skeletons. */
export const UNREADABLE = "�"; // �
export const WILDCARD = "?";

const CONFUSABLES: Record<string, string> = {
  // Latin small capitals and other letter variants not covered by NFKC
  ᴀ: "a",
  ʙ: "b",
  ᴄ: "c",
  ᴅ: "d",
  ᴇ: "e",
  ꜰ: "f",
  ɢ: "g",
  ʜ: "h",
  ɪ: "i",
  ᴊ: "j",
  ᴋ: "k",
  ʟ: "l",
  ᴍ: "m",
  ɴ: "n",
  ᴏ: "o",
  ᴘ: "p",
  ǫ: "q",
  ʀ: "r",
  ꜱ: "s",
  ᴛ: "t",
  ᴜ: "u",
  ᴠ: "v",
  ᴡ: "w",
  ʏ: "y",
  ᴢ: "z",
  ɑ: "a",
  ɡ: "g",
  ı: "i",
  ȷ: "j",
  ł: "l",
  ø: "o",
  đ: "d",
  ħ: "h",
  ŧ: "t",
  ß: "ss",
  æ: "ae",
  œ: "oe",
  // Cyrillic (input is already lowercased)
  а: "a",
  б: "b",
  в: "b",
  г: "r",
  ғ: "f",
  д: "d",
  ԁ: "d",
  е: "e",
  ё: "e",
  є: "e",
  ж: "x",
  з: "3",
  и: "n",
  й: "n",
  і: "i",
  ї: "i",
  ј: "j",
  к: "k",
  қ: "k",
  л: "n",
  м: "m",
  н: "h",
  ң: "h",
  һ: "h",
  о: "o",
  ө: "o",
  п: "n",
  р: "p",
  с: "c",
  ҫ: "c",
  т: "t",
  у: "y",
  ү: "y",
  ұ: "y",
  ф: "f",
  х: "x",
  ҳ: "x",
  ц: "u",
  ч: "4",
  ш: "w",
  щ: "w",
  ъ: "b",
  ы: "bi",
  ь: "b",
  э: "e",
  ю: "io",
  я: "r",
  ѕ: "s",
  ԛ: "q",
  ԝ: "w",
  // Greek
  α: "a",
  β: "b",
  γ: "y",
  δ: "d",
  ε: "e",
  ζ: "z",
  η: "n",
  θ: "o",
  ι: "i",
  κ: "k",
  λ: "a",
  μ: "u",
  ν: "v",
  ξ: "e",
  ο: "o",
  π: "n",
  ρ: "p",
  σ: "o",
  ς: "s",
  τ: "t",
  υ: "u",
  φ: "f",
  χ: "x",
  ψ: "y",
  ω: "w",
  // CJK / other scripts used as Latin letters in gamer tags
  卂: "a",
  ム: "a",
  丹: "a",
  乃: "b",
  匚: "c",
  亡: "c",
  刀: "d",
  乇: "e",
  千: "f",
  Ꮆ: "g",
  卄: "h",
  廾: "h",
  丨: "i",
  工: "i",
  丁: "j",
  长: "k",
  片: "k",
  乚: "l",
  ㄥ: "l",
  爪: "m",
  几: "n",
  冂: "n",
  ㄖ: "o",
  口: "o",
  卩: "p",
  尸: "p",
  Ҩ: "q",
  尺: "r",
  丂: "s",
  己: "s",
  ㄒ: "t",
  丅: "t",
  凵: "u",
  ㄩ: "u",
  ᐯ: "v",
  山: "w",
  ㄚ: "y",
  丫: "y",
  乙: "z",
};
/** Upper-case letters whose lower-case form looks different (Greek Ν → ν looks like "v"). */
const UPPER_CONFUSABLES: Record<string, string> = {
  Α: "a",
  Β: "b",
  Ε: "e",
  Ζ: "z",
  Η: "h",
  Ι: "i",
  Κ: "k",
  Μ: "m",
  Ν: "n",
  Ο: "o",
  Ρ: "p",
  Τ: "t",
  Υ: "y",
  Χ: "x",
  Σ: "e",
  Λ: "a",
  Π: "n",
  В: "b",
  Н: "h",
  Т: "t",
  М: "m",
  К: "k",
  И: "n",
  Я: "r",
};

// Deliberately NOT mapped (treated as decoration): 乂 (very often a frame, "乂Name乂"),
// 亗, ツ, × (separator in "ᴳᵒᵈ×Killer"), ★, ꧁ ꧂, emoji.

/**
 * Same characters, cleaned: NFC (not NFKC, which would flatten 𝓐 into A) + trim + collapsed
 * inner whitespace. Used for exact comparisons; stylized characters are preserved.
 */
export function canonical(s: string): string {
  return s.normalize("NFC").trim().replace(/\s+/g, " ");
}

/** Skeleton fragment of one character ("" for decorations, "?" for unreadable). */
function skeletonOf(ch: string): string {
  if (ch === UNREADABLE) return WILDCARD;
  const lower = ch.toLowerCase();
  const mapped = UPPER_CONFUSABLES[ch] ?? CONFUSABLES[lower] ?? lower;
  return mapped
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Skeleton ("forme de base") of a name. Unreadable characters (�) become `?` wildcards.
 * Returns "" for names made only of symbols; see `comparableForm`.
 */
export function normalizeName(s: string): string {
  let out = "";
  for (const ch of s.normalize("NFKC")) out += skeletonOf(ch);
  return out;
}

/**
 * Form used for comparisons: the skeleton, or — when a name is made only of symbols
 * (e.g. "亗亗") — its canonical lowercase form without spaces, so it can still match itself.
 */
export function comparableForm(s: string): string {
  const skeleton = normalizeName(s);
  if (skeleton.replaceAll(WILDCARD, "") !== "") return skeleton;
  return s
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/\s/g, "")
    .replaceAll(UNREADABLE, WILDCARD);
}

export function hasUnreadable(s: string): boolean {
  return s.includes(UNREADABLE);
}

/** Longest clan tag handled (in skeleton letters): "OF", "GŁ", "DGS". */
export const MAX_CLAN_TAG = 3;

/**
 * Splits a short clan tag from the name, at the first decoration between two readable parts:
 * "OF · DEATH_S" → { tag: "of", core: "deaths" }, "DGSঔZenTaX" → { tag: "dgs", core: "zentax" }.
 * Returns null when there is no such tag ("MIKE_ROSS", "oldpapa.tk": first part too long).
 */
export function splitClanTag(s: string): { tag: string; core: string } | null {
  const frags = [...s.normalize("NFKC")].map(skeletonOf);
  const first = frags.findIndex((f) => f !== "");
  if (first < 0) return null;
  let i = first;
  while (i < frags.length && frags[i] !== "") i++;
  const tag = frags.slice(first, i).join("");
  const core = frags.slice(i).join("");
  if (core === "" || tag.length > MAX_CLAN_TAG) return null;
  return { tag, core };
}
