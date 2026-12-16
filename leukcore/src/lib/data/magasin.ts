import "server-only";
import { aliasedTable, and, asc, desc, eq, gte, inArray, isNotNull, ne, or, sql } from "drizzle-orm";
import {
  articles,
  commandeLignes,
  commandes,
  comptages,
  db,
  demandes,
  dossiers,
  fournisseurs,
  postes,
  users,
} from "@/db";

const DAY = 86400000;

/** Demandes ouvertes, plus celles closes depuis le début de la journée. */
export async function listDemandes(orgId: string, since: Date) {
  return db
    .select({
      id: demandes.id,
      statut: demandes.statut,
      quantite: demandes.quantite,
      motif: demandes.motif,
      validationAuto: demandes.validationAuto,
      demandeeAt: demandes.demandeeAt,
      remiseAt: demandes.remiseAt,
      article: articles.name,
      articleStock: articles.stock,
      unite: articles.unite,
      feuillesParRame: articles.feuillesParRame,
      dossier: dossiers.numero,
      poste: postes.name,
      demandeur: users.name,
    })
    .from(demandes)
    .innerJoin(articles, eq(articles.id, demandes.articleId))
    .leftJoin(dossiers, eq(dossiers.id, demandes.dossierId))
    .leftJoin(postes, eq(postes.id, demandes.posteId))
    .leftJoin(users, eq(users.id, demandes.demandeurId))
    .where(
      and(
        eq(demandes.orgId, orgId),
        or(
          inArray(demandes.statut, ["demandee", "en_preparation", "prete"]),
          gte(demandes.remiseAt, since),
          gte(demandes.refuseeAt, since),
        ),
      ),
    )
    .orderBy(
      sql`case ${demandes.statut} when 'demandee' then 0 when 'prete' then 1 when 'en_preparation' then 2 else 3 end`,
      asc(demandes.demandeeAt),
    );
}

export type DemandeRow = Awaited<ReturnType<typeof listDemandes>>[number];

/**
 * Prépare la liste du jour : 5 articles actifs, d'abord ceux jamais comptés
 * puis ceux comptés depuis le plus longtemps, les plus chers en premier.
 */
export async function ensureComptagesDuJour(orgId: string, jour: string, n = 5) {
  const [existing] = await db
    .select({ c: sql<number>`count(*)`.mapWith(Number) })
    .from(comptages)
    .where(and(eq(comptages.orgId, orgId), eq(comptages.jour, jour)));
  if ((existing?.c ?? 0) > 0) return;
  const lastCount = db
    .select({ articleId: comptages.articleId, last: sql<string>`max(${comptages.jour})`.as("last") })
    .from(comptages)
    .where(eq(comptages.orgId, orgId))
    .groupBy(comptages.articleId)
    .as("lc");
  const picks = await db
    .select({ id: articles.id })
    .from(articles)
    .leftJoin(lastCount, eq(lastCount.articleId, articles.id))
    .where(and(eq(articles.orgId, orgId), eq(articles.statut, "actif")))
    .orderBy(sql`${lastCount.last} asc nulls first`, desc(sql`${articles.stock} * ${articles.coutUnitaire}`))
    .limit(n);
  if (!picks.length) return;
  await db
    .insert(comptages)
    .values(picks.map((p) => ({ orgId, articleId: p.id, jour })))
    .onConflictDoNothing();
}

export async function listComptages(orgId: string, jour: string) {
  return db
    .select({
      id: comptages.id,
      articleId: comptages.articleId,
      compte: comptages.compte,
      ecart: comptages.ecart,
      compteAt: comptages.compteAt,
      name: articles.name,
      stock: articles.stock,
      unite: articles.unite,
      feuillesParRame: articles.feuillesParRame,
      emplacementId: articles.emplacementId,
    })
    .from(comptages)
    .innerJoin(articles, eq(articles.id, comptages.articleId))
    .where(and(eq(comptages.orgId, orgId), eq(comptages.jour, jour)))
    .orderBy(sql`${comptages.compteAt} asc nulls last`, asc(articles.name));
}

/** Articles dont un comptage récent a trouvé un écart. */
export async function articlesAvecEcart(orgId: string, now: Date, days = 7) {
  const since = new Date(now.getTime() - days * DAY).toISOString().slice(0, 10);
  const rows = await db
    .select({ articleId: comptages.articleId })
    .from(comptages)
    .where(and(eq(comptages.orgId, orgId), gte(comptages.jour, since), isNotNull(comptages.ecart), ne(comptages.ecart, 0)));
  return new Set(rows.map((r) => r.articleId));
}

export async function receptionsAttendues(orgId: string) {
  const rows = await db
    .select({
      id: commandes.id,
      numero: commandes.numero,
      attenduLe: commandes.attenduLe,
      fournisseur: fournisseurs.name,
      article: articles.name,
      famille: articles.famille,
      quantite: commandeLignes.quantite,
      unite: articles.unite,
      feuillesParRame: articles.feuillesParRame,
    })
    .from(commandes)
    .leftJoin(fournisseurs, eq(fournisseurs.id, commandes.fournisseurId))
    .innerJoin(commandeLignes, eq(commandeLignes.commandeId, commandes.id))
    .innerJoin(articles, eq(articles.id, commandeLignes.articleId))
    .where(and(eq(commandes.orgId, orgId), eq(commandes.statut, "envoyee")))
    .orderBy(asc(commandes.attenduLe), asc(commandes.numero));
  const byCmd = new Map<string, { id: string; numero: string; attenduLe: string | null; fournisseur: string | null; lignes: typeof rows }>();
  for (const r of rows) {
    const c = byCmd.get(r.id) ?? { id: r.id, numero: r.numero, attenduLe: r.attenduLe, fournisseur: r.fournisseur, lignes: [] };
    c.lignes.push(r);
    byCmd.set(r.id, c);
  }
  return [...byCmd.values()];
}

export async function listPropositions(orgId: string) {
  const proposant = aliasedTable(users, "proposant");
  return db
    .select({ id: articles.id, name: articles.name, ref: articles.ref, famille: articles.famille, createdAt: articles.createdAt, par: proposant.name })
    .from(articles)
    .leftJoin(proposant, eq(proposant.id, articles.proposePar))
    .where(and(eq(articles.orgId, orgId), eq(articles.statut, "propose")))
    .orderBy(desc(articles.createdAt));
}

export async function listDossiersOuverts(orgId: string) {
  return db
    .select({ id: dossiers.id, numero: dossiers.numero, titre: dossiers.titre, posteId: dossiers.posteId })
    .from(dossiers)
    .where(and(eq(dossiers.orgId, orgId), eq(dossiers.statut, "en_cours")))
    .orderBy(desc(dossiers.numero));
}

export async function listPostes(orgId: string) {
  return db
    .select({ id: postes.id, name: postes.name })
    .from(postes)
    .where(and(eq(postes.orgId, orgId), eq(postes.active, true)))
    .orderBy(asc(postes.name));
}

