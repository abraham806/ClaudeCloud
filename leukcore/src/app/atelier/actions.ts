"use server";

import { randomBytes } from "node:crypto";
import { refresh } from "next/cache";
import { z } from "zod";
import { articles, db } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { logAction } from "@/lib/journal";

export type ProposeState = { error?: string; ok?: string } | null;

const UNITES: Record<string, { unite: "feuille" | "kg" | "l" | "piece"; feuillesParRame: number | null }> = {
  rame500: { unite: "feuille", feuillesParRame: 500 },
  rame250: { unite: "feuille", feuillesParRame: 250 },
  rame125: { unite: "feuille", feuillesParRame: 125 },
  kg: { unite: "kg", feuillesParRame: null },
  l: { unite: "l", feuillesParRame: null },
  piece: { unite: "piece", feuillesParRame: null },
};

const schema = z.object({
  name: z.string().trim().min(2, "Indiquez le nom du produit.").max(120),
  famille: z.enum(["papier", "encre", "plaque", "consommable"]),
  unite: z.enum(Object.keys(UNITES) as [string, ...string[]]),
  format: z.string().trim().max(40).optional(),
  grammage: z.coerce.number().int().positive().max(2000).optional(),
});

/** Un conducteur propose un produit absent du stock ; le magasinier le complète. */
export async function proposerProduit(_: ProposeState, form: FormData): Promise<ProposeState> {
  const user = await requireUser(["conducteur"]);
  const parsed = schema.safeParse({
    name: form.get("name"),
    famille: form.get("famille"),
    unite: form.get("unite"),
    format: String(form.get("format") ?? "").trim() || undefined,
    grammage: String(form.get("grammage") ?? "").trim() || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  const u = UNITES[v.unite];
  await db.insert(articles).values({
    orgId: user.orgId,
    ref: `PROP-${randomBytes(3).toString("hex").toUpperCase()}`,
    name: v.name,
    famille: v.famille,
    unite: u.unite,
    feuillesParRame: u.feuillesParRame,
    format: v.famille === "papier" ? (v.format ?? null) : null,
    grammage: v.famille === "papier" ? (v.grammage ?? null) : null,
    statut: "propose",
    proposePar: user.userId,
  });
  await logAction(user, "stock", `Produit proposé depuis l'atelier : ${v.name}`);
  refresh();
  return { ok: `« ${v.name} » est proposé au magasin.` };
}
