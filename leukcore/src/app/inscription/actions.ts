"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { alerteReglages, db, organizations, users } from "@/db";
import { hashPassword } from "@/lib/auth/crypto";
import { clientIp, isLocked, recordAttempt } from "@/lib/auth/limit";
import { createSession } from "@/lib/auth/session";
import { slugify } from "@/lib/format";
import { logAction } from "@/lib/journal";
import { DEFAULT_ALERTS } from "@/lib/alerts";
import { OFFRES, OFFRE_INSCRIPTION } from "@/lib/offres";

export type SignupState = { error?: string; values?: Record<string, string> };

const RESERVED = new Set(["www", "app", "api", "admin", "demo", "connexion", "inscription"]);

const schema = z.object({
  imprimerie: z.string().trim().min(2, "Indiquez le nom de votre imprimerie.").max(80),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/, "L'adresse : lettres, chiffres et tirets, 3 à 40 caractères."),
  nom: z.string().trim().min(2, "Indiquez votre nom.").max(80),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z.string().min(10, "Le mot de passe doit faire au moins 10 caractères.").max(200),
});

export async function signup(_prev: SignupState, form: FormData): Promise<SignupState> {
  const raw = Object.fromEntries(form) as Record<string, string>;
  const values = { imprimerie: raw.imprimerie ?? "", slug: raw.slug || slugify(raw.imprimerie ?? ""), nom: raw.nom ?? "", email: raw.email ?? "" };
  const parsed = schema.safeParse({ ...raw, slug: values.slug });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const d = parsed.data;

  const ipKey = `signup:${await clientIp()}`;
  if (await isLocked(ipKey, 5)) return { error: "Trop de créations d'espace depuis cette connexion. Réessayez plus tard.", values };

  if (RESERVED.has(d.slug)) return { error: "Cette adresse est réservée, choisissez-en une autre.", values };
  const [taken] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.slug, d.slug)).limit(1);
  if (taken) return { error: "Cette adresse est déjà prise, choisissez-en une autre.", values };

  const passwordHash = await hashPassword(d.password);
  const { orgId, userId } = await db.transaction(async (tx) => {
    const [org] = await tx
      .insert(organizations)
      .values({ slug: d.slug, name: d.imprimerie, plan: OFFRE_INSCRIPTION, maxUsers: OFFRES[OFFRE_INSCRIPTION].maxUsers })
      .returning();
    const [user] = await tx
      .insert(users)
      .values({ orgId: org.id, name: d.nom, email: d.email, passwordHash, role: "responsable" })
      .returning();
    await tx.insert(alerteReglages).values(DEFAULT_ALERTS.map((a) => ({ orgId: org.id, type: a.type, ...a.defaults })));
    return { orgId: org.id, userId: user.id };
  });

  await recordAttempt([ipKey], false);
  await createSession(userId, orgId, "bureau");
  await logAction({ orgId, userId, name: d.nom }, "reglage", "Création de l'espace LeukCore");
  redirect("/tableau-de-bord");
}
