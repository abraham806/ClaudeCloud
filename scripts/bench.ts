/**
 * Banc d'essai de l'extraction : compare les fournisseurs d'IA sur les cas de bench/cases.
 *
 *   npm run bench                                   → fournisseur factice (aucune clé)
 *   npm run bench -- --providers mock,claude,gemini
 *   npm run bench -- --providers claude:<modèle> --case exemple-invente --prompt v1
 *
 * Les clés et modèles sont lus dans .env.local (voir .env.example).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { resolveTeams } from "@/core";
import { compareCase } from "@/server/bench/compare";
import { expectedAsExtraction, findCaseDirs, loadCase } from "@/server/bench/case";
import {
  estimateCost,
  renderConsole,
  renderMarkdown,
  type BenchResult,
  type Pricing,
} from "@/server/bench/report";
import {
  MockProvider,
  createProvider,
  loadPrompt,
  runExtraction,
  type ExtractionProvider,
} from "@/server/extraction";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const { values } = parseArgs({
  options: {
    providers: { type: "string", default: "mock" },
    case: { type: "string" },
    cases: { type: "string", default: path.join("bench", "cases") },
    prompt: { type: "string", default: process.env.EXTRACTION_PROMPT_VERSION ?? "v1" },
    out: { type: "string", default: path.join("bench", "reports") },
  },
});

async function main() {
  const prompt = loadPrompt(values.prompt);
  const pricing = JSON.parse(readFileSync(path.join("bench", "pricing.json"), "utf8")) as Pricing;
  const cases = findCaseDirs(values.cases)
    .map(loadCase)
    .filter((c) => !values.case || c.name === values.case);
  if (cases.length === 0) {
    console.error(
      `Aucun cas trouvé dans ${values.cases}${values.case ? ` pour « ${values.case} »` : ""}.`,
    );
    process.exit(1);
  }

  const specs = values.providers
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const results: BenchResult[] = [];

  for (const spec of specs) {
    const [name, ...modelParts] = spec.split(":");
    const explicitModel = modelParts.join(":") || undefined;
    let shared: ExtractionProvider | null = null;
    if (name === "claude" || name === "gemini") {
      try {
        shared = createProvider(name, { model: explicitModel, prompt });
      } catch (error) {
        console.log(`✗ ${spec} : ${(error as Error).message}`);
        continue;
      }
    } else if (name !== "mock") {
      console.log(`✗ Fournisseur inconnu : ${name} (attendu : mock, claude, gemini)`);
      continue;
    }
    for (const c of cases) {
      const provider: ExtractionProvider =
        shared ?? new MockProvider(() => c.mockResponse ?? expectedAsExtraction(c.expected));
      process.stdout.write(`→ ${c.name} · ${provider.name}:${provider.model} … `);
      const start = performance.now();
      try {
        const run = await runExtraction(provider, {
          images: c.images,
          roster: c.roster,
          context: c.context,
        });
        const resolved = run.validation.data ? resolveTeams(run.validation.data, c.roster) : null;
        const score = compareCase(c.expected, run.validation, resolved);
        results.push({
          caseName: c.name,
          provider: provider.name,
          model: provider.model,
          servedModel: run.output.model,
          error: null,
          score,
          durationMs: run.durationMs,
          usage: run.output.usage,
          costUsd:
            provider.name === "mock" ? 0 : estimateCost(provider.model, run.output.usage, pricing),
        });
        console.log(`ok (${(run.durationMs / 1000).toFixed(1)} s)`);
      } catch (error) {
        results.push({
          caseName: c.name,
          provider: provider.name,
          model: provider.model,
          servedModel: null,
          error: (error as Error).message,
          score: null,
          durationMs: performance.now() - start,
          usage: null,
          costUsd: null,
        });
        console.log(`échec : ${(error as Error).message}`);
      }
    }
  }

  if (results.length === 0) {
    console.error("Aucun fournisseur n'a pu être lancé.");
    process.exit(1);
  }
  console.log("\n" + renderConsole(results) + "\n");
  const date = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  mkdirSync(values.out, { recursive: true });
  const base = path.join(values.out, `bench-${date}`);
  writeFileSync(
    `${base}.md`,
    renderMarkdown(results, {
      date,
      promptVersion: prompt.version,
      cases: cases.map((c) => c.name),
    }),
  );
  writeFileSync(`${base}.json`, JSON.stringify(results, null, 2));
  console.log(`Rapport : ${base}.md`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
