import "server-only";
import { and, asc, eq, gt, inArray, sql } from "drizzle-orm";
import {
  articles,
  commandeLignes,
  commandes,
  db,
  emplacements,
  fournisseurs,
  mouvements,
  type Famille,
} from "@/db";

const DAY = 86400000;

export type StockRow = Awaited<ReturnType<typeof listArticles>>[number];

export async function listArticles(orgId: string, opts: { famille?: Famille[]; statut?: string } = {}) {
  return db
    .select({
      id: articles.id,
      ref: articles.ref,
      name: articles.name,
      famille: articles.famille,
      unite: articles.unite,
      feuillesParRame: articles.feuillesParRame,
      format: articles.format,
      grammage: articles.grammage,
      seuil: articles.seuil,
      stock: articles.stock,
      coutUnitaire: articles.coutUnitaire,
      validationAuto: articles.validationAuto,
      lot: articles.lot,
      peremption: articles.peremption,
      photoUrl: articles.photoUrl,
      statut: articles.statut,
      emplacementId: articles.emplacementId,
      emplacement: emplacements.label,
      emplacementCode: emplacements.code,
      fournisseurId: articles.fournisseurId,
      fournisseur: fournisseurs.name,
      delaiJours: fournisseurs.delaiJours,
    })
    .from(articles)
    .leftJoin(emplacements, eq(emplacements.id, articles.emplacementId))
    .leftJoin(fournisseurs, eq(fournisseurs.id, articles.fournisseurId))
    .where(
      and(
        eq(articles.orgId, orgId),
        eq(articles.statut, opts.statut ?? "actif"),
        opts.famille?.length ? inArray(articles.famille, opts.famille) : undefined,
      ),
    )
    .orderBy(asc(articles.famille), asc(articles.name));
}

export async function stockValue(orgId: string) {
  const rows = await db
    .select({
      famille: articles.famille,
      valeur: sql<number>`coalesce(sum(${articles.stock} * ${articles.coutUnitaire}), 0)`.mapWith(Number),
    })
    .from(articles)
    .where(and(eq(articles.orgId, orgId), eq(articles.statut, "actif")))
    .groupBy(articles.famille);
  const total = rows.reduce((t, r) => t + r.valeur, 0);
  const papier = rows.filter((r) => r.famille === "papier" || r.famille === "bobine").reduce((t, r) => t + r.valeur, 0);
  const groupes = [
    { label: "Papier", familles: ["papier", "bobine"] },
    { label: "Encres et vernis", familles: ["encre", "vernis"] },
    { label: "Plaques", familles: ["plaque"] },
    { label: "Consommables", familles: ["consommable", "autre"] },
  ].map((g) => ({ label: g.label, valeur: rows.filter((r) => g.familles.includes(r.famille)).reduce((t, r) => t + r.valeur, 0) }));
  return { total, papier, groupes };
}

export type Reorder = {
  articleId: string;
  ref: string;
  name: string;
  unite: StockRow["unite"];
  feuillesParRame: number | null;
  stock: number;
  seuil: number;
  joursRestants: number | null;
  delai: number;
  commanderAvant: Date;
  urgence: "crit" | "warn" | "normal";
  commandeEnCours: string | null;
  fournisseurId: string | null;
  fournisseur: string | null;
  famille: StockRow["famille"];
  quantiteConseillee: number;
};

/**
 * Articles à commander : la date limite tient compte de la consommation
 * des 30 derniers jours et du délai de livraison du fournisseur.
 */
export async function reorderList(orgId: string, now = new Date(), horizonDays = 21): Promise<Reorder[]> {
  const since = new Date(now.getTime() - 30 * DAY);
  const rows = await listArticles(orgId);
  const conso = await db
    .select({
      articleId: mouvements.articleId,
      qte: sql<number>`coalesce(-sum(${mouvements.quantite}), 0)`.mapWith(Number),
    })
    .from(mouvements)
    .where(and(eq(mouvements.orgId, orgId), eq(mouvements.type, "sortie"), gt(mouvements.createdAt, since)))
    .groupBy(mouvements.articleId);
  const consoMap = new Map(conso.map((c) => [c.articleId, c.qte]));

  const open = await db
    .select({ articleId: commandeLignes.articleId, numero: commandes.numero })
    .from(commandeLignes)
    .innerJoin(commandes, eq(commandes.id, commandeLignes.commandeId))
    .where(and(eq(commandes.orgId, orgId), inArray(commandes.statut, ["preparee", "envoyee"])));
  const openMap = new Map(open.map((o) => [o.articleId, o.numero]));

  const out: Reorder[] = [];
  for (const a of rows) {
    const perDay = (consoMap.get(a.id) ?? 0) / 30;
    const delai = a.delaiJours ?? 7;
    const joursRestants = perDay > 0 ? a.stock / perDay : null;
    const sousSeuil = a.stock <= a.seuil;
    let avant: Date | null = null;
    if (joursRestants !== null) avant = new Date(now.getTime() + Math.floor(joursRestants - delai) * DAY);
    if (sousSeuil && (!avant || avant > now)) avant = now;
    if (!avant || avant.getTime() > now.getTime() + horizonDays * DAY) continue;
    const daysTo = (avant.getTime() - now.getTime()) / DAY;
    const cible = Math.max(a.seuil * 2, perDay * (delai + 30));
    let quantite = Math.max(cible - a.stock, a.seuil);
    if (a.unite === "feuille" && a.feuillesParRame) quantite = Math.ceil(quantite / a.feuillesParRame) * a.feuillesParRame;
    else quantite = Math.ceil(quantite);
    out.push({
      articleId: a.id,
      ref: a.ref,
      name: a.name,
      unite: a.unite,
      feuillesParRame: a.feuillesParRame,
      stock: a.stock,
      seuil: a.seuil,
      joursRestants: joursRestants === null ? null : Math.floor(joursRestants),
      delai,
      commanderAvant: avant,
      urgence: daysTo <= 3 ? "crit" : daysTo <= 7 ? "warn" : "normal",
      commandeEnCours: openMap.get(a.id) ?? null,
      fournisseurId: a.fournisseurId,
      fournisseur: a.fournisseur,
      famille: a.famille,
      quantiteConseillee: quantite,
    });
  }
  return out.sort((x, y) => x.commanderAvant.getTime() - y.commanderAvant.getTime());
}
