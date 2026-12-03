/**
 * Recalcule le classement d'un tournoi avec src/core et le compare au classement officiel.
 *
 *   npm run check:tournament -- bench/cases/private/tournoi-1
 */
import { checkStandings, loadTournament } from "@/server/bench/tournament";

const dir = process.argv[2];
if (!dir) {
  console.error("Usage : npm run check:tournament -- <dossier du tournoi>");
  process.exit(1);
}

const t = loadTournament(dir);
const rows = checkStandings(t.standings, t.file.officialStandings);
console.log(`${t.file.name} — ${t.matches.length} parties\n`);
console.log("Rang  Équipe                      Parties  Pts place  Kills  Total     Officiel");
for (const r of rows) {
  const c = r.computed;
  const o = r.official;
  const line = c
    ? `${String(c.rank).padStart(4)}  ${r.teamName.padEnd(26)}  ${String(c.matches).padStart(7)}  ${String(c.placementPoints).padStart(9)}  ${String(
        c.kills,
      ).padStart(5)}  ${String(c.total).padStart(5)}`
    : `   —  ${r.teamName.padEnd(26)}  (absent du calcul)`;
  const off = o
    ? `${o.rank} · ${o.placement_points} · ${o.kills} · ${o.total}`
    : "(absent de l'officiel)";
  console.log(`${line}     ${r.ok ? "✓" : "✗"} ${off}`);
}
const mvps = t.standings.mvps.map((p) => `${p.name} (${p.kills} kills)`).join(", ");
console.log(`\nMVP (kills connus joueur par joueur) : ${mvps || "—"}`);
const bad = rows.filter((r) => !r.ok).length;
console.log(
  bad === 0 ? "\nClassement identique à l'officiel ✓" : `\n${bad} ligne(s) différente(s) ✗`,
);
process.exit(bad === 0 ? 0 : 1);
