import "server-only";
import { and, count, eq, gt } from "drizzle-orm";
import { headers } from "next/headers";
import { db, loginAttempts } from "@/db";

const WINDOW_MS = 15 * 60 * 1000;

export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "inconnue";
}

/** Vrai si la clé a déjà échoué `max` fois dans le dernier quart d'heure. */
export async function isLocked(key: string, max: number): Promise<boolean> {
  const [row] = await db
    .select({ n: count() })
    .from(loginAttempts)
    .where(
      and(
        eq(loginAttempts.key, key),
        eq(loginAttempts.success, false),
        gt(loginAttempts.createdAt, new Date(Date.now() - WINDOW_MS)),
      ),
    );
  return (row?.n ?? 0) >= max;
}

export async function recordAttempt(keys: string[], success: boolean) {
  await db.insert(loginAttempts).values(keys.map((key) => ({ key, success })));
}
