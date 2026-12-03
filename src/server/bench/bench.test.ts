import path from "node:path";
import { describe, expect, it } from "vitest";
import { resolveTeams, validateExtraction } from "@/core";
import { expectedAsExtraction, findCaseDirs, loadCase, type ExpectedMatch } from "./case";
import { compareCase } from "./compare";
import { estimateCost, renderConsole, renderMarkdown, summarize, type BenchResult } from "./report";

const casesRoot = path.join(process.cwd(), "bench", "cases");

describe("bench cases", () => {
  it("finds and loads the invented case", () => {
    const dirs = findCaseDirs(casesRoot);
    expect(dirs.some((d) => d.endsWith("exemple-invente"))).toBe(true);
    const c = loadCase(dirs.find((d) => d.endsWith("exemple-invente"))!);
    expect(c.images).toHaveLength(1);
    expect(c.images[0]).toMatchObject({ mediaType: "image/png", name: "capture-1.png" });
    expect(c.context).toEqual({
      tournamentName: "Coupe inventée",
      matchNumber: 1,
      mode: "squad",
      teamSize: 4,
    });
    expect(c.roster).toHaveLength(3);
    expect(c.mockResponse).not.toBeNull();
  });
});

const expected: ExpectedMatch = {
  teams: [
    {
      team_id: "t_raptors",
      placement: 1,
      players: [
        { name: "𝕏_𝓡𝓪𝓹𝓽𝓸𝓻", player_id: "p_raptor", kills: 5 },
        { name: "ツＳＥＮ★", player_id: "p_sen", kills: 2 },
      ],
    },
    {
      team_id: "t_lions",
      placement: 2,
      players: [
        { name: "꧁ᴮᴼˢˢ亗Ndiaye꧂", player_id: "p_boss", kills: 4 },
        { name: "NewSub", player_id: null, kills: 1 },
      ],
    },
  ],
};

function score(raw: unknown) {
  const roster = loadCase(path.join(casesRoot, "exemple-invente")).roster;
  const v = validateExtraction(raw, { teamSize: 4 });
  return compareCase(expected, v, v.data ? resolveTeams(v.data, roster) : null);
}

describe("compareCase", () => {
  it("gives 100 % to a perfect reading", () => {
    const s = score(expectedAsExtraction(expected));
    expect(s).toMatchObject({
      schemaValid: true,
      teamsExpected: 2,
      teamsFound: 2,
      placementsCorrect: 2,
      teamsRecognized: 2,
      aiTeamIdsCorrect: 2,
      playersExpected: 4,
      playersFound: 4,
      namesExact: 4,
      killsCorrect: 4,
      playerLinksCorrect: 4,
      extraPlayers: 0,
    });
    expect(s.nameSimilaritySum).toBe(4);
  });

  it("measures wrong placements, kills, names and missing players", () => {
    const raw = expectedAsExtraction(expected);
    raw.teams[0].placement = 3; // wrong placement
    raw.teams[0].players[0].kills = 3; // wrong kill
    raw.teams[1].players[0].raw_name = "꧁ᴮᴼˢˢ亗Ndi�ye꧂"; // partial name
    raw.teams[1].players.pop(); // missing player
    raw.teams[1].matched_team_id = "t_raptors"; // AI's wrong team id
    const s = score(raw);
    expect(s.placementsCorrect).toBe(1);
    expect(s.killsCorrect).toBe(2);
    expect(s.namesExact).toBe(2);
    expect(s.nameSimilaritySum).toBeGreaterThan(2.9);
    expect(s.playersFound).toBe(3);
    expect(s.aiTeamIdsCorrect).toBe(1);
    expect(s.teamsRecognized).toBe(2); // the app re-checks and still finds the right teams
    expect(s.players.find((p) => p.expectedName === "NewSub")!.readName).toBeNull();
  });

  it("pairs teams by players even when the placement is wrong, and counts extra rows", () => {
    const raw = expectedAsExtraction(expected);
    raw.teams[0].placement = 2;
    raw.teams[1].placement = 1;
    raw.teams[0].players.push({
      raw_name: "Ghost",
      matched_player_id: null,
      name_confidence: 1,
      kills: 0,
      source_screens: [0],
    });
    const s = score(raw);
    expect(s.teamsFound).toBe(2);
    expect(s.placementsCorrect).toBe(0);
    expect(s.extraPlayers).toBe(1);
  });

  it("scores an invalid answer as unusable", () => {
    const s = score({ nope: true });
    expect(s.schemaValid).toBe(false);
    expect(s.teamsFound).toBe(0);
    expect(s.blockingErrors).toBeGreaterThan(0);
  });
});

describe("report", () => {
  const ok: BenchResult = {
    caseName: "c1",
    provider: "claude",
    model: "claude-opus-5-5",
    servedModel: "claude-opus-5-5",
    error: null,
    score: score(expectedAsExtraction(expected)),
    durationMs: 12_000,
    usage: { inputTokens: 10_000, outputTokens: 2_000 },
    costUsd: 0.08,
  };
  const failed: BenchResult = {
    ...ok,
    caseName: "c2",
    error: "Clé API invalide",
    score: null,
    durationMs: 1000,
    usage: null,
    costUsd: null,
  };

  it("estimates cost from the pricing table, or n/d when unknown", () => {
    const pricing = { models: { "claude-opus-5-5": { input: 4, output: 20 } } };
    expect(
      estimateCost("claude-opus-5-5", { inputTokens: 10_000, outputTokens: 2_000 }, pricing),
    ).toBeCloseTo(0.08);
    expect(estimateCost("unknown", { inputTokens: 1, outputTokens: 1 }, pricing)).toBeNull();
    expect(estimateCost("claude-opus-5-5", null, pricing)).toBeNull();
  });

  it("summarizes per provider and model", () => {
    const [sum] = summarize([ok, failed]);
    expect(sum).toMatchObject({
      key: "claude:claude-opus-5-5",
      runs: 2,
      failures: 1,
      avgDurationMs: 6500,
      avgCostUsd: null,
    });
  });

  it("renders console and markdown reports", () => {
    expect(renderConsole([ok])).toContain("Pseudos exacts (caractère par caractère)  100 %");
    const md = renderMarkdown([ok, failed], {
      date: "d",
      promptVersion: "v1",
      cases: ["c1", "c2"],
    });
    expect(md).toContain("| Places exactes | 100 % |");
    expect(md).toContain("échec : Clé API invalide");
    expect(md).toContain("Aucune.");
  });
});
