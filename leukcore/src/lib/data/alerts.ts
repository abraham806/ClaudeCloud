import "server-only";
import { and, eq, gt, isNotNull, lt, ne, sql } from "drizzle-orm";
import { articles, comptages, db, demandes, mouvements } from "@/db";
import { fmtDate, fmtNum, fmtQtyText } from "@/lib/format";

export type Alerte = { type: "ecart" | "conso" | "retard" | "peremption"; titre: string; detail: string; chip: string; tone: "neutral" | "warn" | "crit" };

const DAY = 86400000;

export async function listAlertes(orgId: string, timeZone: string, now = new Date()): Promise<Alerte[]> {
  const out: Alerte[] = [];

  const ecarts = await db
    .select({ name: articles.name, unite: articles.unite, feuillesParRame: articles.feuillesParRame, ecart: comptages.ecart, jour: comptages.jour })
    .from(comptages)
    .innerJoin(articles, eq(articles.id, comptages.articleId))
    .where(and(eq(comptages.orgId, orgId), isNotNull(comptages.ecart), ne(comptages.ecart, 0), gt(comptages.compteAt, new Date(now.getTime() - 7 * DAY))));
  for (const e of ecarts) {
    const qty = fmtQtyText(e, Math.abs(e.ecart ?? 0));
    out.push({
      type: "ecart",
      chip: "Écart d'inventaire",
      tone: "neutral",
      titre: e.name,
      detail: `${qty} de ${(e.ecart ?? 0) < 0 ? "moins" : "plus"} au comptage du ${fmtDate(new Date(e.jour), timeZone)}.`,
    });
  }

  const conso = await db
    .select({
      name: articles.name,
      recent: sql<number>`coalesce(-sum(${mouvements.quantite}) filter (where ${mouvements.createdAt} > ${new Date(now.getTime() - 7 * DAY).toISOString()}), 0)`.mapWith(Number),
      avant: sql<number>`coalesce(-sum(${mouvements.quantite}) filter (where ${mouvements.createdAt} <= ${new Date(now.getTime() - 7 * DAY).toISOString()}), 0)`.mapWith(Number),
    })
    .from(mouvements)
    .innerJoin(articles, eq(articles.id, mouvements.articleId))
    .where(and(eq(mouvements.orgId, orgId), eq(mouvements.type, "sortie"), gt(mouvements.createdAt, new Date(now.getTime() - 28 * DAY))))
    .groupBy(articles.id);
  const inhabituelles = conso
    .map((c) => ({ ...c, moyenne: c.avant / 3 }))
    .filter((c) => c.moyenne > 0 && c.recent > c.moyenne * 1.3)
    .sort((a, b) => b.recent / b.moyenne - a.recent / a.moyenne)
    .slice(0, 2);
  for (const c of inhabituelles) {
    const ratio = c.recent / c.moyenne;
    out.push({
      type: "conso",
      chip: "Consommation inhabituelle",
      tone: "warn",
      titre: c.name,
      detail:
        ratio >= 2
          ? `${fmtNum(ratio, 1)} fois plus cette semaine qu'une semaine habituelle.`
          : `${fmtNum((ratio - 1) * 100)} % de plus cette semaine qu'une semaine habituelle.`,
    });
  }

  const [retard] = await db
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(demandes)
    .where(and(eq(demandes.orgId, orgId), eq(demandes.statut, "demandee"), lt(demandes.demandeeAt, new Date(now.getTime() - 30 * 60000))));
  if (retard?.n) {
    out.push({
      type: "retard",
      chip: "Demande en attente",
      tone: "warn",
      titre: `${retard.n} demande${retard.n > 1 ? "s" : ""} de l'atelier`,
      detail: "En attente de validation depuis plus de 30 minutes.",
    });
  }

  const perime = await db
    .select({ name: articles.name, peremption: articles.peremption })
    .from(articles)
    .where(and(eq(articles.orgId, orgId), eq(articles.statut, "actif"), isNotNull(articles.peremption), lt(articles.peremption, new Date(now.getTime() + 45 * DAY).toISOString().slice(0, 10))));
  for (const p of perime) {
    out.push({ type: "peremption", chip: "Péremption proche", tone: "crit", titre: p.name, detail: `Périme le ${fmtDate(new Date(p.peremption!), timeZone)}.` });
  }
  return out;
}
