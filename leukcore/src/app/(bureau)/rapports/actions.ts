"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { db, organizations } from "@/db";
import type { ActionResult } from "@/lib/action-result";
import { requireUser } from "@/lib/auth/session";
import { createBackup, purgeOldBackups, restoreBackup } from "@/lib/backup";
import { fmtDate } from "@/lib/format";
import { getOrg } from "@/lib/data/org";
import { logAction } from "@/lib/journal";

export async function sauvegarderMaintenant(_: ActionResult, _form: FormData): Promise<ActionResult> {
  const user = await requireUser(["responsable"]);
  await createBackup(user.orgId, "manuelle", user.userId);
  await purgeOldBackups(user.orgId);
  await logAction(user, "sauvegarde", "Sauvegarde manuelle");
  refresh();
  return { ok: "Sauvegarde faite." };
}

/** Réservé au responsable ; l'état actuel est copié avant. */
export async function restaurer(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser(["responsable"]);
  if (form.get("confirmation") !== "RESTAURER") return { error: "Tapez RESTAURER pour confirmer." };
  try {
    const b = await restoreBackup(user.orgId, String(form.get("id")), user.userId);
    const org = await getOrg(user.orgId);
    await logAction(user, "sauvegarde", `Restauration de la sauvegarde du ${fmtDate(b.createdAt, org.timezone)}`);
  } catch (e) {
    return { error: e instanceof Error ? e.message : "La restauration a échoué ; rien n'a été modifié." };
  }
  refresh();
  return { ok: "Restauration faite. L'état d'avant est gardé dans l'historique." };
}

export async function basculerRapport(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await requireUser(["responsable"]);
  const canal = form.get("canal");
  const org = await getOrg(user.orgId);
  if (canal === "email") await db.update(organizations).set({ rapportEmail: !org.rapportEmail }).where(eq(organizations.id, user.orgId));
  else if (canal === "whatsapp") await db.update(organizations).set({ rapportWhatsapp: !org.rapportWhatsapp }).where(eq(organizations.id, user.orgId));
  else return { error: "Canal inconnu." };
  await logAction(user, "reglage", `Rapport de la semaine par ${canal === "email" ? "e-mail" : "WhatsApp"} ${(canal === "email" ? !org.rapportEmail : !org.rapportWhatsapp) ? "activé" : "désactivé"}`);
  refresh();
  return { ok: "Enregistré" };
}
