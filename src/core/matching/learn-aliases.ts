import type { MatchResult, Team } from "../schemas";
import { canonical, hasUnreadable } from "./normalize";

export interface LearnedAlias {
  playerId: string;
  alias: string;
}

/**
 * Adds every validated in-game name of a match as an alias of its player, so the app
 * recognizes players better from one tournament to the next. Pure: returns a new roster.
 * Partial readings (with �) are never learned. Unlinked players (playerId null) are skipped.
 */
export function learnAliases(
  match: MatchResult,
  roster: Team[],
): { roster: Team[]; added: LearnedAlias[] } {
  const names = new Map<string, string[]>();
  for (const team of match.teams) {
    for (const p of team.players) {
      if (!p.playerId) continue;
      names.set(p.playerId, [...(names.get(p.playerId) ?? []), p.rawName, p.nameOnPoster]);
    }
  }

  const added: LearnedAlias[] = [];
  const next = roster.map((team) => ({
    ...team,
    players: team.players.map((player) => {
      const seen = names.get(player.id);
      if (!seen) return player;
      const known = new Set([player.displayName, ...player.aliases].map(canonical));
      const aliases = [...player.aliases];
      for (const name of seen) {
        const c = canonical(name);
        if (c === "" || hasUnreadable(c) || known.has(c)) continue;
        known.add(c);
        aliases.push(c);
        added.push({ playerId: player.id, alias: c });
      }
      return aliases.length === player.aliases.length ? player : { ...player, aliases };
    }),
  }));
  return { roster: next, added };
}
