import "server-only";
import { and, desc, eq, gte, inArray, or } from "drizzle-orm";
import { articles, commandeLignes, commandes, db, fournisseurs, users } from "@/db";

export async function listCommandes(orgId: string, since: Date) {
  const rows = await db
    .select({
      id: commandes.id,
      numero: commandes.numero,
      statut: commandes.statut,
      attenduLe: commandes.attenduLe,
      createdAt: commandes.createdAt,
      envoyeeAt: commandes.envoyeeAt,
      recueAt: commandes.recueAt,
      fournisseur: fournisseurs.name,
      contact: fournisseurs.contact,
      delai: fournisseurs.delaiJours,
      creePar: users.name,
    })
    .from(commandes)
    .leftJoin(fournisseurs, eq(fournisseurs.id, commandes.fournisseurId))
    .leftJoin(users, eq(users.id, commandes.creeParId))
    .where(and(eq(commandes.orgId, orgId), or(inArray(commandes.statut, ["preparee", "envoyee"]), gte(commandes.createdAt, since))))
    .orderBy(desc(commandes.createdAt));
  const ids = rows.map((r) => r.id);
  const lignes = ids.length
    ? await db
        .select({
          id: commandeLignes.id,
          commandeId: commandeLignes.commandeId,
          quantite: commandeLignes.quantite,
          article: articles.name,
          famille: articles.famille,
          ref: articles.ref,
          unite: articles.unite,
          feuillesParRame: articles.feuillesParRame,
          cout: articles.coutUnitaire,
        })
        .from(commandeLignes)
        .innerJoin(articles, eq(articles.id, commandeLignes.articleId))
        .where(inArray(commandeLignes.commandeId, ids))
    : [];
  return rows.map((r) => ({ ...r, lignes: lignes.filter((l) => l.commandeId === r.id) }));
}

export type CommandeRow = Awaited<ReturnType<typeof listCommandes>>[number];
