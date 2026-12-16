"use server";

import { randomBytes, randomInt } from "node:crypto";
import { and, count, eq, ne } from "drizzle-orm";
import { refresh } from "next/cache";
import { z } from "zod";
import { alerteReglages, db, organizations, postes, sessions, users } from "@/db";
import type { ActionResult } from "@/lib/action-result";
import { DEFAULT_ALERTS } from "@/lib/alerts";
import { hashPassword, isValidPin, pinLookup } from "@/lib/auth/crypto";
import { requireUser } from "@/lib/auth/session";
import { logAction } from "@/lib/journal";
import { ROLE_LABEL } from "@/lib/roles";

const admin = () => requireUser(["responsable"]);

const inviteSchema = z.object({
  name: z.string().trim().min(2, "Indiquez le nom ou le poste de la personne.").max(80),
  role: z.enum(["responsable", "magasinier", "conducteur", "lecture"]),
  mode: z.enum(["password", "pin"]),
});

async function pinTaken(orgId: string, pin: string, exceptId?: string) {
  const [u] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.orgId, orgId), eq(users.pinLookup, pinLookup(orgId, pin)), exceptId ? ne(users.id, exceptId) : undefined))
    .limit(1);
  return !!u;
}

async function freePin(orgId: string) {
  for (let i = 0; i < 40; i++) {
    const pin = String(randomInt(0, 10000)).padStart(4, "0");
    if (!/^(\d)\1{3}$/.test(pin) && !(await pinTaken(orgId, pin))) return pin;
  }
  throw new Error("Aucun code libre, réessayez.");
}

export async function inviterUtilisateur(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await admin();
  const parsed = inviteSchema.safeParse({ name: form.get("name"), role: form.get("role"), mode: form.get("mode") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  if (v.role === "conducteur" && v.mode !== "pin") return { error: "Les conducteurs se connectent avec un code PIN." };
  if (v.mode === "pin" && v.role !== "conducteur" && v.role !== "magasinier") return { error: "Le code PIN est réservé à l'atelier et au magasin." };

  const [org] = await db.select({ maxUsers: organizations.maxUsers }).from(organizations).where(eq(organizations.id, user.orgId));
  const [{ n }] = await db.select({ n: count() }).from(users).where(and(eq(users.orgId, user.orgId), eq(users.active, true)));
  if (n >= org.maxUsers) return { error: `Votre offre compte ${org.maxUsers} utilisateurs actifs. Désactivez un compte ou changez d'offre.` };

  const posteId = z.uuid().nullable().catch(null).parse(form.get("posteId") || null);
  if (posteId) {
    const [p] = await db.select({ id: postes.id }).from(postes).where(and(eq(postes.id, posteId), eq(postes.orgId, user.orgId)));
    if (!p) return { error: "Poste introuvable." };
  }

  if (v.mode === "password") {
    const email = z.email({ error: "Adresse e-mail invalide." }).safeParse(String(form.get("email") ?? "").trim().toLowerCase());
    if (!email.success) return { error: email.error.issues[0].message };
    const [dup] = await db.select({ id: users.id }).from(users).where(and(eq(users.orgId, user.orgId), eq(users.email, email.data)));
    if (dup) return { error: "Cette adresse a déjà un compte." };
    const password = randomBytes(9).toString("base64url");
    await db.insert(users).values({ orgId: user.orgId, name: v.name, email: email.data, passwordHash: await hashPassword(password), role: v.role, posteId });
    await logAction(user, "reglage", `Compte créé : ${v.name}, ${ROLE_LABEL[v.role].toLowerCase()}`);
    refresh();
    return { ok: `Compte créé. Mot de passe provisoire, à transmettre à ${v.name} : ${password}` };
  }

  let pin = String(form.get("pin") ?? "").trim();
  if (pin && !isValidPin(pin)) return { error: "Le code PIN a 4 chiffres." };
  if (pin && (await pinTaken(user.orgId, pin))) return { error: "Ce code est déjà pris par une autre personne." };
  if (!pin) pin = await freePin(user.orgId);
  await db.insert(users).values({ orgId: user.orgId, name: v.name, pinLookup: pinLookup(user.orgId, pin), role: v.role, posteId });
  await logAction(user, "reglage", `Accès atelier créé : ${v.name}, ${ROLE_LABEL[v.role].toLowerCase()}`);
  refresh();
  return { ok: `Accès créé. Code PIN de ${v.name} : ${pin}` };
}

export async function basculerActif(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await admin();
  const id = String(form.get("id"));
  if (id === user.userId) return { error: "Vous ne pouvez pas désactiver votre propre compte." };
  const [u] = await db.select().from(users).where(and(eq(users.id, id), eq(users.orgId, user.orgId)));
  if (!u) return { error: "Utilisateur introuvable." };
  if (!u.active) {
    const [org] = await db.select({ maxUsers: organizations.maxUsers }).from(organizations).where(eq(organizations.id, user.orgId));
    const [{ n }] = await db.select({ n: count() }).from(users).where(and(eq(users.orgId, user.orgId), eq(users.active, true)));
    if (n >= org.maxUsers) return { error: `Votre offre compte ${org.maxUsers} utilisateurs actifs.` };
  }
  await db.transaction(async (tx) => {
    await tx.update(users).set({ active: !u.active }).where(eq(users.id, u.id));
    if (u.active) await tx.delete(sessions).where(eq(sessions.userId, u.id));
    await logAction(user, "reglage", `Compte ${u.active ? "désactivé" : "réactivé"} : ${u.name}`, tx);
  });
  refresh();
  return { ok: u.active ? "Désactivé" : "Réactivé" };
}

export async function reinitialiserAcces(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await admin();
  const [u] = await db.select().from(users).where(and(eq(users.id, String(form.get("id"))), eq(users.orgId, user.orgId)));
  if (!u) return { error: "Utilisateur introuvable." };
  let message: string;
  if (u.pinLookup) {
    const pin = await freePin(user.orgId);
    await db.update(users).set({ pinLookup: pinLookup(user.orgId, pin) }).where(eq(users.id, u.id));
    message = `Nouveau code PIN de ${u.name} : ${pin}`;
  } else {
    const password = randomBytes(9).toString("base64url");
    await db.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, u.id));
    message = `Nouveau mot de passe provisoire de ${u.name} : ${password}`;
  }
  await db.delete(sessions).where(eq(sessions.userId, u.id));
  await logAction(user, "reglage", `Accès réinitialisé : ${u.name}`);
  refresh();
  return { ok: message };
}

export async function ajouterPoste(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await admin();
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 80) return { error: "Indiquez le nom de la machine ou du poste." };
  await db.insert(postes).values({ orgId: user.orgId, name });
  await logAction(user, "reglage", `Poste ajouté : ${name}`);
  refresh();
  return { ok: "Ajouté" };
}

export async function basculerPoste(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await admin();
  const [p] = await db.select().from(postes).where(and(eq(postes.id, String(form.get("id"))), eq(postes.orgId, user.orgId)));
  if (!p) return { error: "Poste introuvable." };
  await db.update(postes).set({ active: !p.active }).where(eq(postes.id, p.id));
  await logAction(user, "reglage", `Poste ${p.active ? "retiré" : "remis en service"} : ${p.name}`);
  refresh();
  return { ok: "Enregistré" };
}

export async function basculerAlerte(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await admin();
  const type = String(form.get("type"));
  const canal = z.enum(["whatsapp", "sms", "email"]).safeParse(form.get("canal"));
  const def = DEFAULT_ALERTS.find((a) => a.type === type);
  if (!def || !canal.success) return { error: "Réglage inconnu." };
  const [cur] = await db.select().from(alerteReglages).where(and(eq(alerteReglages.orgId, user.orgId), eq(alerteReglages.type, type)));
  const base = cur ?? { orgId: user.orgId, type, ...def.defaults };
  const next = { ...base, [canal.data]: !base[canal.data] };
  await db
    .insert(alerteReglages)
    .values({ orgId: user.orgId, type, whatsapp: next.whatsapp, sms: next.sms, email: next.email })
    .onConflictDoUpdate({ target: [alerteReglages.orgId, alerteReglages.type], set: { [canal.data]: next[canal.data] } });
  await logAction(user, "reglage", `Alerte « ${def.label} » par ${canal.data === "email" ? "e-mail" : canal.data === "sms" ? "SMS" : "WhatsApp"} ${next[canal.data] ? "activée" : "désactivée"}`);
  refresh();
  return { ok: "Enregistré" };
}

const reglagesSchema = z.object({
  name: z.string().trim().min(2, "Indiquez le nom de l'imprimerie.").max(120),
  gacheObjectif: z.coerce.number({ error: "Objectif de gâche invalide." }).min(0.1, "Objectif de gâche invalide.").max(50, "Objectif de gâche invalide."),
  whatsapp: z
    .string()
    .trim()
    .max(30)
    .regex(/^[+0-9 ]*$/, "Numéro WhatsApp invalide : chiffres, espaces et + seulement."),
  timezone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat("fr-FR", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Fuseau horaire inconnu."),
});

export async function enregistrerReglages(_: ActionResult, form: FormData): Promise<ActionResult> {
  const user = await admin();
  const parsed = reglagesSchema.safeParse({
    name: form.get("name"),
    gacheObjectif: String(form.get("gacheObjectif") ?? "").replace(",", "."),
    whatsapp: form.get("whatsapp") ?? "",
    timezone: form.get("timezone"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  await db.update(organizations).set({ name: v.name, gacheObjectif: v.gacheObjectif, whatsapp: v.whatsapp || null, timezone: v.timezone }).where(eq(organizations.id, user.orgId));
  await logAction(user, "reglage", `Réglages de l'imprimerie modifiés (objectif de gâche ${v.gacheObjectif} %)`);
  refresh();
  return { ok: "Réglages enregistrés." };
}
