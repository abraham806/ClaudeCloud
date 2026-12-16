import "server-only";
import { createDb, type Db } from "./client";

const globalForDb = globalThis as unknown as { leukDb?: Db };

/** Une seule connexion par processus, y compris entre deux rechargements en développement. */
export const db: Db = globalForDb.leukDb ?? createDb().db;
if (process.env.NODE_ENV !== "production") globalForDb.leukDb = db;

export * from "./schema";
