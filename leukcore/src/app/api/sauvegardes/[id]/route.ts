import { and, eq } from "drizzle-orm";
import { db, sauvegardes } from "@/db";
import { userForApi } from "@/lib/auth/session";

export async function GET(_request: Request, ctx: RouteContext<"/api/sauvegardes/[id]">) {
  const user = await userForApi(["responsable"]);
  if (!user) return new Response("Accès refusé.", { status: 403 });
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("Introuvable.", { status: 404 });
  const [b] = await db.select().from(sauvegardes).where(and(eq(sauvegardes.id, id), eq(sauvegardes.orgId, user.orgId))).limit(1);
  if (!b) return new Response("Introuvable.", { status: 404 });
  const stamp = b.createdAt.toISOString().slice(0, 16).replace(/[:T]/g, "-");
  return new Response(JSON.stringify(b.donnees, null, 1), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="leukcore-sauvegarde-${user.orgSlug}-${stamp}.json"`,
      "cache-control": "no-store",
    },
  });
}
