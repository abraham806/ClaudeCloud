import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

/**
 * Connexion partagée. `prepare: false` est requis par le pooler de Supabase
 * (mode transaction) et reste sans effet sur un Postgres classique.
 */
export function createDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL manquant : voir .env.example");
  const client = postgres(url, { prepare: false, max: Number(process.env.DB_POOL_MAX) || 5 });
  return { client, db: drizzle(client, { schema }) };
}

export type Db = ReturnType<typeof createDb>["db"];
