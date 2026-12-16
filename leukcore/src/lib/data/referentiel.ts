import "server-only";
import { asc, eq } from "drizzle-orm";
import { db, emplacements, fournisseurs } from "@/db";

export async function listEmplacements(orgId: string) {
  return db.select({ id: emplacements.id, label: emplacements.label, code: emplacements.code }).from(emplacements).where(eq(emplacements.orgId, orgId)).orderBy(asc(emplacements.label));
}

export async function listFournisseurs(orgId: string) {
  return db
    .select({ id: fournisseurs.id, name: fournisseurs.name, delaiJours: fournisseurs.delaiJours, contact: fournisseurs.contact })
    .from(fournisseurs)
    .where(eq(fournisseurs.orgId, orgId))
    .orderBy(asc(fournisseurs.name));
}
