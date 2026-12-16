import "server-only";
import { and, desc, eq, gt, or, sql } from "drizzle-orm";
import { articles, db, dossiers, mouvements, postes } from "@/db";

export type DossierStat = Awaited<ReturnType<typeof dossierStats>>[number];

/** Papier prévu contre papier sorti, et coût matière, pour chaque dossier. */
export async function dossierStats(orgId: string, opts: { sinceDays?: number; statut?: "en_cours" | "termine" } = {}) {
  const since = new Date(Date.now() - (opts.sinceDays ?? 30) * 86400000);
  const rows = await db
    .select({
      id: dossiers.id,
      numero: dossiers.numero,
      titre: dossiers.titre,
      quantite: dossiers.quantite,
      statut: dossiers.statut,
      feuillesPrevues: dossiers.feuillesPrevues,
      posteId: dossiers.posteId,
      poste: postes.name,
      papierId: dossiers.papierId,
      createdAt: dossiers.createdAt,
      termineAt: dossiers.termineAt,
      papierConsomme: sql<number>`coalesce(-sum(${mouvements.quantite}) filter (where ${articles.famille} = 'papier'), 0)`.mapWith(Number),
      cout: sql<number>`coalesce(-sum(${mouvements.quantite} * ${mouvements.coutUnitaire}), 0)`.mapWith(Number),
    })
    .from(dossiers)
    .leftJoin(postes, eq(postes.id, dossiers.posteId))
    .leftJoin(mouvements, and(eq(mouvements.dossierId, dossiers.id), eq(mouvements.type, "sortie")))
    .leftJoin(articles, eq(articles.id, mouvements.articleId))
    .where(
      and(
        eq(dossiers.orgId, orgId),
        opts.statut === "en_cours"
          ? eq(dossiers.statut, "en_cours")
          : opts.statut === "termine"
            ? and(eq(dossiers.statut, "termine"), gt(dossiers.termineAt, since))
            : or(eq(dossiers.statut, "en_cours"), gt(dossiers.termineAt, since)),
      ),
    )
    .groupBy(dossiers.id, postes.name)
    .orderBy(desc(dossiers.createdAt));

  return rows.map((d) => {
    const depassement = Math.max(0, d.papierConsomme - d.feuillesPrevues);
    const gache = d.feuillesPrevues > 0 ? (depassement / d.feuillesPrevues) * 100 : 0;
    return { ...d, depassement, gache };
  });
}

/** Gâche = feuilles sorties au-delà du papier prévu, rapportées au prévu. */
export function gacheParMachine(stats: DossierStat[]) {
  const map = new Map<string, { poste: string; prevu: number; depassement: number }>();
  for (const d of stats) {
    if (!d.feuillesPrevues || !d.papierConsomme) continue;
    const key = d.posteId ?? "aucun";
    const cur = map.get(key) ?? { poste: d.poste ?? "Sans poste", prevu: 0, depassement: 0 };
    cur.prevu += d.feuillesPrevues;
    cur.depassement += d.depassement;
    map.set(key, cur);
  }
  return [...map.values()]
    .map((m) => ({ ...m, gache: m.prevu ? (m.depassement / m.prevu) * 100 : 0 }))
    .sort((a, b) => b.gache - a.gache);
}

export function gacheGlobale(stats: DossierStat[]) {
  let prevu = 0;
  let depassement = 0;
  for (const d of stats) {
    if (!d.feuillesPrevues || !d.papierConsomme) continue;
    prevu += d.feuillesPrevues;
    depassement += d.depassement;
  }
  return { prevu, depassement, gache: prevu ? (depassement / prevu) * 100 : 0 };
}
