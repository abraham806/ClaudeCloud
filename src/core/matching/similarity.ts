import { WILDCARD } from "./normalize";

const same = (a: string, b: string) => a === b || a === WILDCARD || b === WILDCARD;

/**
 * Jaro-Winkler similarity in [0, 1]. `?` is a wildcard that matches any character
 * (used for unreadable characters in AI readings).
 */
export function jaroWinkler(a: string, b: string, prefixScale = 0.1): number {
  const s1 = [...a];
  const s2 = [...b];
  if (s1.length === 0 && s2.length === 0) return 1;
  if (s1.length === 0 || s2.length === 0) return 0;

  const window = Math.max(0, Math.floor(Math.max(s1.length, s2.length) / 2) - 1);
  const m1 = new Array<boolean>(s1.length).fill(false);
  const m2 = new Array<boolean>(s2.length).fill(false);
  let matches = 0;
  for (let i = 0; i < s1.length; i++) {
    const lo = Math.max(0, i - window);
    const hi = Math.min(s2.length - 1, i + window);
    for (let j = lo; j <= hi; j++) {
      if (!m2[j] && same(s1[i], s2[j])) {
        m1[i] = m2[j] = true;
        matches++;
        break;
      }
    }
  }
  if (matches === 0) return 0;

  let k = 0;
  let transpositions = 0;
  for (let i = 0; i < s1.length; i++) {
    if (!m1[i]) continue;
    while (!m2[k]) k++;
    if (!same(s1[i], s2[k])) transpositions++;
    k++;
  }
  const t = transpositions / 2;
  const jaro = (matches / s1.length + matches / s2.length + (matches - t) / matches) / 3;

  let prefix = 0;
  for (let i = 0; i < Math.min(4, s1.length, s2.length); i++) {
    if (!same(s1[i], s2[i])) break;
    prefix++;
  }
  return jaro + prefix * prefixScale * (1 - jaro);
}

/**
 * Normalized Levenshtein similarity in [0, 1] (1 = identical), per code point.
 * `?` is a wildcard unless `wildcards` is false (exact character-by-character comparison).
 */
export function levenshteinSimilarity(a: string, b: string, wildcards = true): number {
  const eq = wildcards ? same : (x: string, y: string) => x === y;
  const s1 = [...a];
  const s2 = [...b];
  const maxLen = Math.max(s1.length, s2.length);
  if (maxLen === 0) return 1;
  let prev = Array.from({ length: s2.length + 1 }, (_, j) => j);
  for (let i = 1; i <= s1.length; i++) {
    const cur = [i];
    for (let j = 1; j <= s2.length; j++) {
      const cost = eq(s1[i - 1], s2[j - 1]) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return 1 - prev[s2.length] / maxLen;
}
