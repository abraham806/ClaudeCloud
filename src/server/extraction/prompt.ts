import { readFileSync } from "node:fs";
import path from "node:path";
import type { Team } from "@/core";
import type { ExtractionContext } from "./types";

export interface ExtractionPrompt {
  /** e.g. "v1" (from prompts/extraction-v1.md) */
  version: string;
  system: string;
  userTemplate: string;
}

/** Splits a prompt file into its SYSTEM block and its USER template (first code block of the USER section). */
export function parsePromptFile(markdown: string, version: string): ExtractionPrompt {
  const text = markdown.replace(/\r\n/g, "\n");
  const section = (title: string): string | null => {
    const start = new RegExp(`^## ${title}[^\\n]*\\n`, "m").exec(text);
    if (!start) return null;
    const rest = text.slice(start.index + start[0].length);
    const end = /^---\s*$/m.exec(rest);
    return end ? rest.slice(0, end.index) : rest;
  };
  const system = section("SYSTEM");
  const user = section("USER");
  const userBlock = user ? /```[^\n]*\n([\s\S]*?)\n```/.exec(user) : null;
  if (!system || !userBlock) {
    throw new Error(`Prompt ${version} : sections « ## SYSTEM » ou « ## USER » introuvables.`);
  }
  return { version, system: system.trim(), userTemplate: userBlock[1].trim() };
}

/** Reads prompts/extraction-<version>.md from the project root. */
export function loadPrompt(version = "v1", root = process.cwd()): ExtractionPrompt {
  const file = path.join(root, "prompts", `extraction-${version}.md`);
  return parsePromptFile(readFileSync(file, "utf8"), version);
}

/** Roster in the format documented in the prompt. */
export function rosterForPrompt(roster: Team[]) {
  return roster.map((team) => ({
    team_id: team.id,
    team_name: team.name,
    ...(team.lobbyLabel ? { lobby_label: team.lobbyLabel } : {}),
    players: team.players.map((p) => ({
      player_id: p.id,
      name: p.displayName,
      aliases: p.aliases,
      is_sub: p.isSub,
    })),
  }));
}

/** Fills the USER template for one match. */
export function buildUserText(
  prompt: ExtractionPrompt,
  context: ExtractionContext,
  roster: Team[],
  imageCount: number,
): string {
  const labels = Array.from({ length: imageCount }, (_, i) => `[image ${i}]`).join(", ");
  return prompt.userTemplate
    .replaceAll("{match_number}", String(context.matchNumber))
    .replaceAll("{tournament_name}", context.tournamentName)
    .replaceAll("{solo|duo|squad}", context.mode)
    .replaceAll("{team_size}", String(context.teamSize))
    .replaceAll("{roster_json}", JSON.stringify(rosterForPrompt(roster), null, 2))
    .replace(/\[image 0\], \[image 1\], …/, labels);
}
