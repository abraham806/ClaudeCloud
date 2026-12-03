import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { RosterSchema, TournamentModeSchema, type Roster } from "@/core";
import type { ExtractionContext, ImageInput, ImageMediaType } from "../extraction/types";

/** expected.json: the true result of one match (written from the validated final ranking). */
export const ExpectedMatchSchema = z.object({
  teams: z.array(
    z.object({
      team_id: z.string(),
      /** In-game label ("ÉQUIPE10"), when shown. */
      team_label: z.string().optional(),
      placement: z.number().int().min(1),
      /** Team kills when the per-player detail is unknown (e.g. only the "Détails" screen). */
      team_kills: z.number().int().min(0).optional(),
      players: z.array(
        z.object({
          /** Exact in-game name, character by character. */
          name: z.string().min(1),
          /** Roster player, or null for an unregistered player (substitute, renamed…). */
          player_id: z.string().nullable(),
          kills: z.number().int().min(0),
        }),
      ),
    }),
  ),
});
export type ExpectedMatch = z.infer<typeof ExpectedMatchSchema>;

export const CaseContextSchema = z.object({
  tournamentName: z.string().default("Tournoi"),
  matchNumber: z.number().int().min(1).default(1),
  mode: TournamentModeSchema.default("squad"),
  teamSize: z.number().int().min(1).default(4),
  notes: z.string().optional(),
});

export interface BenchCase {
  name: string;
  dir: string;
  context: ExtractionContext;
  roster: Roster;
  expected: ExpectedMatch;
  images: ImageInput[];
  /** Canned answer for the mock provider (mock-response.json), if any. */
  mockResponse: unknown | null;
}

const MEDIA: Record<string, ImageMediaType> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
};

function readJson(file: string): unknown {
  return JSON.parse(readFileSync(file, "utf8"));
}

/** A file of the case folder, or else of its parent (tournament level: shared roster, scoring…). */
export function findInCaseOrParent(dir: string, file: string): string | null {
  for (const d of [dir, path.dirname(dir)]) {
    const f = path.join(d, file);
    if (existsSync(f)) return f;
  }
  return null;
}

/** Captures of a case: images in its folder and in its private/ subfolder, sorted by name. */
function loadImages(dir: string): ImageInput[] {
  const dirs = [dir, path.join(dir, "private")].filter(
    (d) => existsSync(d) && statSync(d).isDirectory(),
  );
  return dirs
    .flatMap((d) => readdirSync(d).map((f) => path.join(d, f)))
    .filter((f) => MEDIA[path.extname(f).toLowerCase()])
    .sort((a, b) => path.basename(a).localeCompare(path.basename(b), "fr", { numeric: true }))
    .map((f) => ({
      mediaType: MEDIA[path.extname(f).toLowerCase()],
      base64: readFileSync(f).toString("base64"),
      name: path.relative(dir, f),
    }));
}

export function loadCase(dir: string): BenchCase {
  const name = path.basename(dir);
  const parentCtx = path.join(path.dirname(dir), "case.json");
  const ctxFile = path.join(dir, "case.json");
  const context = CaseContextSchema.parse({
    ...((existsSync(parentCtx) ? readJson(parentCtx) : {}) as object),
    ...((existsSync(ctxFile) ? readJson(ctxFile) : {}) as object),
  });
  const rosterFile = findInCaseOrParent(dir, "roster.json");
  const mockFile = path.join(dir, "mock-response.json");
  try {
    return {
      name,
      dir,
      context: {
        tournamentName: context.tournamentName,
        matchNumber: context.matchNumber,
        mode: context.mode,
        teamSize: context.teamSize,
      },
      roster: RosterSchema.parse(rosterFile ? readJson(rosterFile) : null),
      expected: ExpectedMatchSchema.parse(readJson(path.join(dir, "expected.json"))),
      images: loadImages(dir),
      mockResponse: existsSync(mockFile) ? readJson(mockFile) : null,
    };
  } catch (error) {
    throw new Error(`Cas « ${name} » invalide : ${(error as Error).message}`);
  }
}

/** Every folder under `root` (up to 3 levels, private/ included) that holds an expected.json. */
export function findCaseDirs(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string, depth: number) => {
    if (existsSync(path.join(dir, "expected.json"))) {
      out.push(dir);
      return;
    }
    if (depth === 0) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(path.join(dir, entry.name), depth - 1);
    }
  };
  if (existsSync(root)) walk(root, 3);
  return out.sort();
}

/** Perfect extraction built from expected.json (mock fallback when no mock-response.json). */
export function expectedAsExtraction(expected: ExpectedMatch) {
  return {
    screens: [{ index: 0, screen_type: "ranking", notes: "" }],
    teams: expected.teams.map((t) => ({
      placement: t.placement,
      displayed_team_label: t.team_label ?? null,
      matched_team_id: t.team_id,
      displayed_team_kills: t.team_kills ?? null,
      displayed_points: null,
      incomplete: false,
      players: t.players.map((p) => ({
        raw_name: p.name,
        matched_player_id: p.player_id,
        name_confidence: 1,
        kills: p.kills,
        source_screens: [0],
      })),
    })),
    warnings: [],
  };
}
