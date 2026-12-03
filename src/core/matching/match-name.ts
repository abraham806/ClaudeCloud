import type { Team } from "../schemas";
import { WILDCARD, canonical, comparableForm, splitClanTag } from "./normalize";
import { withDefaults, type MatchingOptions } from "./options";
import { jaroWinkler } from "./similarity";

export type MatchKind = "exact" | "skeleton" | "similar";

export interface NameCandidate {
  playerId: string;
  teamId: string;
  score: number;
  kind: MatchKind;
  /** The roster name or alias that matched best (exact characters, useful as a suggestion). */
  matchedName: string;
}

const EXACT_SCORE = 1;
const SKELETON_SCORE = 0.97;
const SIMILAR_CAP = 0.95;

/** Score of a reading against one known name: exact > same skeleton > similarity (capped). */
export function scoreNames(
  raw: string,
  known: string,
  options?: Partial<MatchingOptions>,
): { score: number; kind: MatchKind } {
  const opts = withDefaults(options);
  if (canonical(raw) === canonical(known)) return { score: EXACT_SCORE, kind: "exact" };
  const a = comparableForm(raw);
  const b = comparableForm(known);
  if (a === "" || b === "") return { score: 0, kind: "similar" };
  if (a === b && !a.includes(WILDCARD)) return { score: SKELETON_SCORE, kind: "skeleton" };
  const readable = a.replaceAll(WILDCARD, "").length;
  if (readable < opts.minReadableChars) return { score: 0, kind: "similar" };
  // Same clan tag ("OF · …"): compare what follows, or every member of a clan would look alike.
  const ta = splitClanTag(raw);
  const tb = splitClanTag(known);
  if (ta && tb && ta.tag === tb.tag) {
    return { score: Math.min(jaroWinkler(ta.core, tb.core), SIMILAR_CAP), kind: "similar" };
  }
  return { score: Math.min(jaroWinkler(a, b), SIMILAR_CAP), kind: "similar" };
}

/**
 * Roster players who may have this name, best first. Each player is scored on their
 * registered name and on every alias; the best one counts.
 */
export function matchName(
  rawName: string,
  roster: Team[],
  options?: Partial<MatchingOptions>,
): NameCandidate[] {
  const opts = withDefaults(options);
  const out: NameCandidate[] = [];
  for (const team of roster) {
    for (const player of team.players) {
      let best: NameCandidate | null = null;
      for (const known of [player.displayName, ...player.aliases]) {
        const { score, kind } = scoreNames(rawName, known, opts);
        if (!best || score > best.score) {
          best = { playerId: player.id, teamId: team.id, score, kind, matchedName: known };
        }
      }
      if (best && best.score >= opts.minScore) out.push(best);
    }
  }
  return out.sort((x, y) => y.score - x.score);
}

/** The top candidate if it is good enough and not ambiguous with another player. */
export function recognizedCandidate(
  candidates: NameCandidate[],
  options?: Partial<MatchingOptions>,
): NameCandidate | null {
  const opts = withDefaults(options);
  const [top, second] = candidates;
  if (!top || top.score < opts.recognizeScore) return null;
  if (second && second.playerId !== top.playerId && top.score - second.score < opts.ambiguityMargin)
    return null;
  return top;
}
