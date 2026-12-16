import "server-only";
import { and, desc, eq, gte } from "drizzle-orm";
import { articles, db, demandes } from "@/db";

export async function mesDemandes(orgId: string, userId: string, since: Date) {
  return db
    .select({
      id: demandes.id,
      clientId: demandes.clientId,
      statut: demandes.statut,
      quantite: demandes.quantite,
      validationAuto: demandes.validationAuto,
      demandeeAt: demandes.demandeeAt,
      article: articles.name,
      unite: articles.unite,
      feuillesParRame: articles.feuillesParRame,
    })
    .from(demandes)
    .innerJoin(articles, eq(articles.id, demandes.articleId))
    .where(and(eq(demandes.orgId, orgId), eq(demandes.demandeurId, userId), gte(demandes.demandeeAt, since)))
    .orderBy(desc(demandes.demandeeAt))
    .limit(20);
}
