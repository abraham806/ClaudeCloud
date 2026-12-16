import "server-only";
import type { ArticleOption } from "@/components/mouvement-form";
import { fmtQtyText, UNITE_LABEL } from "@/lib/format";
import type { StockRow } from "./stock";

const UNIT_PLURAL: Record<string, string> = { feuille: "feuilles", kg: "kg", l: "litres", piece: "pièces", m: "mètres" };

export function toArticleOptions(rows: StockRow[]): ArticleOption[] {
  return rows.map((a) => ({
    id: a.id,
    name: a.name,
    ref: a.ref,
    stockText: fmtQtyText(a, a.stock),
    unite: a.unite,
    unitLabel: UNIT_PLURAL[a.unite] ?? UNITE_LABEL[a.unite],
    feuillesParRame: a.unite === "feuille" ? a.feuillesParRame : null,
  }));
}
