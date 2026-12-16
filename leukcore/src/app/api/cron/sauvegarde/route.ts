import { timingSafeEqual } from "node:crypto";
import { db, organizations } from "@/db";
import { createBackup, purgeOldBackups } from "@/lib/backup";
import { logAction } from "@/lib/journal";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

/** Sauvegarde de nuit de chaque imprimerie, appelée par le planificateur. */
export async function GET(request: Request) {
  if (!authorized(request)) return new Response("Non autorisé.", { status: 401 });
  const orgs = await db.select({ id: organizations.id }).from(organizations);
  let ok = 0;
  const failed: string[] = [];
  for (const o of orgs) {
    try {
      await createBackup(o.id, "auto", null);
      await purgeOldBackups(o.id);
      await logAction({ orgId: o.id, userId: null, name: "LeukCore" }, "sauvegarde", "Sauvegarde automatique de la nuit");
      ok++;
    } catch {
      failed.push(o.id);
    }
  }
  return Response.json({ ok, failed: failed.length });
}
