import { describe, expect, it } from "vitest";
import { sampleRoster } from "@/core/fixtures";
import { buildUserText, loadPrompt, parsePromptFile, rosterForPrompt } from "./prompt";

const ctx = {
  tournamentName: "Coupe de Dakar",
  matchNumber: 2,
  mode: "squad" as const,
  teamSize: 4,
};

describe("loadPrompt (prompts/extraction-v1.md)", () => {
  const prompt = loadPrompt("v1");

  it("extracts the SYSTEM block and the USER template", () => {
    expect(prompt.system.startsWith("Tu es un extracteur de données")).toBe(true);
    expect(prompt.system).toContain("Réponds uniquement avec le JSON");
    expect(prompt.system).not.toContain("## USER");
    expect(prompt.userTemplate.startsWith("Partie n°{match_number}")).toBe(true);
  });

  it("fills every placeholder of the USER template", () => {
    const text = buildUserText(prompt, ctx, sampleRoster(), 3);
    expect(text).toContain("Partie n°2 du tournoi « Coupe de Dakar » — mode squad, 4 joueurs");
    expect(text).toContain("[image 0], [image 1], [image 2]");
    expect(text).not.toMatch(/\{[a-z_|]+\}/);
    expect(text).toContain('"player_id": "p_boss"');
    expect(text).toContain("꧁ᴮᴼˢˢ亗Ndiaye꧂"); // exact characters sent to the AI
  });

  it("fails clearly on a malformed prompt file", () => {
    expect(() => parsePromptFile("# rien", "vX")).toThrow(/introuvables/);
  });

  it("accepts Windows line endings", () => {
    const md =
      "## SYSTEM\r\n\r\nSys.\r\n\r\n---\r\n\r\n## USER\r\n\r\n```\r\nPartie {match_number}\r\n```\r\n";
    expect(parsePromptFile(md, "v9")).toEqual({
      version: "v9",
      system: "Sys.",
      userTemplate: "Partie {match_number}",
    });
  });
});

describe("rosterForPrompt", () => {
  it("uses the format documented in the prompt", () => {
    expect(rosterForPrompt(sampleRoster())[0]).toEqual({
      team_id: "t_lions",
      team_name: "Lions de Mbao",
      players: expect.arrayContaining([
        { player_id: "p_boss", name: "꧁ᴮᴼˢˢ亗Ndiaye꧂", aliases: ["BOSS Ndiaye"], is_sub: false },
      ]),
    });
  });
});

describe("prompt v2", () => {
  const v2 = loadPrompt("v2");
  it("loads and asks for the in-game team label", () => {
    expect(v2.system).toContain("displayed_team_label");
    expect(v2.system).toContain("DÉTAILS");
    expect(buildUserText(v2, ctx, sampleRoster(), 2)).toContain("[image 0], [image 1]");
  });
  it("sends the lobby label in the roster when known", () => {
    const roster = sampleRoster().map((t, i) => (i === 0 ? { ...t, lobbyLabel: "ÉQUIPE10" } : t));
    expect(rosterForPrompt(roster)[0]).toMatchObject({ lobby_label: "ÉQUIPE10" });
    expect(rosterForPrompt(roster)[1]).not.toHaveProperty("lobby_label");
  });
});
