import { comparableForm } from "./matching/normalize";
import { computeMatchPoints } from "./scoring";
import type { MatchResult, Team, Tiebreaker, Tournament } from "./schemas";

export interface MatchLine {
  matchNumber: number;
  /** null when the team did not play this match (0 point). */
  placement: number | null;
  placementPoints: number;
  kills: number;
  killPoints: number;
  penaltyPoints: number;
  total: number;
}

export interface PlayerStanding {
  /** Stable key: roster player id, or the team + normalized name for unlinked players. */
  key: string;
  playerId: string | null;
  teamId: string;
  /** Name to show (in-game name or registered name, per tournament option). */
  name: string;
  kills: number;
  killsByMatch: Record<number, number>;
}

export interface TeamStanding {
  rank: number;
  /** True when the team is still level with another one after every tie-breaker. */
  tied: boolean;
  teamId: string;
  teamName: string;
  placementPoints: number;
  killPoints: number;
  penaltyPoints: number;
  totalKills: number;
  total: number;
  wins: number;
  bestPlacement: number | null;
  lastMatchPlacement: number | null;
  matchesPlayed: number;
  perMatch: MatchLine[];
  players: PlayerStanding[];
}

export interface Standings {
  teams: TeamStanding[];
  /** Players with the most kills over the tournament (several if tied; empty if nobody scored). */
  mvps: PlayerStanding[];
}

const worst = (n: number | null) => (n === null ? Number.POSITIVE_INFINITY : n);

/** Lower placement first; "never played" (null) last. Never NaN (∞ − ∞). */
function comparePlacements(a: number | null, b: number | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a - b;
}

/** Negative when `a` ranks before `b` on this criterion, 0 when equal. */
function compareOn(c: Tiebreaker, a: TeamStanding, b: TeamStanding): number {
  switch (c) {
    case "wins":
      return b.wins - a.wins;
    case "totalKills":
      return b.totalKills - a.totalKills;
    case "bestPlacement":
      return comparePlacements(a.bestPlacement, b.bestPlacement);
    case "lastMatchPlacement":
      return comparePlacements(a.lastMatchPlacement, b.lastMatchPlacement);
  }
}

export function compareTeams(a: TeamStanding, b: TeamStanding, tiebreakers: Tiebreaker[]): number {
  if (a.total !== b.total) return b.total - a.total;
  for (const c of tiebreakers) {
    const d = compareOn(c, a, b);
    if (d !== 0) return d;
  }
  return 0;
}

/**
 * Cumulative tournament standings. Deterministic: every team of the roster is listed,
 * a team absent from a match scores 0 for it, and fully tied teams share a rank.
 */
export function computeStandings(
  tournament: Pick<Tournament, "scoring" | "posterNameSource">,
  teams: Team[],
  matches: MatchResult[],
): Standings {
  const { scoring } = tournament;
  const sortedMatches = [...matches].sort((a, b) => a.matchNumber - b.matchNumber);
  const numbers = sortedMatches.map((m) => m.matchNumber);
  if (new Set(numbers).size !== numbers.length) {
    throw new Error("Deux parties portent le même numéro.");
  }
  const lastMatchNumber = numbers.length ? numbers[numbers.length - 1] : null;

  const teamById = new Map(teams.map((t) => [t.id, t]));
  const playerById = new Map(teams.flatMap((t) => t.players.map((p) => [p.id, p] as const)));

  const rows = new Map<string, TeamStanding>();
  const players = new Map<string, PlayerStanding>();
  for (const t of teams) {
    rows.set(t.id, {
      rank: 0,
      tied: false,
      teamId: t.id,
      teamName: t.name,
      placementPoints: 0,
      killPoints: 0,
      penaltyPoints: 0,
      totalKills: 0,
      total: 0,
      wins: 0,
      bestPlacement: null,
      lastMatchPlacement: null,
      matchesPlayed: 0,
      perMatch: [],
      players: [],
    });
  }

  for (const match of sortedMatches) {
    const points = new Map(computeMatchPoints(match, scoring).map((p) => [p.teamId, p]));
    for (const id of points.keys()) {
      if (!teamById.has(id))
        throw new Error(`Équipe inconnue dans la partie ${match.matchNumber} : ${id}`);
    }

    for (const row of rows.values()) {
      const p = points.get(row.teamId);
      if (!p) {
        row.perMatch.push({
          matchNumber: match.matchNumber,
          placement: null,
          placementPoints: 0,
          kills: 0,
          killPoints: 0,
          penaltyPoints: 0,
          total: 0,
        });
        continue;
      }
      row.perMatch.push({ matchNumber: match.matchNumber, ...p });
      row.matchesPlayed++;
      row.placementPoints += p.placementPoints;
      row.killPoints += p.killPoints;
      row.penaltyPoints += p.penaltyPoints;
      row.totalKills += p.kills;
      row.total += p.total;
      if (p.placement === 1) row.wins++;
      row.bestPlacement = Math.min(worst(row.bestPlacement), p.placement);
      if (match.matchNumber === lastMatchNumber) row.lastMatchPlacement = p.placement;
    }

    for (const team of match.teams) {
      for (const pr of team.players) {
        const key = pr.playerId
          ? `p:${pr.playerId}`
          : `n:${team.teamId}:${comparableForm(pr.nameOnPoster)}`;
        let ps = players.get(key);
        if (!ps) {
          ps = {
            key,
            playerId: pr.playerId,
            teamId: team.teamId,
            name: pr.nameOnPoster,
            kills: 0,
            killsByMatch: {},
          };
          players.set(key, ps);
        }
        ps.kills += pr.kills;
        ps.killsByMatch[match.matchNumber] = (ps.killsByMatch[match.matchNumber] ?? 0) + pr.kills;
        // In-game name: the latest one seen wins (matches are processed in order).
        ps.name = pr.nameOnPoster;
      }
    }
  }

  for (const ps of players.values()) {
    if (tournament.posterNameSource === "registered" && ps.playerId) {
      const registered = playerById.get(ps.playerId);
      if (registered) ps.name = registered.displayName;
    }
    rows.get(ps.teamId)?.players.push(ps);
  }
  for (const row of rows.values())
    row.players.sort((a, b) => b.kills - a.kills || a.name.localeCompare(b.name));

  const sorted = [...rows.values()].sort(
    (a, b) => compareTeams(a, b, scoring.tiebreakers) || a.teamName.localeCompare(b.teamName),
  );
  sorted.forEach((row, i) => {
    const prev = sorted[i - 1];
    if (prev && compareTeams(prev, row, scoring.tiebreakers) === 0) {
      row.rank = prev.rank;
      row.tied = prev.tied = true;
    } else {
      row.rank = i + 1;
    }
  });

  const all = [...players.values()];
  const maxKills = Math.max(0, ...all.map((p) => p.kills));
  const mvps = maxKills > 0 ? all.filter((p) => p.kills === maxKills) : [];

  return { teams: sorted, mvps };
}
