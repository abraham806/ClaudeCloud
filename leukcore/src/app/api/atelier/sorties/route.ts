import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { articles, db, demandes, dossiers } from "@/db";
import { userForApi } from "@/lib/auth/session";
import { logAction } from "@/lib/journal";

const itemSchema = z.object({
  clientId: z.uuid(),
  dossierId: z.uuid().nullable(),
  articleId: z.uuid(),
  quantite: z.number().positive().max(10_000_000),
  motif: z.enum(["production", "calage", "gache", "maintenance"]),
});
const bodySchema = z.object({ items: z.array(z.unknown()).max(200) });

/**
 * Reçoit les sorties déclarées sur la tablette, y compris celles mises en file
 * hors connexion. Chaque sortie porte un identifiant créé sur la tablette :
 * un renvoi ne crée jamais de doublon.
 */
export async function POST(request: Request) {
  const user = await userForApi(["conducteur", "responsable", "magasinier"]);
  if (!user) return Response.json({ error: "Session expirée." }, { status: 401 });

  const raw = bodySchema.safeParse(await request.json().catch(() => null));
  if (!raw.success) return Response.json({ error: "Requête invalide." }, { status: 400 });

  const accepted: string[] = [];
  const rejected: { clientId: string; error: string }[] = [];
  const valid: z.infer<typeof itemSchema>[] = [];
  for (const it of raw.data.items) {
    const p = itemSchema.safeParse(it);
    if (p.success) valid.push(p.data);
    else {
      const id = typeof it === "object" && it && "clientId" in it ? String((it as { clientId: unknown }).clientId) : "";
      if (id) rejected.push({ clientId: id, error: "Sortie invalide." });
    }
  }
  if (!valid.length) return Response.json({ accepted, rejected });

  const arts = await db
    .select({ id: articles.id, name: articles.name, validationAuto: articles.validationAuto })
    .from(articles)
    .where(and(eq(articles.orgId, user.orgId), eq(articles.statut, "actif"), inArray(articles.id, valid.map((v) => v.articleId))));
  const artMap = new Map(arts.map((a) => [a.id, a]));
  const dossierIds = valid.map((v) => v.dossierId).filter((x): x is string => !!x);
  const dos = dossierIds.length
    ? await db
        .select({ id: dossiers.id, posteId: dossiers.posteId })
        .from(dossiers)
        .where(and(eq(dossiers.orgId, user.orgId), inArray(dossiers.id, dossierIds)))
    : [];
  const dosMap = new Map(dos.map((d) => [d.id, d]));

  let created = 0;
  for (const v of valid) {
    const a = artMap.get(v.articleId);
    if (!a) {
      rejected.push({ clientId: v.clientId, error: "Article inconnu ou retiré du stock." });
      continue;
    }
    if (v.dossierId && !dosMap.has(v.dossierId)) {
      rejected.push({ clientId: v.clientId, error: "Dossier inconnu." });
      continue;
    }
    const now = new Date();
    const rows = await db
      .insert(demandes)
      .values({
        orgId: user.orgId,
        clientId: v.clientId,
        dossierId: v.dossierId,
        articleId: v.articleId,
        posteId: user.posteId ?? (v.dossierId ? dosMap.get(v.dossierId)?.posteId : null) ?? null,
        demandeurId: user.userId,
        quantite: v.quantite,
        motif: v.motif,
        statut: a.validationAuto ? "prete" : "demandee",
        validationAuto: a.validationAuto,
        valideeAt: a.validationAuto ? now : null,
        preteAt: a.validationAuto ? now : null,
      })
      .onConflictDoNothing({ target: demandes.clientId })
      .returning({ id: demandes.id });
    if (rows.length) created++;
    else {
      // Déjà reçue lors d'un envoi précédent : on vérifie qu'elle est bien à cette organisation.
      const [existing] = await db.select({ orgId: demandes.orgId }).from(demandes).where(eq(demandes.clientId, v.clientId)).limit(1);
      if (existing?.orgId !== user.orgId) {
        rejected.push({ clientId: v.clientId, error: "Sortie invalide." });
        continue;
      }
    }
    accepted.push(v.clientId);
  }
  if (created) await logAction(user, "demande", `${created} demande${created > 1 ? "s" : ""} envoyée${created > 1 ? "s" : ""} depuis la tablette`);
  return Response.json({ accepted, rejected });
}
