import type { Issue } from "../issues";
import type { ExtractionResult, Team } from "../schemas";
import {
  matchName,
  recognizedCandidate,
  scoreNames,
  type MatchKind,
  type NameCandidate,
} from "./match-name";
import { comparableForm, hasUnreadable } from "./normalize";
import { withDefaults, type MatchingOptions } from "./options";

export type PlayerResolution =
  /** Known player of the group's team. */
  | { kind: "matched"; playerId: string; teamId: string; score: number; matchKind: MatchKind }
  /** "Nouveau pseudo de X ?" — unknown name, likely a missing player of the identified team. */
  | { kind: "renamed"; playerId: string; teamId: string; score: number }
  /** "Remplaçant de l'équipe Y ?" — unknown name in an identified team; renameOptions lists the team's missing players. */
  | { kind: "substitute"; teamId: string; renameOptions: string[] }
  /** Known player registered in another team than the one identified for the group. */
  | { kind: "otherTeam"; playerId: string; teamId: string; groupTeamId: string; score: number }
  /** Team not identified: the organizer must pick the team. */
  | { kind: "unknown" };

/** ok = green, confirm = orange, blocking = red. */
export type ReviewLevel = "ok" | "confirm" | "blocking";

export interface ResolvedPlayer {
  index: number;
  rawName: string;
  kills: number | null;
  nameConfidence: number;
  aiPlayerId: string | null;
  resolution: PlayerResolution;
  level: ReviewLevel;
  /** Exact known name to propose when the reading is partial (�) or uncertain. */
  suggestedName: string | null;
  candidates: NameCandidate[];
  notes: string[];
}

export interface ResolvedTeam {
  index: number;
  placement: number | null;
  teamId: string | null;
  status: "identified" | "conflict" | "unknown";
  /** How the team was identified: by its in-game label ("ÉQUIPE10") or by its recognized players. */
  identifiedBy: "label" | "players" | null;
  /** Recognized players per roster team. */
  votes: Record<string, number>;
  aiTeamId: string | null;
  level: ReviewLevel;
  players: ResolvedPlayer[];
}

export interface ResolvedMatch {
  teams: ResolvedTeam[];
  issues: Issue[];
  /** True while at least one team still needs to be chosen by the organizer. */
  blocking: boolean;
}

/** Same in-game team label ("ÉQUIPE10" = "Equipe 10"); "ÉQUIPE1" never matches "ÉQUIPE10". */
export function sameTeamLabel(a: string, b: string): boolean {
  const x = comparableForm(a);
  return x !== "" && x === comparableForm(b);
}

const LEVEL_ORDER: ReviewLevel[] = ["ok", "confirm", "blocking"];
const maxLevel = (levels: ReviewLevel[]): ReviewLevel =>
  levels.reduce<ReviewLevel>(
    (acc, l) => (LEVEL_ORDER.indexOf(l) > LEVEL_ORDER.indexOf(acc) ? l : acc),
    "ok",
  );

/**
 * Links each extracted group to a roster team by the vote of its recognized players,
 * then proposes "new name of X" or "substitute" for unknown names in identified teams.
 * The AI's own matches are recorded but never trusted: everything is re-checked here.
 */
export function resolveTeams(
  extraction: ExtractionResult,
  roster: Team[],
  options?: Partial<MatchingOptions>,
): ResolvedMatch {
  const opts = withDefaults(options);
  const issues: Issue[] = [];
  const teamById = new Map(roster.map((t) => [t.id, t]));
  const playerName = new Map(
    roster.flatMap((t) => t.players.map((p) => [p.id, p.displayName] as const)),
  );

  const teams = extraction.teams.map((group, teamIndex): ResolvedTeam => {
    const readings = group.players.map((p) => {
      const candidates = matchName(p.raw_name, roster, opts);
      return { p, candidates, recognized: recognizedCandidate(candidates, opts) };
    });

    const votes: Record<string, number> = {};
    for (const r of readings)
      if (r.recognized) votes[r.recognized.teamId] = (votes[r.recognized.teamId] ?? 0) + 1;
    const ranked = Object.entries(votes).sort((a, b) => b[1] - a[1]);

    let status: ResolvedTeam["status"] = "unknown";
    let teamId: string | null = null;
    let identifiedBy: ResolvedTeam["identifiedBy"] = null;
    const label = group.displayed_team_label ?? null;
    const labelTeam = label
      ? roster.find((t) => t.lobbyLabel && sameTeamLabel(t.lobbyLabel, label))
      : undefined;

    if (labelTeam) {
      // The in-game label decides; players only confirm it.
      status = "identified";
      teamId = labelTeam.id;
      identifiedBy = "label";
      if (ranked.length > 0 && ranked[0][0] !== labelTeam.id && ranked[0][1] >= 2) {
        issues.push({
          code: "label_disagrees",
          severity: "warning",
          message: `Groupe ${teamIndex + 1} : « ${label} » est ${labelTeam.name}, mais ses joueurs ressemblent à ${
            teamById.get(ranked[0][0])?.name ?? ranked[0][0]
          }.`,
          teamIndex,
        });
      }
    } else if (ranked.length > 0) {
      if (ranked.length > 1 && ranked[0][1] === ranked[1][1]) {
        status = "conflict";
        issues.push({
          code: "team_conflict",
          severity: "error",
          message: `Groupe ${teamIndex + 1} : des joueurs de plusieurs équipes (${ranked
            .filter((r) => r[1] === ranked[0][1])
            .map((r) => teamById.get(r[0])?.name ?? r[0])
            .join(", ")}). Choisir l'équipe.`,
          teamIndex,
        });
      } else {
        status = "identified";
        teamId = ranked[0][0];
        identifiedBy = "players";
        if (ranked.length > 1) {
          issues.push({
            code: "team_mixed",
            severity: "warning",
            message: `Groupe ${teamIndex + 1} : un joueur d'une autre équipe a été reconnu.`,
            teamIndex,
          });
        }
      }
    } else {
      issues.push({
        code: "team_unknown",
        severity: "error",
        message: `Groupe ${teamIndex + 1} : aucun joueur reconnu${label ? ` et « ${label} » inconnu` : ""}. Choisir l'équipe.`,
        teamIndex,
      });
    }

    if (group.matched_team_id && group.matched_team_id !== teamId && status === "identified") {
      issues.push({
        code: "ai_team_disagrees",
        severity: "warning",
        message: `Groupe ${teamIndex + 1} : l'IA proposait une autre équipe.`,
        teamIndex,
      });
    }

    const resolutions: PlayerResolution[] = readings.map((r) => {
      const c = r.recognized;
      if (!c) return { kind: "unknown" };
      if (teamId === null || c.teamId === teamId) {
        return {
          kind: "matched",
          playerId: c.playerId,
          teamId: c.teamId,
          score: c.score,
          matchKind: c.kind,
        };
      }
      return {
        kind: "otherTeam",
        playerId: c.playerId,
        teamId: c.teamId,
        groupTeamId: teamId,
        score: c.score,
      };
    });

    // Inside an identified team: propose "new name of X" or "substitute" for unknown names.
    if (teamId !== null) {
      const team = teamById.get(teamId)!;
      const used = new Set(resolutions.flatMap((r) => (r.kind === "matched" ? [r.playerId] : [])));
      const missing = team.players.filter((p) => !used.has(p.id));
      const unknownIdx = resolutions.flatMap((r, i) => (r.kind === "unknown" ? [i] : []));

      // Best pairs first, so two unknown names never claim the same missing player.
      const pairs = unknownIdx.flatMap((i) =>
        missing.map((p) => ({
          i,
          player: p,
          score: Math.max(
            ...[p.displayName, ...p.aliases].map(
              (n) => scoreNames(readings[i].p.raw_name, n, opts).score,
            ),
          ),
        })),
      );
      pairs.sort((a, b) => b.score - a.score);
      const taken = new Set<string>();
      const assigned = new Map<number, { playerId: string; score: number }>();
      for (const pair of pairs) {
        if (assigned.has(pair.i) || taken.has(pair.player.id)) continue;
        if (pair.score >= opts.teamContextScore) {
          assigned.set(pair.i, { playerId: pair.player.id, score: pair.score });
          taken.add(pair.player.id);
        }
      }
      // A single unknown name and a single missing starter: that is almost surely them.
      const missingStarters = missing.filter((p) => !p.isSub);
      if (unknownIdx.length === 1 && !assigned.has(unknownIdx[0]) && missingStarters.length === 1) {
        assigned.set(unknownIdx[0], { playerId: missingStarters[0].id, score: 0 });
        taken.add(missingStarters[0].id);
      }

      for (const i of unknownIdx) {
        const a = assigned.get(i);
        resolutions[i] = a
          ? { kind: "renamed", playerId: a.playerId, teamId, score: a.score }
          : {
              kind: "substitute",
              teamId,
              renameOptions: missing.filter((p) => !taken.has(p.id)).map((p) => p.id),
            };
      }
    }

    const players = readings.map((r, index): ResolvedPlayer => {
      const resolution = resolutions[index];
      const notes: string[] = [];
      const partial = hasUnreadable(r.p.raw_name);
      const lowConfidence = r.p.name_confidence < opts.lowConfidence;
      let level: ReviewLevel;
      let suggestedName: string | null = null;

      switch (resolution.kind) {
        case "matched": {
          const sure = resolution.score >= opts.sureScore && !partial && !lowConfidence;
          level = sure ? "ok" : "confirm";
          if (!sure) suggestedName = r.recognized!.matchedName;
          break;
        }
        case "renamed":
          level = "confirm";
          notes.push(`Nouveau pseudo de ${playerName.get(resolution.playerId)} ?`);
          if (partial || lowConfidence) suggestedName = playerName.get(resolution.playerId) ?? null;
          break;
        case "substitute":
          level = "confirm";
          notes.push(`Remplaçant de l'équipe ${teamById.get(resolution.teamId)?.name} ?`);
          break;
        case "otherTeam":
          level = "confirm";
          notes.push(`Joueur inscrit dans l'équipe ${teamById.get(resolution.teamId)?.name}.`);
          break;
        case "unknown":
          level = status === "identified" ? "confirm" : "blocking";
          break;
      }
      if (status !== "identified") level = "blocking";
      if (partial) notes.push("Lecture partielle (caractères illisibles).");

      const resolvedId = "playerId" in resolution ? resolution.playerId : null;
      if (r.p.matched_player_id && r.p.matched_player_id !== resolvedId) {
        notes.push("L'IA proposait un autre joueur.");
        if (level === "ok") level = "confirm";
      }

      return {
        index,
        rawName: r.p.raw_name,
        kills: r.p.kills,
        nameConfidence: r.p.name_confidence,
        aiPlayerId: r.p.matched_player_id,
        resolution,
        level,
        suggestedName,
        candidates: r.candidates,
        notes,
      };
    });

    return {
      index: teamIndex,
      placement: group.placement,
      teamId,
      status,
      identifiedBy,
      votes,
      aiTeamId: group.matched_team_id,
      level: status === "identified" ? maxLevel(players.map((p) => p.level)) : "blocking",
      players,
    };
  });

  // Cross-group checks.
  const groupsByTeam = new Map<string, number[]>();
  for (const t of teams)
    if (t.teamId) groupsByTeam.set(t.teamId, [...(groupsByTeam.get(t.teamId) ?? []), t.index]);
  for (const [id, idx] of groupsByTeam) {
    if (idx.length < 2) continue;
    issues.push({
      code: "team_twice",
      severity: "error",
      message: `L'équipe ${teamById.get(id)?.name} est reconnue dans plusieurs groupes (${idx.map((i) => i + 1).join(", ")}).`,
      teamIndex: idx[1],
    });
    for (const i of idx) teams[i].level = "blocking";
  }

  const seenPlayer = new Map<string, number>();
  for (const t of teams) {
    for (const p of t.players) {
      const r = p.resolution;
      if (r.kind !== "matched" && r.kind !== "renamed" && r.kind !== "otherTeam") continue;
      if (seenPlayer.has(r.playerId)) {
        issues.push({
          code: "player_twice",
          severity: "warning",
          message: `${playerName.get(r.playerId)} est reconnu deux fois dans la partie.`,
          teamIndex: t.index,
          playerIndex: p.index,
        });
        if (p.level === "ok") p.level = "confirm";
        if (t.level === "ok") t.level = "confirm";
      } else {
        seenPlayer.set(r.playerId, t.index);
      }
    }
  }

  return { teams, issues, blocking: teams.some((t) => t.level === "blocking") };
}
