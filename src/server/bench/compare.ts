import {
  canonical,
  levenshteinSimilarity,
  scoreNames,
  type ExtractedTeam,
  type ExtractionValidation,
  type ResolvedMatch,
} from "@/core";
import type { ExpectedMatch } from "./case";

/** Below this similarity, an extracted name is not paired with an expected one. */
const PAIRING_MIN = 0.5;
/** A team is paired by the names it shares with the expected team (placement only breaks ties). */
const TEAM_NAME_MIN = 0.75;
const PLACEMENT_TIE_BREAK = 0.1;

export interface PlayerComparison {
  team: string;
  expectedName: string;
  /** null when the player was not found in the reading. */
  readName: string | null;
  nameExact: boolean;
  /** Character-by-character similarity of the raw strings (Levenshtein, no wildcard). */
  nameSimilarity: number;
  expectedKills: number;
  readKills: number | null;
  killsCorrect: boolean;
  /** Player linked by the app's matching (src/core), exactly as expected. */
  playerLinkCorrect: boolean;
}

export interface CaseScore {
  /** JSON matched the schema. */
  schemaValid: boolean;
  blockingErrors: number;
  warnings: number;
  teamsExpected: number;
  teamsFound: number;
  placementsCorrect: number;
  /** Team identified by the app (vote of recognized players). */
  teamsRecognized: number;
  /** Team id proposed by the AI itself. */
  aiTeamIdsCorrect: number;
  playersExpected: number;
  playersFound: number;
  namesExact: number;
  nameSimilaritySum: number;
  killsCorrect: number;
  playerLinksCorrect: number;
  /** Players read but absent from expected.json. */
  extraPlayers: number;
  players: PlayerComparison[];
}

function emptyScore(expected: ExpectedMatch): CaseScore {
  return {
    schemaValid: false,
    blockingErrors: 0,
    warnings: 0,
    teamsExpected: expected.teams.length,
    teamsFound: 0,
    placementsCorrect: 0,
    teamsRecognized: 0,
    aiTeamIdsCorrect: 0,
    playersExpected: expected.teams.reduce((n, t) => n + t.players.length, 0),
    playersFound: 0,
    namesExact: 0,
    nameSimilaritySum: 0,
    killsCorrect: 0,
    playerLinksCorrect: 0,
    extraPlayers: 0,
    players: [],
  };
}

const similarity = (a: string, b: string) =>
  Math.max(scoreNames(a, b).score, levenshteinSimilarity(canonical(a), canonical(b), false));

/** Greedy pairing by decreasing score. */
function pair<A, B>(
  as: A[],
  bs: B[],
  score: (a: A, b: B) => number,
  min: number,
): Map<number, number> {
  const pairs = as.flatMap((a, i) => bs.map((b, j) => ({ i, j, s: score(a, b) })));
  pairs.sort((x, y) => y.s - x.s);
  const out = new Map<number, number>();
  const usedB = new Set<number>();
  for (const p of pairs) {
    if (p.s < min) break;
    if (out.has(p.i) || usedB.has(p.j)) continue;
    out.set(p.i, p.j);
    usedB.add(p.j);
  }
  return out;
}

/**
 * Compares one validated reading (and the app's team resolution) with the true result.
 * Team pairing uses player names, not placements, so a wrong placement is still measured.
 */
export function compareCase(
  expected: ExpectedMatch,
  validation: ExtractionValidation,
  resolved: ResolvedMatch | null,
): CaseScore {
  const score = emptyScore(expected);
  score.blockingErrors = validation.errors.length;
  score.warnings = validation.warnings.length;
  if (!validation.data) return score;
  score.schemaValid = true;

  const groups: ExtractedTeam[] = validation.data.teams;
  const teamPairs = pair(
    expected.teams,
    groups,
    (exp, g) =>
      exp.players.filter((p) =>
        g.players.some((q) => similarity(q.raw_name, p.name) >= TEAM_NAME_MIN),
      ).length + (exp.placement === g.placement ? PLACEMENT_TIE_BREAK : 0),
    1,
  );

  let readPlayers = 0;
  groups.forEach((g) => (readPlayers += g.players.length));

  expected.teams.forEach((exp, ti) => {
    const gi = teamPairs.get(ti);
    const group = gi === undefined ? null : groups[gi];
    const res = gi === undefined ? null : (resolved?.teams[gi] ?? null);
    if (group) {
      score.teamsFound++;
      if (group.placement === exp.placement) score.placementsCorrect++;
      if (group.matched_team_id === exp.team_id) score.aiTeamIdsCorrect++;
      if (res?.teamId === exp.team_id) score.teamsRecognized++;
    }

    const playerPairs = group
      ? pair(exp.players, group.players, (p, q) => similarity(q.raw_name, p.name), PAIRING_MIN)
      : new Map<number, number>();
    exp.players.forEach((p, pi) => {
      const qi = playerPairs.get(pi);
      const q = group && qi !== undefined ? group.players[qi] : null;
      const r = res && qi !== undefined ? res.players[qi] : null;
      const linked = r && "playerId" in r.resolution ? r.resolution.playerId : null;
      const cmp: PlayerComparison = {
        team: exp.team_id,
        expectedName: p.name,
        readName: q?.raw_name ?? null,
        nameExact: q !== null && canonical(q.raw_name) === canonical(p.name),
        nameSimilarity: q
          ? levenshteinSimilarity(canonical(q.raw_name), canonical(p.name), false)
          : 0,
        expectedKills: p.kills,
        readKills: q?.kills ?? null,
        killsCorrect: q !== null && q.kills === p.kills,
        playerLinkCorrect: q !== null && r !== null && linked === p.player_id,
      };
      score.players.push(cmp);
      if (q) score.playersFound++;
      if (cmp.nameExact) score.namesExact++;
      score.nameSimilaritySum += cmp.nameSimilarity;
      if (cmp.killsCorrect) score.killsCorrect++;
      if (cmp.playerLinkCorrect) score.playerLinksCorrect++;
    });
  });
  score.extraPlayers = Math.max(0, readPlayers - score.playersFound);
  return score;
}

/** Sum of several case scores (players detail concatenated). */
export function addScores(a: CaseScore, b: CaseScore): CaseScore {
  const out = { ...a, players: [...a.players, ...b.players] };
  for (const k of Object.keys(a) as (keyof CaseScore)[]) {
    if (typeof a[k] === "number") (out[k] as number) = (a[k] as number) + (b[k] as number);
  }
  out.schemaValid = a.schemaValid && b.schemaValid;
  return out;
}
