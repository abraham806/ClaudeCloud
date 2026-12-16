"use server";

import { and, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, organizations, users } from "@/db";
import { isValidPin, pinLookup, verifyPassword } from "@/lib/auth/crypto";
import { clientIp, isLocked, recordAttempt } from "@/lib/auth/limit";
import { createSession, destroySession, getSession } from "@/lib/auth/session";
import { logAction } from "@/lib/journal";
import { homeFor } from "@/lib/roles";

export type LoginState = { error?: string; slug?: string; email?: string };

const LOCKED = "Trop d'essais. Réessayez dans 15 minutes.";

const bureauSchema = z.object({
  slug: z.string().trim().toLowerCase().min(1, "Indiquez l'adresse de votre imprimerie."),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide."),
  password: z.string().min(1, "Indiquez votre mot de passe."),
});

export async function loginBureau(_prev: LoginState, form: FormData): Promise<LoginState> {
  const parsed = bureauSchema.safeParse(Object.fromEntries(form));
  const slug = String(form.get("slug") ?? "");
  const email = String(form.get("email") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message, slug, email };

  const ip = await clientIp();
  const keys = [`pwd:${parsed.data.slug}:${parsed.data.email}`, `ip:${ip}`];
  if ((await isLocked(keys[0], 5)) || (await isLocked(keys[1], 30))) return { error: LOCKED, slug, email };

  const [row] = await db
    .select({ user: users, orgId: organizations.id })
    .from(users)
    .innerJoin(organizations, eq(organizations.id, users.orgId))
    .where(and(eq(organizations.slug, parsed.data.slug), sql`lower(${users.email}) = ${parsed.data.email}`))
    .limit(1);

  const ok = await verifyPassword(parsed.data.password, row?.user.passwordHash ?? null);
  if (!row || !ok || !row.user.active || row.user.role === "conducteur") {
    await recordAttempt(keys, false);
    return { error: "Imprimerie, e-mail ou mot de passe incorrect.", slug, email };
  }

  await recordAttempt(keys, true);
  await createSession(row.user.id, row.orgId, "bureau");
  await logAction({ orgId: row.orgId, userId: row.user.id, name: row.user.name }, "connexion", "Connexion au bureau");
  redirect(homeFor(row.user.role));
}

export async function loginAtelier(_prev: LoginState, form: FormData): Promise<LoginState> {
  const slug = String(form.get("slug") ?? "").trim().toLowerCase();
  const pin = String(form.get("pin") ?? "");
  if (!slug) return { error: "Indiquez l'adresse de votre imprimerie.", slug };
  if (!isValidPin(pin)) return { error: "Le code PIN a 4 chiffres.", slug };

  const [org] = await db.select({ id: organizations.id }).from(organizations).where(eq(organizations.slug, slug)).limit(1);
  const ip = await clientIp();
  const keys = [`pin:${org?.id ?? slug}:${ip}`, `pin:${org?.id ?? slug}`];
  if ((await isLocked(keys[0], 5)) || (await isLocked(keys[1], 40))) return { error: LOCKED, slug };

  const [user] = org
    ? await db
        .select()
        .from(users)
        .where(and(eq(users.orgId, org.id), eq(users.pinLookup, pinLookup(org.id, pin))))
        .limit(1)
    : [];

  if (!org || !user || !user.active) {
    await recordAttempt(keys, false);
    return { error: "Code incorrect.", slug };
  }

  await recordAttempt(keys, true);
  await createSession(user.id, org.id, "atelier");
  await logAction({ orgId: org.id, userId: user.id, name: user.name }, "connexion", "Ouverture du poste");
  redirect(homeFor(user.role));
}

export async function logout() {
  const user = await getSession();
  if (user) await logAction(user, "connexion", user.kind === "atelier" ? "Fermeture du poste" : "Déconnexion");
  await destroySession();
  redirect("/connexion");
}
