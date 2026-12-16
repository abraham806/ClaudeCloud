import "server-only";
import { and, eq, like, sql } from "drizzle-orm";
import { commandes, db, dossiers } from "@/db";

type Tx = Pick<typeof db, "select">;

async function nextNumber(tx: Tx, prefix: string, table: typeof commandes | typeof dossiers, orgId: string) {
  const [row] = await tx
    .select({ max: sql<number>`coalesce(max(nullif(regexp_replace(${table.numero}, '\\D', '', 'g'), '')::int), 0)`.mapWith(Number) })
    .from(table)
    .where(and(eq(table.orgId, orgId), like(table.numero, `${prefix}-%`)));
  return `${prefix}-${String((row?.max ?? 0) + 1).padStart(4, "0")}`;
}

export const nextCommandeNumero = (orgId: string, tx: Tx = db) => nextNumber(tx, "BC", commandes, orgId);
export const nextDossierNumero = (orgId: string, tx: Tx = db) => nextNumber(tx, "OF", dossiers, orgId);
