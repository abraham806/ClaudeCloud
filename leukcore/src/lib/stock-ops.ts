import "server-only";
import { and, eq } from "drizzle-orm";
import { articles, db, mouvements } from "@/db";
import { fmtQtyText } from "@/lib/format";

export class StockError extends Error {}

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

type MouvementInput = {
  orgId: string;
  articleId: string;
  type: "entree" | "sortie" | "ajustement";
  /** Variation signée : négative pour une sortie. */
  delta: number;
  userId: string | null;
  dossierId?: string | null;
  posteId?: string | null;
  demandeId?: string | null;
  motif?: "production" | "calage" | "gache" | "maintenance" | null;
  lot?: string | null;
  note?: string | null;
};

/**
 * Enregistre un mouvement et met à jour le stock, ligne verrouillée.
 * Refuse une sortie qui ferait passer le stock sous zéro.
 */
export async function applyMouvement(tx: Tx, m: MouvementInput) {
  const [a] = await tx
    .select({
      id: articles.id,
      name: articles.name,
      stock: articles.stock,
      unite: articles.unite,
      feuillesParRame: articles.feuillesParRame,
      coutUnitaire: articles.coutUnitaire,
    })
    .from(articles)
    .where(and(eq(articles.id, m.articleId), eq(articles.orgId, m.orgId)))
    .for("update");
  if (!a) throw new StockError("Article introuvable.");
  if (!Number.isFinite(m.delta) || m.delta === 0) throw new StockError("Quantité invalide.");
  const next = Math.round((a.stock + m.delta) * 1000) / 1000;
  if (next < 0) {
    throw new StockError(`Stock insuffisant : il reste ${fmtQtyText(a, a.stock)} de ${a.name}.`);
  }
  await tx.insert(mouvements).values({
    orgId: m.orgId,
    articleId: m.articleId,
    type: m.type,
    quantite: m.delta,
    dossierId: m.dossierId ?? null,
    posteId: m.posteId ?? null,
    demandeId: m.demandeId ?? null,
    userId: m.userId,
    motif: m.motif ?? null,
    lot: m.lot ?? null,
    note: m.note ?? null,
    coutUnitaire: a.coutUnitaire,
  });
  await tx
    .update(articles)
    .set({ stock: next, ...(m.type === "entree" && m.lot ? { lot: m.lot } : {}) })
    .where(eq(articles.id, a.id));
  return { article: a, stock: next };
}

/** Lit une quantité saisie (virgule acceptée) et la convertit en unité de stock. */
export function parseQuantite(raw: FormDataEntryValue | null, mode: FormDataEntryValue | null, feuillesParRame: number | null) {
  const n = Number(String(raw ?? "").replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return null;
  const factor = mode === "rame" && feuillesParRame ? feuillesParRame : 1;
  return Math.round(n * factor * 1000) / 1000;
}
