import "server-only";
import { cache } from "react";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt } from "drizzle-orm";
import { db, organizations, postes, sessions, users, type Role } from "@/db";
import { homeFor } from "@/lib/roles";
import { newSessionToken, sha256 } from "./crypto";

const COOKIE = "lk_session";
const DURATION: Record<"bureau" | "atelier", number> = {
  bureau: 7 * 24 * 3600 * 1000,
  atelier: 14 * 3600 * 1000,
};

export type SessionUser = {
  userId: string;
  orgId: string;
  orgName: string;
  orgSlug: string;
  name: string;
  role: Role;
  posteId: string | null;
  posteName: string | null;
  kind: string;
};

export async function createSession(userId: string, orgId: string, kind: "bureau" | "atelier") {
  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + DURATION[kind]);
  await db.insert(sessions).values({ id: sha256(token), userId, orgId, kind, expiresAt });
  await db.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, userId));
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.id, sha256(token)));
  store.delete(COOKIE);
}

/** Lit la session une seule fois par requête. */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  // Tout ce qui suit dépend de la requête : on le sort du rendu statique.
  await io();
  if (!token) return null;
  const [row] = await db
    .select({
      userId: users.id,
      orgId: organizations.id,
      orgName: organizations.name,
      orgSlug: organizations.slug,
      name: users.name,
      role: users.role,
      active: users.active,
      posteId: users.posteId,
      posteName: postes.name,
      kind: sessions.kind,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .innerJoin(organizations, eq(organizations.id, sessions.orgId))
    .leftJoin(postes, eq(postes.id, users.posteId))
    .where(and(eq(sessions.id, sha256(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  if (!row || !row.active) return null;
  const { active: _active, ...user } = row;
  return user;
});

/**
 * Garde d'accès : à appeler en tête de chaque page, action et route.
 * Sans session, renvoie vers la connexion ; avec un rôle non autorisé, vers l'écran du rôle.
 */
export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect("/connexion");
  if (roles && !roles.includes(user.role)) redirect(homeFor(user.role));
  return user;
}

/** Variante pour les routes d'API : renvoie null au lieu de rediriger. */
export async function userForApi(roles?: Role[]): Promise<SessionUser | null> {
  const user = await getSession();
  if (!user) return null;
  if (roles && !roles.includes(user.role)) return null;
  return user;
}
