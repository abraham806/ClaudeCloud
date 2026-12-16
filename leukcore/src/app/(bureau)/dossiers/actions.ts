"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { articles, db, dossiers, postes } from "@/db";
import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth/session";
import { logAction } from "@/lib/journal";
import { nextDossierNumero } from "@/lib/numbering";
import { parseQuantite } from "@/lib/stock-ops";

export type DossierFormState = { error?: string; values?: Record<string, string> } | null;

const schema = z.object({
  numero: z.string().trim().max(30).optional(),
  titre: z.string().trim().min(2, "Indiquez le travail à imprimer.").max(120),
  quantite: z.coerce.number({ error: "Quantité d'exemplaires invalide." }).int("Quantité d'exemplaires invalide.").positive("Quantité d'exemplaires invalide."),
  posteId: z.uuid({ error: "Choisissez la machine." }),
  papierId: z.uuid().optional(),
});

export async function creerDossier(_: DossierFormState, form: FormData): Promise<DossierFormState> {
  const user = await requireUser(["responsable"]);
  const values = Object.fromEntries([...form.entries()].map(([k, v]) => [k, String(v)]));
  const parsed = schema.safeParse({
    numero: values.numero?.trim() || undefined,
    titre: values.titre,
    quantite: values.quantite?.replace(/\s/g, ""),
    posteId: values.posteId,
    papierId: values.papierId || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const v = parsed.data;

  const [poste] = await db.select({ id: postes.id }).from(postes).where(and(eq(postes.id, v.posteId), eq(postes.orgId, user.orgId))).limit(1);
  if (!poste) return { error: "Machine introuvable.", values };
  let feuillesPrevues = 0;
  if (v.papierId) {
    const [p] = await db
      .select({ id: articles.id, feuillesParRame: articles.feuillesParRame })
      .from(articles)
      .where(and(eq(articles.id, v.papierId), eq(articles.orgId, user.orgId)))
      .limit(1);
    if (!p) return { error: "Papier introuvable.", values };
    const q = parseQuantite(form.get("feuillesPrevues"), form.get("mode"), p.feuillesParRame);
    if (!q) return { error: "Indiquez le papier prévu (feuilles ou rames), calage compris.", values };
    feuillesPrevues = Math.round(q);
  }

  const numero = v.numero ? v.numero.toUpperCase() : await nextDossierNumero(user.orgId);
  const [dup] = await db.select({ id: dossiers.id }).from(dossiers).where(and(eq(dossiers.orgId, user.orgId), eq(dossiers.numero, numero))).limit(1);
  if (dup) return { error: `Le dossier ${numero} existe déjà.`, values };

  const [d] = await db
    .insert(dossiers)
    .values({ orgId: user.orgId, numero, titre: v.titre, quantite: v.quantite, posteId: v.posteId, papierId: v.papierId ?? null, feuillesPrevues })
    .returning({ id: dossiers.id });
  await logAction(user, "dossier", `Dossier ${numero} ouvert : ${v.titre}`);
  redirect(`/dossiers/${d.id}`);
}

export async function terminerDossier(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser(["responsable"]);
  const [d] = await db
    .update(dossiers)
    .set({ statut: "termine", termineAt: new Date() })
    .where(and(eq(dossiers.id, String(form.get("id"))), eq(dossiers.orgId, user.orgId), eq(dossiers.statut, "en_cours")))
    .returning({ numero: dossiers.numero });
  if (!d) return { error: "Ce dossier est déjà terminé." };
  await logAction(user, "dossier", `Dossier ${d.numero} terminé`);
  refresh();
  return { ok: "Terminé" };
}

export async function rouvrirDossier(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser(["responsable"]);
  const [d] = await db
    .update(dossiers)
    .set({ statut: "en_cours", termineAt: null })
    .where(and(eq(dossiers.id, String(form.get("id"))), eq(dossiers.orgId, user.orgId), eq(dossiers.statut, "termine")))
    .returning({ numero: dossiers.numero });
  if (!d) return { error: "Ce dossier est déjà ouvert." };
  await logAction(user, "dossier", `Dossier ${d.numero} rouvert`);
  refresh();
  return { ok: "Rouvert" };
}
