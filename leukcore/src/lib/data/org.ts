import "server-only";
import { cache } from "react";
import { eq } from "drizzle-orm";
import { db, organizations } from "@/db";

export const getOrg = cache(async (orgId: string) => {
  const [org] = await db.select().from(organizations).where(eq(organizations.id, orgId)).limit(1);
  if (!org) throw new Error("Imprimerie introuvable");
  return org;
});
