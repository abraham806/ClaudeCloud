import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

/**
 * Connexion partagée, réglée pour le pooler de Supabase (mode transaction).
 *
 * - `prepare: false` : le pooler ne garde pas les requêtes préparées.
 * - `max_pipeline: 1` : une seule requête à la fois par connexion. Par défaut
 *   le pilote empile plusieurs requêtes sur une même connexion quand elles
 *   sont plus nombreuses que les connexions ; le pooler en perd alors une et
 *   la page attend sans fin. Les requêtes en trop patientent dans la file.
 * - `idle_timeout` et `connect_timeout` : une connexion inutilisée est rendue,
 *   et une connexion impossible échoue au lieu d'attendre.
 *
 * Ces réglages restent sans effet notable sur un Postgres classique.
 */
export function createDb(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL manquant : voir .env.example");
  const client = postgres(url, {
    prepare: false,
    max: Number(process.env.DB_POOL_MAX) || 5,
    max_pipeline: 1,
    idle_timeout: 20,
    connect_timeout: 10,
  });
  return { client, db: drizzle(client, { schema }) };
}

export type Db = ReturnType<typeof createDb>["db"];
