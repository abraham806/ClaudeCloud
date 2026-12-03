/** Test fixtures: difficult in-game names, a sample roster and builders. */
import type {
  ExtractedPlayer,
  ExtractedTeam,
  ExtractionResult,
  MatchResult,
  Team,
} from "../schemas";

/** Real-looking stylized names that must survive reading, matching and the poster. */
export const HARD_NAMES = {
  boss: "꧁ᴮᴼˢˢ亗Ndiaye꧂",
  raptor: "𝕏_𝓡𝓪𝓹𝓽𝓸𝓻",
  sen: "ツＳＥＮ★",
  fr: "乂Ғ尺乂",
  god: "ᴳᵒᵈ×Killer",
  lion: "Lion🔥221",
} as const;

/** Cyrillic look-alikes: visually Latin, but different code points. */
export const CYRILLIC_LOOKALIKES = {
  /** К, і, е are Cyrillic */
  killer: "Кіllеr",
  /** М, О, А are Cyrillic, "USS" is Latin */
  moussa: "МОUSSА",
  /** р, о are Cyrillic */
  pop: "рор",
} as const;

export function player(
  id: string,
  displayName: string,
  extra: { aliases?: string[]; isSub?: boolean } = {},
) {
  return { id, displayName, aliases: extra.aliases ?? [], isSub: extra.isSub ?? false };
}

/** Squad roster (4 starters + optional subs per team). */
export function sampleRoster(): Team[] {
  return [
    {
      id: "t_lions",
      name: "Lions de Mbao",
      players: [
        player("p_boss", HARD_NAMES.boss, { aliases: ["BOSS Ndiaye"] }),
        player("p_lion", HARD_NAMES.lion),
        player("p_moussa", "Moussa10"),
        player("p_ibou", "Ibou_SN"),
        player("p_pape", "PapeSub", { isSub: true }),
      ],
    },
    {
      id: "t_raptors",
      name: "Raptors",
      players: [
        player("p_raptor", HARD_NAMES.raptor),
        player("p_sen", HARD_NAMES.sen),
        player("p_fr", HARD_NAMES.fr),
        player("p_god", HARD_NAMES.god),
      ],
    },
    {
      id: "t_dakar",
      name: "Dakar Kings",
      players: [
        player("p_killer", "Killer"),
        player("p_awa", "AwaQueen"),
        player("p_modou", "Modou77"),
        player("p_fatou", "FatouX"),
      ],
    },
  ];
}

export function xPlayer(
  raw_name: string,
  kills: number | null,
  extra: Partial<ExtractedPlayer> = {},
): ExtractedPlayer {
  return {
    raw_name,
    kills,
    matched_player_id: null,
    name_confidence: 0.95,
    source_screens: [0],
    ...extra,
  };
}

export function xTeam(
  placement: number | null,
  players: ExtractedPlayer[],
  extra: Partial<ExtractedTeam> = {},
): ExtractedTeam {
  return {
    placement,
    matched_team_id: null,
    displayed_team_kills: null,
    displayed_points: null,
    incomplete: false,
    players,
    ...extra,
  };
}

export function extraction(teams: ExtractedTeam[], warnings: string[] = []): ExtractionResult {
  return { screens: [{ index: 0, screen_type: "ranking", notes: "" }], teams, warnings };
}

/**
 * Compact match builder for standings tests: one player per team named after it,
 * unless `players` is given. Rows: [teamId, placement, kills].
 */
export function match(matchNumber: number, rows: [string, number, number][]): MatchResult {
  return {
    matchNumber,
    teams: rows.map(([teamId, placement, kills]) => ({
      teamId,
      placement,
      players: [
        { rawName: `${teamId}-1`, playerId: `${teamId}-1`, nameOnPoster: `${teamId}-1`, kills },
      ],
    })),
  };
}

/** Roster of single-player teams (ids "A", "B"… with player "A-1"…). */
export function simpleTeams(...ids: string[]): Team[] {
  return ids.map((id) => ({ id, name: `Équipe ${id}`, players: [player(`${id}-1`, `${id}-1`)] }));
}
