import "server-only";
import { db, journal } from "@/db";
import type { SessionUser } from "@/lib/auth/session";

export type Categorie = "stock" | "demande" | "commande" | "reglage" | "connexion" | "sauvegarde" | "dossier";

type Tx = Pick<typeof db, "insert">;

export async function logAction(
  user: Pick<SessionUser, "orgId" | "name"> & { userId: string | null },
  categorie: Categorie,
  action: string,
  tx: Tx = db,
) {
  await tx.insert(journal).values({
    orgId: user.orgId,
    userId: user.userId,
    acteur: user.name,
    categorie,
    action,
  });
}
