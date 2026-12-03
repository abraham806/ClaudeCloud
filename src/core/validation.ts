import type { Issue } from "./issues";
import { WILDCARD, comparableForm, hasUnreadable } from "./matching/normalize";
import {
  ExtractionResultSchema,
  type ExtractedPlayer,
  type ExtractedTeam,
  type ExtractionResult,
  type Tournament,
} from "./schemas";

export interface ExtractionValidation {
  /** True when there is no blocking error (warnings may remain). */
  ok: boolean;
  /** Parsed and de-duplicated reading; null when the JSON does not match the schema. */
  data: ExtractionResult | null;
  errors: Issue[];
  warnings: Issue[];
}

/** Below this AI name_confidence, a warning is raised. */
const LOW_NAME_CONFIDENCE = 0.5;

/** Two readings of the same name (wildcards `?` match any character). */
export function sameReading(a: string, b: string): boolean {
  const x = [...comparableForm(a)];
  const y = [...comparableForm(b)];
  if (x.length === 0 || x.length !== y.length) return false;
  return x.every((c, i) => c === y[i] || c === WILDCARD || y[i] === WILDCARD);
}

/** Prefer the fully readable / more confident reading. */
function betterReading(a: ExtractedPlayer, b: ExtractedPlayer): ExtractedPlayer {
  const pa = hasUnreadable(a.raw_name);
  const pb = hasUnreadable(b.raw_name);
  if (pa !== pb) return pa ? b : a;
  return b.name_confidence > a.name_confidence ? b : a;
}

/**
 * Checks an AI reading before anyone relies on it: Zod schema, then coherence checks.
 * Rows seen on two captures (scrolling list, ranking + details screens) are merged.
 */
export function validateExtraction(
  raw: unknown,
  tournament: Pick<Tournament, "teamSize">,
): ExtractionValidation {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];

  const parsed = ExtractionResultSchema.safeParse(raw);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push({
        code: "schema",
        severity: "error",
        message: `Réponse IA invalide (${issue.path.join(".") || "racine"}) : ${issue.message}`,
      });
    }
    return { ok: false, data: null, errors, warnings };
  }

  const input = parsed.data;
  for (const w of input.warnings)
    warnings.push({ code: "ai_warning", severity: "warning", message: `IA : ${w}` });

  /* --- 1. Merge groups and rows seen twice ----------------------------------- */
  const groups: ExtractedTeam[] = [];
  for (const incoming of input.teams) {
    const target = groups.find(
      (g) =>
        (g.placement === null ||
          incoming.placement === null ||
          g.placement === incoming.placement) &&
        g.players.some((p) => incoming.players.some((q) => sameReading(p.raw_name, q.raw_name))),
    );
    if (!target) {
      groups.push({ ...incoming, players: incoming.players.map((p) => ({ ...p })) });
      continue;
    }
    const teamIndex = groups.indexOf(target);
    target.placement ??= incoming.placement;
    target.matched_team_id ??= incoming.matched_team_id;
    if (
      target.displayed_team_kills !== null &&
      incoming.displayed_team_kills !== null &&
      target.displayed_team_kills !== incoming.displayed_team_kills
    ) {
      warnings.push({
        code: "displayed_kills_conflict",
        severity: "warning",
        message: `Équipe ${teamIndex + 1} : deux totaux de kills affichés différents.`,
        teamIndex,
      });
    }
    target.displayed_team_kills ??= incoming.displayed_team_kills;
    target.displayed_points ??= incoming.displayed_points;
    for (const p of incoming.players) {
      const i = target.players.findIndex((q) => sameReading(q.raw_name, p.raw_name));
      if (i < 0) {
        target.players.push({ ...p });
        continue;
      }
      const q = target.players[i];
      if (q.kills !== null && p.kills !== null && q.kills !== p.kills) {
        errors.push({
          code: "kills_conflict",
          severity: "error",
          message: `${q.raw_name} : ${q.kills} et ${p.kills} kills lus sur deux captures.`,
          teamIndex,
          playerIndex: i,
        });
      }
      const best = betterReading(q, p);
      target.players[i] = {
        raw_name: best.raw_name,
        matched_player_id: q.matched_player_id ?? p.matched_player_id,
        name_confidence: Math.max(q.name_confidence, p.name_confidence),
        kills: q.kills ?? p.kills,
        source_screens: [...new Set([...q.source_screens, ...p.source_screens])].sort(
          (a, b) => a - b,
        ),
      };
    }
    target.incomplete =
      target.players.length >= tournament.teamSize
        ? false
        : target.incomplete || incoming.incomplete;
  }

  /* --- 2. Coherence checks ----------------------------------------------------- */
  if (groups.length === 0) {
    errors.push({
      code: "no_teams",
      severity: "error",
      message: "Aucune équipe lue sur les captures.",
    });
  }

  const byPlacement = new Map<number, number[]>();
  groups.forEach((g, teamIndex) => {
    const label = `Équipe ${teamIndex + 1}`;
    if (g.placement === null) {
      errors.push({
        code: "placement_missing",
        severity: "error",
        message: `${label} : place illisible.`,
        teamIndex,
      });
    } else if (g.placement < 1) {
      errors.push({
        code: "placement_invalid",
        severity: "error",
        message: `${label} : place ${g.placement} invalide.`,
        teamIndex,
      });
    } else {
      byPlacement.set(g.placement, [...(byPlacement.get(g.placement) ?? []), teamIndex]);
    }

    if (g.players.length === 0) {
      errors.push({
        code: "team_empty",
        severity: "error",
        message: `${label} : aucun joueur.`,
        teamIndex,
      });
    }
    if (g.players.length > tournament.teamSize) {
      errors.push({
        code: "team_too_big",
        severity: "error",
        message: `${label} : ${g.players.length} joueurs pour ${tournament.teamSize} sur le terrain.`,
        teamIndex,
      });
    }
    if (g.incomplete) {
      warnings.push({
        code: "team_incomplete",
        severity: "warning",
        message: `${label} : joueurs pas tous visibles.`,
        teamIndex,
      });
    }

    g.players.forEach((p, playerIndex) => {
      const who = p.raw_name.trim() || `joueur ${playerIndex + 1}`;
      if (p.raw_name.trim() === "") {
        errors.push({
          code: "name_empty",
          severity: "error",
          message: `${label} : pseudo vide.`,
          teamIndex,
          playerIndex,
        });
      }
      if (p.kills === null) {
        errors.push({
          code: "kills_missing",
          severity: "error",
          message: `${who} : kills illisibles.`,
          teamIndex,
          playerIndex,
        });
      } else if (p.kills < 0) {
        errors.push({
          code: "kills_negative",
          severity: "error",
          message: `${who} : kills négatifs (${p.kills}).`,
          teamIndex,
          playerIndex,
        });
      }
      if (hasUnreadable(p.raw_name)) {
        warnings.push({
          code: "name_partial",
          severity: "warning",
          message: `${who} : pseudo lu partiellement.`,
          teamIndex,
          playerIndex,
        });
      } else if (p.name_confidence < LOW_NAME_CONFIDENCE) {
        warnings.push({
          code: "name_low_confidence",
          severity: "warning",
          message: `${who} : lecture du pseudo peu sûre.`,
          teamIndex,
          playerIndex,
        });
      }
    });

    const kills = g.players.map((p) => p.kills);
    if (g.displayed_team_kills !== null && kills.every((k): k is number => k !== null)) {
      const sum = kills.reduce((a, b) => a + b, 0);
      if (sum !== g.displayed_team_kills) {
        const issue: Issue = {
          code: "kills_total_mismatch",
          severity: g.incomplete ? "warning" : "error",
          message: `${label} : total des kills ${sum} ≠ ${g.displayed_team_kills} affiché.`,
          teamIndex,
        };
        (g.incomplete ? warnings : errors).push(issue);
      }
    }
  });

  for (const [placement, idx] of byPlacement) {
    if (idx.length > 1) {
      errors.push({
        code: "placement_duplicate",
        severity: "error",
        message: `Place ${placement} attribuée à plusieurs équipes (${idx.map((i) => i + 1).join(", ")}).`,
        teamIndex: idx[1],
      });
    }
  }

  // The same name in two different teams (after merging) is suspicious.
  for (let a = 0; a < groups.length; a++) {
    for (let b = a + 1; b < groups.length; b++) {
      for (const p of groups[a].players) {
        if (groups[b].players.some((q) => sameReading(p.raw_name, q.raw_name))) {
          errors.push({
            code: "player_in_two_teams",
            severity: "error",
            message: `${p.raw_name} apparaît dans deux équipes (${a + 1} et ${b + 1}).`,
            teamIndex: b,
          });
        }
      }
    }
  }

  return { ok: errors.length === 0, data: { ...input, teams: groups }, errors, warnings };
}
