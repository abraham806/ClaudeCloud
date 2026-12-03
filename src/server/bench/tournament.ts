import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import {
  PosterNameSourceSchema,
  RosterSchema,
  ScoringSchema,
  computeStandings,
  type MatchResult,
  type Roster,
  type Standings,
} from "@/core";
import { CaseContextSchema, ExpectedMatchSchema, type ExpectedMatch } from "./case";

/** tournament.json: scoring and the official final standings, to check src/core against reality. */
export const TournamentFileSchema = z.object({
  name: z.string(),
  scoring: ScoringSchema,
  posterNameSource: PosterNameSourceSchema.default("ingame"),
  officialStandings: z.array(
    z.object({
      rank: z.number().int().min(1),
      team_id: z.string(),
      matches: z.number().int().min(0),
      placement_points: z.number(),
      kills: z.number().int().min(0),
      total: z.number(),
    }),
  ),
});
export type TournamentFile = z.infer<typeof TournamentFileSchema>;

/** Validated result of a match, from an expected.json (or result.json). */
export function matchFromExpected(expected: ExpectedMatch, matchNumber: number): MatchResult {
  return {
    matchNumber,
    teams: expected.teams.map((t) => {
      const playerKills = t.players.reduce((n, p) => n + p.kills, 0);
      if (t.team_kills !== undefined && t.team_kills < playerKills) {
        throw new Error(
          `Partie ${matchNumber}, ${t.team_id} : team_kills (${t.team_kills}) < somme des joueurs (${playerKills}).`,
        );
      }
      return {
        teamId: t.team_id,
        placement: t.placement,
        players: t.players.map((p) => ({
          rawName: p.name,
          playerId: p.player_id,
          nameOnPoster: p.name,
          kills: p.kills,
        })),
        unattributedKills: t.team_kills !== undefined ? t.team_kills - playerKills : undefined,
      };
    }),
  };
}

export interface StandingCheck {
  rank: number;
  teamId: string;
  teamName: string;
  official: TournamentFile["officialStandings"][number] | null;
  computed: {
    rank: number;
    matches: number;
    placementPoints: number;
    kills: number;
    total: number;
  } | null;
  ok: boolean;
}

/**
 * Same rank, or a fully tied group where the official ranking just numbered the teams
 * one after the other (13, 14, 15 for three teams level at 0).
 */
function rankMatches(
  computedRank: number,
  officialRank: number,
  standings: Standings,
  teamId: string,
): boolean {
  if (computedRank === officialRank) return true;
  const team = standings.teams.find((t) => t.teamId === teamId);
  if (!team?.tied) return false;
  const groupSize = standings.teams.filter((t) => t.rank === computedRank).length;
  return officialRank >= computedRank && officialRank < computedRank + groupSize;
}

/** Compares computed standings with the official ones, field by field. */
export function checkStandings(
  standings: Standings,
  official: TournamentFile["officialStandings"],
): StandingCheck[] {
  const rows: StandingCheck[] = official.map((o) => {
    const c = standings.teams.find((t) => t.teamId === o.team_id);
    const computed = c
      ? {
          rank: c.rank,
          matches: c.matchesPlayed,
          placementPoints: c.placementPoints,
          kills: c.totalKills,
          total: c.total,
        }
      : null;
    return {
      rank: o.rank,
      teamId: o.team_id,
      teamName: c?.teamName ?? o.team_id,
      official: o,
      computed,
      ok:
        computed !== null &&
        rankMatches(computed.rank, o.rank, standings, o.team_id) &&
        computed.matches === o.matches &&
        computed.placementPoints === o.placement_points &&
        computed.kills === o.kills &&
        computed.total === o.total,
    };
  });
  for (const t of standings.teams) {
    if (!official.some((o) => o.team_id === t.teamId)) {
      rows.push({
        rank: t.rank,
        teamId: t.teamId,
        teamName: t.teamName,
        official: null,
        computed: {
          rank: t.rank,
          matches: t.matchesPlayed,
          placementPoints: t.placementPoints,
          kills: t.totalKills,
          total: t.total,
        },
        ok: false,
      });
    }
  }
  return rows;
}

export interface LoadedTournament {
  file: TournamentFile;
  roster: Roster;
  matches: MatchResult[];
  standings: Standings;
}

/** Loads a tournament folder (tournament.json, roster.json, partie-N/expected.json or result.json) and computes its standings. */
export function loadTournament(dir: string): LoadedTournament {
  const read = (f: string) => JSON.parse(readFileSync(path.join(dir, f), "utf8")) as unknown;
  const file = TournamentFileSchema.parse(read("tournament.json"));
  const roster = RosterSchema.parse(read("roster.json"));
  const matches: MatchResult[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const sub = path.join(dir, entry.name);
    const resultFile = ["expected.json", "result.json"]
      .map((f) => path.join(sub, f))
      .find((f) => existsSync(f));
    if (!resultFile) continue;
    const ctxFile = path.join(sub, "case.json");
    const ctx = CaseContextSchema.parse(
      existsSync(ctxFile) ? JSON.parse(readFileSync(ctxFile, "utf8")) : {},
    );
    const expected = ExpectedMatchSchema.parse(JSON.parse(readFileSync(resultFile, "utf8")));
    matches.push(matchFromExpected(expected, ctx.matchNumber));
  }
  const standings = computeStandings(
    { scoring: file.scoring, posterNameSource: file.posterNameSource },
    roster,
    matches,
  );
  return { file, roster, matches, standings };
}
