"use server";

import { and, eq, inArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { articles, comptages, db, demandes, emplacements, fournisseurs } from "@/db";
import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth/session";
import { fmtQtyText } from "@/lib/format";
import { logAction } from "@/lib/journal";
import { applyMouvement, parseQuantite, StockError } from "@/lib/stock-ops";

const STOCK_ROLES = ["responsable", "magasinier"] as const;

async function loadDemande(orgId: string, id: string) {
  const [d] = await db
    .select({ id: demandes.id, statut: demandes.statut, quantite: demandes.quantite, name: articles.name, unite: articles.unite, feuillesParRame: articles.feuillesParRame })
    .from(demandes)
    .innerJoin(articles, eq(articles.id, demandes.articleId))
    .where(and(eq(demandes.id, id), eq(demandes.orgId, orgId)))
    .limit(1);
  return d;
}

export async function validerDemande(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...STOCK_ROLES]);
  const d = await loadDemande(user.orgId, String(form.get("id")));
  if (!d || d.statut !== "demandee") return { error: "Cette demande a déjà été traitée." };
  await db.update(demandes).set({ statut: "en_preparation", valideeAt: new Date(), traiteParId: user.userId }).where(eq(demandes.id, d.id));
  await logAction(user, "demande", `Demande validée : ${d.name}, ${fmtQtyText(d, d.quantite)}`);
  refresh();
  return { ok: "Validée" };
}

export async function refuserDemande(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...STOCK_ROLES]);
  const d = await loadDemande(user.orgId, String(form.get("id")));
  if (!d || d.statut === "remise" || d.statut === "refusee") return { error: "Cette demande est déjà close." };
  await db.update(demandes).set({ statut: "refusee", refuseeAt: new Date(), traiteParId: user.userId }).where(eq(demandes.id, d.id));
  await logAction(user, "demande", `Demande refusée : ${d.name}, ${fmtQtyText(d, d.quantite)}`);
  refresh();
  return { ok: "Refusée" };
}

export async function marquerPrete(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...STOCK_ROLES]);
  const d = await loadDemande(user.orgId, String(form.get("id")));
  if (!d || (d.statut !== "en_preparation" && d.statut !== "demandee")) return { error: "Cette demande n'est pas en préparation." };
  await db.update(demandes).set({ statut: "prete", preteAt: new Date(), traiteParId: user.userId }).where(eq(demandes.id, d.id));
  refresh();
  return { ok: "Prête" };
}

/** Remise au conducteur : la sortie de stock est enregistrée à ce moment-là. */
export async function remettreDemande(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...STOCK_ROLES]);
  const id = String(form.get("id"));
  try {
    await db.transaction(async (tx) => {
      const [d] = await tx
        .select()
        .from(demandes)
        .where(and(eq(demandes.id, id), eq(demandes.orgId, user.orgId)))
        .for("update");
      if (!d || d.statut === "remise" || d.statut === "refusee") throw new StockError("Cette demande est déjà close.");
      const { article } = await applyMouvement(tx, {
        orgId: user.orgId,
        articleId: d.articleId,
        type: "sortie",
        delta: -d.quantite,
        userId: user.userId,
        dossierId: d.dossierId,
        posteId: d.posteId,
        demandeId: d.id,
        motif: d.motif,
      });
      const now = new Date();
      await tx
        .update(demandes)
        .set({ statut: "remise", remiseAt: now, preteAt: d.preteAt ?? now, valideeAt: d.valideeAt ?? now, traiteParId: user.userId })
        .where(eq(demandes.id, d.id));
      await logAction(user, "stock", `Sortie remise à l'atelier : ${article.name}, ${fmtQtyText(article, d.quantite)}`, tx);
    });
  } catch (e) {
    if (e instanceof StockError) return { error: e.message };
    throw e;
  }
  refresh();
  return { ok: "Remise" };
}

const mouvementSchema = z.object({
  articleId: z.uuid({ error: "Choisissez un article." }),
  lot: z.string().trim().max(60).optional(),
  note: z.string().trim().max(200).optional(),
});

export type FormState = { error?: string; values?: Record<string, string> } | null;

const keep = (form: FormData) => Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));

async function articleFor(orgId: string, id: string) {
  const [a] = await db
    .select({ id: articles.id, feuillesParRame: articles.feuillesParRame, statut: articles.statut })
    .from(articles)
    .where(and(eq(articles.id, id), eq(articles.orgId, orgId)))
    .limit(1);
  return a;
}

export async function enregistrerReception(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser([...STOCK_ROLES]);
  const parsed = mouvementSchema.safeParse({ articleId: form.get("articleId"), lot: form.get("lot") || undefined, note: form.get("note") || undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: keep(form) };
  const a = await articleFor(user.orgId, parsed.data.articleId);
  if (!a) return { error: "Article introuvable.", values: keep(form) };
  const qte = parseQuantite(form.get("quantite"), form.get("mode"), a.feuillesParRame);
  if (!qte) return { error: "Indiquez une quantité supérieure à zéro.", values: keep(form) };
  const peremption = String(form.get("peremption") ?? "").trim();
  await db.transaction(async (tx) => {
    const { article } = await applyMouvement(tx, {
      orgId: user.orgId,
      articleId: a.id,
      type: "entree",
      delta: qte,
      userId: user.userId,
      lot: parsed.data.lot ?? null,
      note: parsed.data.note ?? "Réception",
    });
    if (/^\d{4}-\d{2}-\d{2}$/.test(peremption)) {
      await tx.update(articles).set({ peremption }).where(eq(articles.id, a.id));
    }
    await logAction(user, "stock", `Réception : ${article.name}, ${fmtQtyText(article, qte)}${parsed.data.lot ? `, lot ${parsed.data.lot}` : ""}`, tx);
  });
  redirect("/stock?ok=reception");
}

export async function enregistrerSortie(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser([...STOCK_ROLES]);
  const parsed = mouvementSchema.safeParse({ articleId: form.get("articleId"), note: form.get("note") || undefined });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: keep(form) };
  const a = await articleFor(user.orgId, parsed.data.articleId);
  if (!a) return { error: "Article introuvable.", values: keep(form) };
  const qte = parseQuantite(form.get("quantite"), form.get("mode"), a.feuillesParRame);
  if (!qte) return { error: "Indiquez une quantité supérieure à zéro.", values: keep(form) };
  const motif = z.enum(["production", "calage", "gache", "maintenance"]).catch("production").parse(form.get("motif"));
  const dossierId = z.uuid().nullable().catch(null).parse(form.get("dossierId") || null);
  const posteId = z.uuid().nullable().catch(null).parse(form.get("posteId") || null);
  try {
    await db.transaction(async (tx) => {
      const { article } = await applyMouvement(tx, {
        orgId: user.orgId,
        articleId: a.id,
        type: "sortie",
        delta: -qte,
        userId: user.userId,
        dossierId,
        posteId,
        motif,
        note: parsed.data.note ?? "Sortie manuelle",
      });
      await logAction(user, "stock", `Sortie manuelle : ${article.name}, ${fmtQtyText(article, qte)}`, tx);
    });
  } catch (e) {
    if (e instanceof StockError) return { error: e.message, values: keep(form) };
    throw e;
  }
  redirect("/stock?ok=sortie");
}

/** Comptage tournant : l'écart devient un ajustement de stock. */
export async function enregistrerComptage(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...STOCK_ROLES]);
  const id = String(form.get("id"));
  try {
    await db.transaction(async (tx) => {
      const [c] = await tx
        .select({ id: comptages.id, articleId: comptages.articleId, compteAt: comptages.compteAt, feuillesParRame: articles.feuillesParRame, stock: articles.stock, name: articles.name, unite: articles.unite })
        .from(comptages)
        .innerJoin(articles, eq(articles.id, comptages.articleId))
        .where(and(eq(comptages.id, id), eq(comptages.orgId, user.orgId)))
        .for("update", { of: comptages });
      if (!c) throw new StockError("Comptage introuvable.");
      if (c.compteAt) throw new StockError("Cet article est déjà compté aujourd'hui.");
      const raw = String(form.get("compte") ?? "").trim();
      const compte = raw === "0" ? 0 : parseQuantite(raw, form.get("mode"), c.feuillesParRame);
      if (compte === null) throw new StockError("Indiquez la quantité comptée (0 si l'emplacement est vide).");
      const ecart = Math.round((compte - c.stock) * 1000) / 1000;
      if (ecart !== 0) {
        await applyMouvement(tx, { orgId: user.orgId, articleId: c.articleId, type: "ajustement", delta: ecart, userId: user.userId, note: "Inventaire tournant" });
      }
      await tx.update(comptages).set({ attendu: c.stock, compte, ecart, compteParId: user.userId, compteAt: new Date() }).where(eq(comptages.id, c.id));
      await logAction(
        user,
        "stock",
        ecart === 0 ? `Comptage juste : ${c.name}` : `Comptage : ${c.name}, écart ${ecart > 0 ? "+" : "−"}${fmtQtyText(c, Math.abs(ecart))}, stock ajusté`,
        tx,
      );
    });
  } catch (e) {
    if (e instanceof StockError) return { error: e.message };
    throw e;
  }
  refresh();
  return { ok: "Compté" };
}

export async function accepterProposition(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...STOCK_ROLES]);
  const [a] = await db
    .update(articles)
    .set({ statut: "actif" })
    .where(and(eq(articles.id, String(form.get("id"))), eq(articles.orgId, user.orgId), eq(articles.statut, "propose")))
    .returning();
  if (a) await logAction(user, "stock", `Produit proposé accepté : ${a.name}`);
  refresh();
  return { ok: "Ajouté" };
}

export async function refuserProposition(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...STOCK_ROLES]);
  const [a] = await db
    .update(articles)
    .set({ statut: "archive" })
    .where(and(eq(articles.id, String(form.get("id"))), eq(articles.orgId, user.orgId), eq(articles.statut, "propose")))
    .returning();
  if (a) await logAction(user, "stock", `Produit proposé écarté : ${a.name}`);
  refresh();
  return { ok: "Écarté" };
}

const articleSchema = z.object({
  ref: z.string().trim().min(1, "La référence est obligatoire.").max(40).transform((s) => s.toUpperCase()),
  name: z.string().trim().min(2, "Le nom est obligatoire.").max(120),
  famille: z.enum(["papier", "encre", "vernis", "plaque", "consommable", "bobine", "autre"]),
  unite: z.enum(["feuille", "kg", "l", "piece", "m"]),
  feuillesParRame: z.coerce.number().int().positive().max(10000).optional(),
  format: z.string().trim().max(40).optional(),
  grammage: z.coerce.number().int().positive().max(2000).optional(),
  seuil: z.coerce.number().min(0, "Le seuil ne peut pas être négatif."),
  coutUnitaire: z.coerce.number().min(0, "Le coût ne peut pas être négatif."),
  validationAuto: z.boolean(),
  peremption: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  emplacementId: z.uuid().optional(),
  emplacementNouveau: z.string().trim().max(60).optional(),
  fournisseurId: z.uuid().optional(),
  fournisseurNouveau: z.string().trim().max(80).optional(),
  fournisseurDelai: z.coerce.number().int().min(0).max(365).optional(),
});

const opt = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v.trim() : "";
  return s === "" ? undefined : s;
};

/** Crée ou modifie un article. Le stock ne change que par des mouvements. */
export async function enregistrerArticle(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser([...STOCK_ROLES]);
  const id = opt(form.get("id"));
  const parsed = articleSchema.safeParse({
    ref: form.get("ref"),
    name: form.get("name"),
    famille: form.get("famille"),
    unite: form.get("unite"),
    feuillesParRame: opt(form.get("feuillesParRame")),
    format: opt(form.get("format")),
    grammage: opt(form.get("grammage")),
    seuil: opt(form.get("seuil"))?.replace(",", ".") ?? "0",
    coutUnitaire: opt(form.get("coutUnitaire"))?.replace(/\s/g, "").replace(",", ".") ?? "0",
    validationAuto: form.get("validationAuto") === "on",
    peremption: opt(form.get("peremption")),
    emplacementId: opt(form.get("emplacementId")),
    emplacementNouveau: opt(form.get("emplacementNouveau")),
    fournisseurId: opt(form.get("fournisseurId")),
    fournisseurNouveau: opt(form.get("fournisseurNouveau")),
    fournisseurDelai: opt(form.get("fournisseurDelai")),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: keep(form) };
  const v = parsed.data;

  const [dup] = await db
    .select({ id: articles.id })
    .from(articles)
    .where(and(eq(articles.orgId, user.orgId), eq(articles.ref, v.ref)))
    .limit(1);
  if (dup && dup.id !== id) return { error: `La référence ${v.ref} existe déjà.`, values: keep(form) };

  const saved = await db.transaction(async (tx) => {
    let emplacementId = v.emplacementId ?? null;
    if (v.emplacementNouveau) {
      const code = v.emplacementNouveau.toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) || "EMP";
      const [e] = await tx
        .insert(emplacements)
        .values({ orgId: user.orgId, code, label: v.emplacementNouveau })
        .onConflictDoUpdate({ target: [emplacements.orgId, emplacements.code], set: { label: v.emplacementNouveau } })
        .returning({ id: emplacements.id });
      emplacementId = e.id;
    }
    let fournisseurId = v.fournisseurId ?? null;
    if (v.fournisseurNouveau) {
      const [f] = await tx
        .insert(fournisseurs)
        .values({ orgId: user.orgId, name: v.fournisseurNouveau, delaiJours: v.fournisseurDelai ?? 7 })
        .returning({ id: fournisseurs.id });
      fournisseurId = f.id;
    }
    const values = {
      ref: v.ref,
      name: v.name,
      famille: v.famille,
      unite: v.unite,
      feuillesParRame: v.unite === "feuille" ? (v.feuillesParRame ?? 500) : null,
      format: v.format ?? null,
      grammage: v.grammage ?? null,
      seuil: v.seuil,
      coutUnitaire: v.coutUnitaire,
      validationAuto: v.validationAuto,
      peremption: v.peremption ?? null,
      emplacementId,
      fournisseurId,
    };
    if (id) {
      const [a] = await tx
        .update(articles)
        .set({ ...values, statut: "actif" })
        .where(and(eq(articles.id, id), eq(articles.orgId, user.orgId), inArray(articles.statut, ["actif", "propose"])))
        .returning({ id: articles.id });
      if (a) await logAction(user, "stock", `Article modifié : ${v.name}`, tx);
      return a;
    }
    const [a] = await tx.insert(articles).values({ ...values, orgId: user.orgId }).returning({ id: articles.id });
    await logAction(user, "stock", `Nouvel article : ${v.name} (${v.ref})`, tx);
    return a;
  });
  if (!saved) return { error: "Article introuvable.", values: keep(form) };
  redirect("/stock?ok=article");
}
