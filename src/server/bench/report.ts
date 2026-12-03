import type { TokenUsage } from "../extraction/types";
import { addScores, type CaseScore } from "./compare";

export interface Pricing {
  models: Record<string, { input: number; output: number }>;
}

export interface BenchResult {
  caseName: string;
  provider: string;
  /** Requested model. */
  model: string;
  /** Model reported by the API. */
  servedModel: string | null;
  error: string | null;
  score: CaseScore | null;
  durationMs: number;
  usage: TokenUsage | null;
  costUsd: number | null;
}

export function estimateCost(
  model: string,
  usage: TokenUsage | null,
  pricing: Pricing,
): number | null {
  if (!usage) return null;
  const price = pricing.models[model];
  if (!price) return null;
  return (usage.inputTokens * price.input + usage.outputTokens * price.output) / 1_000_000;
}

const pct = (n: number, d: number) => (d === 0 ? "—" : `${Math.round((100 * n) / d)} %`);
const secs = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const usd = (v: number | null) => (v === null ? "n/d" : `${v.toFixed(4)} $`);
const cell = (s: string) => s.replaceAll("|", "\\|").replaceAll("\n", " ");

export interface ProviderSummary {
  key: string;
  provider: string;
  model: string;
  runs: number;
  failures: number;
  score: CaseScore | null;
  avgDurationMs: number;
  avgCostUsd: number | null;
}

export function summarize(results: BenchResult[]): ProviderSummary[] {
  const byKey = new Map<string, BenchResult[]>();
  for (const r of results) {
    const key = `${r.provider}:${r.model}`;
    byKey.set(key, [...(byKey.get(key) ?? []), r]);
  }
  return [...byKey.entries()].map(([key, rs]) => {
    const scored = rs.flatMap((r) => (r.score ? [r.score] : []));
    const costs = rs.map((r) => r.costUsd);
    return {
      key,
      provider: rs[0].provider,
      model: rs[0].model,
      runs: rs.length,
      failures: rs.filter((r) => r.error !== null).length,
      score: scored.length ? scored.reduce(addScores) : null,
      avgDurationMs: rs.reduce((n, r) => n + r.durationMs, 0) / rs.length,
      avgCostUsd: costs.every((c) => c !== null)
        ? (costs as number[]).reduce((a, b) => a + b, 0) / costs.length
        : null,
    };
  });
}

/** Rows: [label, value per provider]. */
function summaryRows(sums: ProviderSummary[]): [string, string[]][] {
  const s = (f: (x: CaseScore) => string) => sums.map((p) => (p.score ? f(p.score) : "—"));
  return [
    ["Parties lues sans échec", sums.map((p) => `${p.runs - p.failures}/${p.runs}`)],
    ["Places exactes", s((x) => pct(x.placementsCorrect, x.teamsExpected))],
    ["Kills exacts", s((x) => pct(x.killsCorrect, x.playersExpected))],
    ["Équipes reconnues (app)", s((x) => pct(x.teamsRecognized, x.teamsExpected))],
    ["Équipes proposées par l'IA justes", s((x) => pct(x.aiTeamIdsCorrect, x.teamsExpected))],
    ["Joueurs trouvés", s((x) => pct(x.playersFound, x.playersExpected))],
    ["Pseudos exacts (caractère par caractère)", s((x) => pct(x.namesExact, x.playersExpected))],
    ["Similarité moyenne des pseudos", s((x) => pct(x.nameSimilaritySum, x.playersExpected))],
    ["Joueurs bien rattachés (app)", s((x) => pct(x.playerLinksCorrect, x.playersExpected))],
    ["Lignes en trop", s((x) => String(x.extraPlayers))],
    ["Erreurs bloquantes (total)", s((x) => String(x.blockingErrors))],
    ["Temps moyen par partie", sums.map((p) => secs(p.avgDurationMs))],
    ["Coût estimé par partie", sums.map((p) => usd(p.avgCostUsd))],
  ];
}

export function renderConsole(results: BenchResult[]): string {
  const sums = summarize(results);
  const rows = summaryRows(sums);
  const header = ["", ...sums.map((p) => p.key)];
  const table = [header, ...rows.map(([label, vals]) => [label, ...vals])];
  const widths = header.map((_, i) => Math.max(...table.map((r) => [...r[i]].length)));
  return table.map((r) => r.map((c, i) => c.padEnd(widths[i])).join("  ")).join("\n");
}

export function renderMarkdown(
  results: BenchResult[],
  meta: { date: string; promptVersion: string; cases: string[] },
): string {
  const sums = summarize(results);
  const lines: string[] = [];
  lines.push(`# Banc d'essai de l'extraction — ${meta.date}`, "");
  lines.push(
    `Prompt : \`extraction-${meta.promptVersion}\` · Cas : ${meta.cases.map((c) => `\`${c}\``).join(", ")}`,
    "",
  );
  lines.push("## Résumé", "");
  lines.push(`| | ${sums.map((p) => `\`${p.key}\``).join(" | ")} |`);
  lines.push(`| --- | ${sums.map(() => "---").join(" | ")} |`);
  for (const [label, vals] of summaryRows(sums)) lines.push(`| ${label} | ${vals.join(" | ")} |`);
  lines.push("");

  lines.push("## Détail par cas", "");
  lines.push(
    "| Cas | Fournisseur | Modèle servi | Places | Kills | Pseudos exacts | Équipes (app) | Erreurs | Temps | Coût |",
  );
  lines.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const r of results) {
    const x = r.score;
    lines.push(
      `| ${r.caseName} | ${r.provider} | ${r.servedModel ?? "—"} | ${x ? pct(x.placementsCorrect, x.teamsExpected) : "—"} | ${
        x ? pct(x.killsCorrect, x.playersExpected) : "—"
      } | ${x ? pct(x.namesExact, x.playersExpected) : "—"} | ${x ? pct(x.teamsRecognized, x.teamsExpected) : "—"} | ${
        r.error ? `échec : ${cell(r.error)}` : String(x?.blockingErrors ?? 0)
      } | ${secs(r.durationMs)} | ${usd(r.costUsd)} |`,
    );
  }
  lines.push("");

  lines.push("## Lectures à corriger (pour ajuster le prompt)", "");
  let any = false;
  for (const r of results) {
    const wrong = r.score?.players.filter((p) => !p.nameExact || !p.killsCorrect) ?? [];
    if (wrong.length === 0) continue;
    any = true;
    lines.push(`### ${r.caseName} — ${r.provider}:${r.model}`, "");
    lines.push("| Équipe | Pseudo attendu | Pseudo lu | Kills attendus | Kills lus |");
    lines.push("| --- | --- | --- | --- | --- |");
    for (const p of wrong) {
      lines.push(
        `| ${p.team} | \`${cell(p.expectedName)}\` | ${p.readName === null ? "*non trouvé*" : `\`${cell(p.readName)}\``} | ${p.expectedKills} | ${
          p.readKills ?? "—"
        }${p.killsCorrect ? "" : " ✗"} |`,
      );
    }
    lines.push("");
  }
  if (!any) lines.push("Aucune.", "");
  return lines.join("\n");
}
