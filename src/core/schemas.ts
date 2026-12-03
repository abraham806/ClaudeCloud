import { z } from "zod";

/* ------------------------------------------------------------------ */
/* Tournament configuration                                            */
/* ------------------------------------------------------------------ */

export const TournamentModeSchema = z.enum(["solo", "duo", "squad"]);
export type TournamentMode = z.infer<typeof TournamentModeSchema>;

/** Players on the field per team, by mode (CODM Battle Royale). */
export const DEFAULT_TEAM_SIZE: Record<TournamentMode, number> = { solo: 1, duo: 2, squad: 4 };

/** Points for a range of placements, inclusive (e.g. 11–14 → 1 point). */
export const PlacementRuleSchema = z
  .object({
    from: z.number().int().min(1),
    to: z.number().int().min(1),
    points: z.number().min(0),
  })
  .refine((r) => r.to >= r.from, { message: "`to` doit être ≥ `from`" });
export type PlacementRule = z.infer<typeof PlacementRuleSchema>;

/**
 * Tie-breakers applied, in order, after total points (which always comes first).
 * - wins: number of 1st places (more is better)
 * - totalKills: kills over the tournament (more is better)
 * - bestPlacement: best placement in a single match (lower is better)
 * - lastMatchPlacement: placement in the last match played (lower is better)
 */
export const TiebreakerSchema = z.enum([
  "wins",
  "totalKills",
  "bestPlacement",
  "lastMatchPlacement",
]);
export type Tiebreaker = z.infer<typeof TiebreakerSchema>;

export const ScoringSchema = z
  .object({
    placementPoints: z.array(PlacementRuleSchema),
    killPoints: z.number().min(0),
    tiebreakers: z.array(TiebreakerSchema),
  })
  .superRefine((s, ctx) => {
    const sorted = [...s.placementPoints].sort((a, b) => a.from - b.from);
    for (let i = 1; i < sorted.length; i++) {
      if (sorted[i].from <= sorted[i - 1].to) {
        ctx.addIssue({
          code: "custom",
          message: `Plages de places qui se chevauchent : ${sorted[i - 1].from}–${sorted[i - 1].to} et ${sorted[i].from}–${sorted[i].to}`,
          path: ["placementPoints"],
        });
      }
    }
    if (new Set(s.tiebreakers).size !== s.tiebreakers.length) {
      ctx.addIssue({
        code: "custom",
        message: "Critère de départage en double",
        path: ["tiebreakers"],
      });
    }
  });
export type Scoring = z.infer<typeof ScoringSchema>;

export const PosterNameSourceSchema = z.enum(["ingame", "registered"]);
export type PosterNameSource = z.infer<typeof PosterNameSourceSchema>;

export const TournamentSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** ISO date, e.g. 2026-12-03 */
  date: z.iso.date(),
  mode: TournamentModeSchema,
  teamSize: z.number().int().min(1),
  maxSubs: z.number().int().min(0).default(2),
  matchCount: z.number().int().min(1),
  scoring: ScoringSchema,
  posterNameSource: PosterNameSourceSchema.default("ingame"),
});
export type Tournament = z.infer<typeof TournamentSchema>;

/* ------------------------------------------------------------------ */
/* Roster                                                              */
/* ------------------------------------------------------------------ */

export const PlayerSchema = z.object({
  id: z.string().min(1),
  /** Name as known at registration (may be approximate). */
  displayName: z.string().min(1),
  /** Other names this player has been seen with (validated readings). */
  aliases: z.array(z.string().min(1)).default([]),
  isSub: z.boolean().default(false),
  /** In-game UID, when known. */
  uid: z.string().optional(),
});
export type Player = z.infer<typeof PlayerSchema>;

export const TeamSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  tag: z.string().optional(),
  players: z.array(PlayerSchema),
});
export type Team = z.infer<typeof TeamSchema>;

export const RosterSchema = z.array(TeamSchema);
export type Roster = z.infer<typeof RosterSchema>;

/* ------------------------------------------------------------------ */
/* AI extraction output (exact shape of prompts/extraction-v1.md)      */
/* Kept structurally lenient: coherence is checked by validateExtraction */
/* so that the organizer can fix values instead of losing the reading. */
/* ------------------------------------------------------------------ */

export const ExtractedPlayerSchema = z.object({
  raw_name: z.string(),
  matched_player_id: z.string().nullable(),
  name_confidence: z.number().min(0).max(1),
  kills: z.number().int().nullable(),
  source_screens: z.array(z.number().int().min(0)).default([]),
});
export type ExtractedPlayer = z.infer<typeof ExtractedPlayerSchema>;

export const ExtractedTeamSchema = z.object({
  placement: z.number().int().nullable(),
  matched_team_id: z.string().nullable(),
  displayed_team_kills: z.number().int().nullable(),
  displayed_points: z.number().nullable(),
  incomplete: z.boolean(),
  players: z.array(ExtractedPlayerSchema),
});
export type ExtractedTeam = z.infer<typeof ExtractedTeamSchema>;

export const ExtractionResultSchema = z.object({
  screens: z.array(
    z.object({
      index: z.number().int().min(0),
      screen_type: z.enum(["ranking", "details", "other"]),
      notes: z.string().default(""),
    }),
  ),
  teams: z.array(ExtractedTeamSchema),
  warnings: z.array(z.string()).default([]),
});
export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

/* ------------------------------------------------------------------ */
/* Validated match result (after human review)                         */
/* ------------------------------------------------------------------ */

export const MatchPlayerResultSchema = z.object({
  /** What the AI read, always kept (golden rule #4). */
  rawName: z.string(),
  /** Roster player, or null if not linked to a known player. */
  playerId: z.string().nullable(),
  /** Validated in-game name (may differ from rawName after a manual fix). */
  nameOnPoster: z.string().min(1),
  kills: z.number().int().min(0),
});
export type MatchPlayerResult = z.infer<typeof MatchPlayerResultSchema>;

export const MatchTeamResultSchema = z.object({
  teamId: z.string().min(1),
  placement: z.number().int().min(1),
  players: z.array(MatchPlayerResultSchema),
});
export type MatchTeamResult = z.infer<typeof MatchTeamResultSchema>;

export const MatchResultSchema = z
  .object({
    matchNumber: z.number().int().min(1),
    /** Teams absent from the match are simply not listed (0 point). */
    teams: z.array(MatchTeamResultSchema),
  })
  .superRefine((m, ctx) => {
    const placements = m.teams.map((t) => t.placement);
    if (new Set(placements).size !== placements.length) {
      ctx.addIssue({ code: "custom", message: "Places en double", path: ["teams"] });
    }
    const ids = m.teams.map((t) => t.teamId);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: "custom", message: "Équipe présente deux fois", path: ["teams"] });
    }
  });
export type MatchResult = z.infer<typeof MatchResultSchema>;

/**
 * Same shape as ExtractionResultSchema, with every field required and no defaults:
 * this is the JSON schema imposed on the AI (structured output). The answer is still
 * validated afterwards with validateExtraction (golden rule #2).
 */
export const ExtractionWireSchema = z.object({
  screens: z.array(
    z.object({
      index: z.number().int(),
      screen_type: z.enum(["ranking", "details", "other"]),
      notes: z.string(),
    }),
  ),
  teams: z.array(
    z.object({
      placement: z.number().int().nullable(),
      matched_team_id: z.string().nullable(),
      displayed_team_kills: z.number().int().nullable(),
      displayed_points: z.number().nullable(),
      incomplete: z.boolean(),
      players: z.array(
        z.object({
          raw_name: z.string(),
          matched_player_id: z.string().nullable(),
          name_confidence: z.number(),
          kills: z.number().int().nullable(),
          source_screens: z.array(z.number().int()),
        }),
      ),
    }),
  ),
  warnings: z.array(z.string()),
});
