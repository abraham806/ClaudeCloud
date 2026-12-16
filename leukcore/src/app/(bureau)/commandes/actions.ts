"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { articles, commandeLignes, commandes, db, fournisseurs } from "@/db";
import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth/session";
import { reorderList } from "@/lib/data/stock";
import { fmtQtyText } from "@/lib/format";
import { logAction } from "@/lib/journal";
import { nextCommandeNumero } from "@/lib/numbering";
import { applyMouvement, parseQuantite } from "@/lib/stock-ops";

const DAY = 86400000;
const ROLES = ["responsable", "magasinier"] as const;

/** Prépare un bon de commande pour un article, avec la quantité conseillée. */
export async function prepareCommande(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...ROLES]);
  const articleId = String(form.get("articleId") ?? "");
  const [article] = await db
    .select({ id: articles.id, fournisseurId: articles.fournisseurId, name: articles.name, unite: articles.unite, feuillesParRame: articles.feuillesParRame, seuil: articles.seuil })
    .from(articles)
    .where(and(eq(articles.id, articleId), eq(articles.orgId, user.orgId)))
    .limit(1);
  if (!article) return { error: "Article introuvable." };
  const item = (await reorderList(user.orgId, new Date(), 3650)).find((r) => r.articleId === articleId);
  if (item?.commandeEnCours) return { error: `Le bon ${item.commandeEnCours} est déjà en cours pour cet article.` };
  const quantite = item?.quantiteConseillee || Math.max(article.seuil, 1);

  await db.transaction(async (tx) => {
    const numero = await nextCommandeNumero(user.orgId, tx);
    const [cmd] = await tx
      .insert(commandes)
      .values({ orgId: user.orgId, numero, fournisseurId: article.fournisseurId, creeParId: user.userId })
      .returning();
    await tx.insert(commandeLignes).values({ commandeId: cmd.id, articleId, quantite });
    await logAction(user, "commande", `Bon ${numero} préparé : ${article.name}, ${fmtQtyText(article, quantite)}`, tx);
  });
  refresh();
  return { ok: "Bon préparé" };
}

/** Prépare d'un coup les bons pour tout ce qui est à commander : un bon par fournisseur. */
export async function prepareToutesCommandes(_: ActionResult, _form: FormData): Promise<ActionResult> {
  const user = await requireUser([...ROLES]);
  const items = (await reorderList(user.orgId, new Date())).filter((r) => !r.commandeEnCours);
  if (!items.length) return { error: "Rien à commander pour le moment." };
  const parFournisseur = new Map<string, typeof items>();
  for (const it of items) {
    const key = it.fournisseurId ?? "";
    parFournisseur.set(key, [...(parFournisseur.get(key) ?? []), it]);
  }
  await db.transaction(async (tx) => {
    for (const [fournisseurId, lignes] of parFournisseur) {
      const numero = await nextCommandeNumero(user.orgId, tx);
      const [cmd] = await tx
        .insert(commandes)
        .values({ orgId: user.orgId, numero, fournisseurId: fournisseurId || null, creeParId: user.userId })
        .returning();
      await tx.insert(commandeLignes).values(lignes.map((l) => ({ commandeId: cmd.id, articleId: l.articleId, quantite: l.quantiteConseillee })));
      await logAction(user, "commande", `Bon ${numero} préparé : ${lignes.map((l) => `${l.name}, ${fmtQtyText(l, l.quantiteConseillee)}`).join(" ; ")}`, tx);
    }
  });
  refresh();
  const n = parFournisseur.size;
  return { ok: n > 1 ? `${n} bons préparés` : "Bon préparé" };
}

export async function modifierLigne(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...ROLES]);
  const [l] = await db
    .select({ id: commandeLignes.id, statut: commandes.statut, feuillesParRame: articles.feuillesParRame, unite: articles.unite })
    .from(commandeLignes)
    .innerJoin(commandes, eq(commandes.id, commandeLignes.commandeId))
    .innerJoin(articles, eq(articles.id, commandeLignes.articleId))
    .where(and(eq(commandeLignes.id, String(form.get("id"))), eq(commandes.orgId, user.orgId)))
    .limit(1);
  if (!l || l.statut !== "preparee") return { error: "Seul un bon préparé peut être modifié." };
  const q = parseQuantite(form.get("quantite"), form.get("mode"), l.unite === "feuille" ? l.feuillesParRame : null);
  if (!q) return { error: "Quantité invalide." };
  await db.update(commandeLignes).set({ quantite: q }).where(eq(commandeLignes.id, l.id));
  refresh();
  return { ok: "Modifiée" };
}

export async function marquerEnvoyee(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...ROLES]);
  const id = String(form.get("id") ?? "");
  const [cmd] = await db
    .select({ id: commandes.id, numero: commandes.numero, delai: fournisseurs.delaiJours })
    .from(commandes)
    .leftJoin(fournisseurs, eq(fournisseurs.id, commandes.fournisseurId))
    .where(and(eq(commandes.id, id), eq(commandes.orgId, user.orgId), eq(commandes.statut, "preparee")))
    .limit(1);
  if (!cmd) return { error: "Ce bon n'est plus à envoyer." };
  const attendu = new Date(Date.now() + (cmd.delai ?? 7) * DAY).toISOString().slice(0, 10);
  await db.update(commandes).set({ statut: "envoyee", envoyeeAt: new Date(), attenduLe: attendu }).where(eq(commandes.id, id));
  await logAction(user, "commande", `Bon ${cmd.numero} envoyé au fournisseur`);
  refresh();
  return { ok: "Envoyé" };
}

export async function annulerCommande(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...ROLES]);
  const id = String(form.get("id") ?? "");
  const [cmd] = await db
    .select({ id: commandes.id, numero: commandes.numero, statut: commandes.statut })
    .from(commandes)
    .where(and(eq(commandes.id, id), eq(commandes.orgId, user.orgId)))
    .limit(1);
  if (!cmd || cmd.statut === "recue" || cmd.statut === "annulee") return { error: "Ce bon ne peut plus être annulé." };
  await db.update(commandes).set({ statut: "annulee" }).where(eq(commandes.id, id));
  await logAction(user, "commande", `Bon ${cmd.numero} annulé`);
  refresh();
  return { ok: "Annulé" };
}

/** Réception complète d'une commande : chaque ligne entre en stock. */
export async function receptionnerCommande(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser([...ROLES]);
  const id = String(form.get("id") ?? "");
  const lot = String(form.get("lot") ?? "").trim().slice(0, 60) || null;
  const done = await db.transaction(async (tx) => {
    const [cmd] = await tx
      .select()
      .from(commandes)
      .where(and(eq(commandes.id, id), eq(commandes.orgId, user.orgId)))
      .for("update");
    if (!cmd || cmd.statut === "recue" || cmd.statut === "annulee") return false;
    const lignes = await tx
      .select({ articleId: commandeLignes.articleId, quantite: commandeLignes.quantite })
      .from(commandeLignes)
      .where(eq(commandeLignes.commandeId, id));
    for (const l of lignes) {
      await applyMouvement(tx, { orgId: user.orgId, articleId: l.articleId, type: "entree", delta: l.quantite, userId: user.userId, lot, note: `Réception ${cmd.numero}` });
    }
    await tx.update(commandes).set({ statut: "recue", recueAt: new Date() }).where(eq(commandes.id, id));
    await logAction(user, "commande", `Bon ${cmd.numero} réceptionné, ${lignes.length} ligne${lignes.length > 1 ? "s" : ""} en stock`, tx);
    return true;
  });
  if (!done) return { error: "Ce bon est déjà réceptionné ou annulé." };
  refresh();
  return { ok: "Réceptionné" };
}
