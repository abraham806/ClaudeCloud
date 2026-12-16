import type { Unite } from "@/db/schema";

const nf0 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const nf2 = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

export function fmtNum(n: number, digits: 0 | 1 | 2 = 0): string {
  return (digits === 0 ? nf0 : digits === 1 ? nf1 : nf2).format(n);
}

export function fmtFcfa(n: number): string {
  return `${nf0.format(Math.round(n))} FCFA`;
}

/** 124 600 000 devient « 124,6 M ». */
export function fmtCompact(n: number): string {
  if (Math.abs(n) >= 1_000_000) return `${nf1.format(n / 1_000_000)} M`;
  if (Math.abs(n) >= 10_000) return `${nf0.format(Math.round(n / 1000))} k`;
  return nf0.format(n);
}

export function fmtPct(n: number): string {
  return `${nf1.format(n)} %`;
}

const UNIT_SHORT: Record<Unite, string> = { feuille: "f.", kg: "kg", l: "L", piece: "", m: "m" };

export const UNITE_LABEL: Record<Unite, string> = {
  feuille: "Feuille",
  kg: "Kilogramme",
  l: "Litre",
  piece: "Pièce",
  m: "Mètre",
};

type QtyArticle = { unite: Unite; feuillesParRame: number | null };

/** Quantité lisible : les papiers s'affichent en rames, avec les feuilles en dessous. */
export function fmtQty(a: QtyArticle, qty: number): { main: string; sub?: string } {
  if (a.unite === "feuille" && a.feuillesParRame) {
    const rames = qty / a.feuillesParRame;
    const r = Number.isInteger(rames) ? fmtNum(rames) : fmtNum(rames, 1);
    return { main: `${r} ${Math.abs(rames) > 1 ? "rames" : "rame"}`, sub: `${fmtNum(qty)} f.` };
  }
  const digits = Number.isInteger(qty) ? 0 : 1;
  const u = UNIT_SHORT[a.unite];
  return { main: u ? `${fmtNum(qty, digits)} ${u}` : fmtNum(qty, digits) };
}

export function fmtQtyText(a: QtyArticle, qty: number): string {
  return fmtQty(a, qty).main;
}

export function fmtTime(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone }).format(d);
}

export function fmtDate(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone }).format(d);
}

export function fmtDayShort(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone }).format(d);
}

export function fmtDayLong(d: Date, timeZone: string): string {
  const s = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Date du jour (AAAA-MM-JJ) dans le fuseau de l'atelier. */
export function isoDay(d: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone }).format(d);
}

/** « il y a 5 min », « hier, 17:40 », « lundi, 09:12 ». */
export function fmtRelative(d: Date | null, now: Date, timeZone: string): string {
  if (!d) return "Jamais";
  const diff = (now.getTime() - d.getTime()) / 60000;
  if (diff < 2) return "En ce moment";
  if (diff < 60) return `Il y a ${Math.round(diff)} min`;
  const today = isoDay(now, timeZone);
  const day = isoDay(d, timeZone);
  if (day === today) return `Aujourd'hui, ${fmtTime(d, timeZone)}`;
  const yesterday = isoDay(new Date(now.getTime() - 86400000), timeZone);
  if (day === yesterday) return `Hier, ${fmtTime(d, timeZone)}`;
  return `${fmtDate(d, timeZone)}, ${fmtTime(d, timeZone)}`;
}

export function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}
