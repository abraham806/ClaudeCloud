import "server-only";
import { aliasedTable, and, asc, desc, eq, gte, lte } from "drizzle-orm";
import {
  articles,
  commandeLignes,
  commandes,
  comptages,
  db,
  dossiers,
  fournisseurs,
  journal,
  mouvements,
  postes,
  users,
} from "@/db";
import { dossierStats } from "@/lib/data/dossiers";
import { listArticles } from "@/lib/data/stock";
import type { Role } from "@/db/schema";

export type ColType = "text" | "number" | "money" | "pct" | "datetime" | "date";
export type Report = { title: string; columns: { key: string; label: string; type: ColType }[]; rows: Record<string, string | number | Date | null>[] };

export const REPORTS = {
  gache: { label: "Gâche par dossier", desc: "Papier prévu, consommé et coût de chaque dossier", roles: ["responsable", "lecture"] },
  mouvements: { label: "Mouvements de stock", desc: "Chaque entrée, sortie et ajustement", roles: ["responsable", "lecture", "magasinier"] },
  valeur: { label: "Valeur du stock", desc: "Quantités et valeur actuelles, par article", roles: ["responsable", "lecture", "magasinier"] },
  inventaire: { label: "Inventaire tournant", desc: "Comptages et écarts sur la période", roles: ["responsable", "lecture", "magasinier"] },
  commandes: { label: "Commandes fournisseurs", desc: "Bons préparés, envoyés et reçus", roles: ["responsable", "lecture", "magasinier"] },
  journal: { label: "Journal des actions", desc: "Qui a fait quoi, et quand", roles: ["responsable"] },
} satisfies Record<string, { label: string; desc: string; roles: Role[] }>;

export type ReportType = keyof typeof REPORTS;

export function isReportType(t: unknown): t is ReportType {
  return typeof t === "string" && t in REPORTS;
}

const UNIT: Record<string, string> = { feuille: "feuilles", kg: "kg", l: "L", piece: "pièces", m: "m" };
const TYPE: Record<string, string> = { entree: "Entrée", sortie: "Sortie", ajustement: "Ajustement" };
const MOTIF: Record<string, string> = { production: "Production", calage: "Calage", gache: "Gâche", maintenance: "Maintenance" };
const STATUT_CMD: Record<string, string> = { preparee: "Préparée", envoyee: "Envoyée", recue: "Reçue", annulee: "Annulée" };

/** Période inclusive : du début du premier jour à la fin du dernier. */
export function periode(du: string, au: string) {
  const from = new Date(`${du}T00:00:00Z`);
  const to = new Date(`${au}T23:59:59.999Z`);
  return { from, to };
}

export async function buildReport(type: ReportType, orgId: string, du: string, au: string): Promise<Report> {
  const { from, to } = periode(du, au);
  switch (type) {
    case "gache": {
      const days = Math.ceil((Date.now() - from.getTime()) / 86400000) + 1;
      const rows = (await dossierStats(orgId, { sinceDays: days })).filter((d) => d.createdAt <= to);
      return {
        title: REPORTS.gache.label,
        columns: [
          { key: "numero", label: "Dossier", type: "text" },
          { key: "titre", label: "Travail", type: "text" },
          { key: "poste", label: "Machine", type: "text" },
          { key: "statut", label: "État", type: "text" },
          { key: "quantite", label: "Exemplaires", type: "number" },
          { key: "prevu", label: "Papier prévu (f.)", type: "number" },
          { key: "consomme", label: "Papier consommé (f.)", type: "number" },
          { key: "gache", label: "Gâche (%)", type: "pct" },
          { key: "cout", label: "Coût matière (FCFA)", type: "money" },
        ],
        rows: rows.map((d) => ({
          numero: d.numero,
          titre: d.titre,
          poste: d.poste ?? "",
          statut: d.statut === "termine" ? "Terminé" : "En cours",
          quantite: d.quantite,
          prevu: d.feuillesPrevues,
          consomme: d.papierConsomme,
          gache: d.feuillesPrevues ? d.gache : null,
          cout: Math.round(d.cout),
        })),
      };
    }
    case "mouvements": {
      const rows = await db
        .select({
          date: mouvements.createdAt,
          type: mouvements.type,
          ref: articles.ref,
          article: articles.name,
          quantite: mouvements.quantite,
          unite: articles.unite,
          dossier: dossiers.numero,
          poste: postes.name,
          motif: mouvements.motif,
          lot: mouvements.lot,
          par: users.name,
          cout: mouvements.coutUnitaire,
          note: mouvements.note,
        })
        .from(mouvements)
        .innerJoin(articles, eq(articles.id, mouvements.articleId))
        .leftJoin(dossiers, eq(dossiers.id, mouvements.dossierId))
        .leftJoin(postes, eq(postes.id, mouvements.posteId))
        .leftJoin(users, eq(users.id, mouvements.userId))
        .where(and(eq(mouvements.orgId, orgId), gte(mouvements.createdAt, from), lte(mouvements.createdAt, to)))
        .orderBy(asc(mouvements.createdAt));
      return {
        title: REPORTS.mouvements.label,
        columns: [
          { key: "date", label: "Date", type: "datetime" },
          { key: "type", label: "Type", type: "text" },
          { key: "ref", label: "Référence", type: "text" },
          { key: "article", label: "Article", type: "text" },
          { key: "quantite", label: "Quantité", type: "number" },
          { key: "unite", label: "Unité", type: "text" },
          { key: "dossier", label: "Dossier", type: "text" },
          { key: "poste", label: "Machine", type: "text" },
          { key: "motif", label: "Motif", type: "text" },
          { key: "lot", label: "Lot", type: "text" },
          { key: "par", label: "Par", type: "text" },
          { key: "valeur", label: "Valeur (FCFA)", type: "money" },
          { key: "note", label: "Note", type: "text" },
        ],
        rows: rows.map((r) => ({
          ...r,
          type: TYPE[r.type],
          unite: UNIT[r.unite],
          motif: r.motif ? MOTIF[r.motif] : "",
          valeur: Math.round(r.quantite * r.cout),
        })),
      };
    }
    case "valeur": {
      const rows = await listArticles(orgId);
      return {
        title: REPORTS.valeur.label,
        columns: [
          { key: "ref", label: "Référence", type: "text" },
          { key: "name", label: "Article", type: "text" },
          { key: "famille", label: "Famille", type: "text" },
          { key: "emplacement", label: "Emplacement", type: "text" },
          { key: "stock", label: "Stock", type: "number" },
          { key: "unite", label: "Unité", type: "text" },
          { key: "seuil", label: "Seuil", type: "number" },
          { key: "cout", label: "Coût unitaire (FCFA)", type: "money" },
          { key: "valeur", label: "Valeur (FCFA)", type: "money" },
        ],
        rows: rows.map((a) => ({
          ref: a.ref,
          name: a.name,
          famille: a.famille,
          emplacement: a.emplacement ?? "",
          stock: a.stock,
          unite: UNIT[a.unite],
          seuil: a.seuil,
          cout: a.coutUnitaire,
          valeur: Math.round(a.stock * a.coutUnitaire),
        })),
      };
    }
    case "inventaire": {
      const compteur = aliasedTable(users, "compteur");
      const rows = await db
        .select({
          jour: comptages.jour,
          ref: articles.ref,
          article: articles.name,
          unite: articles.unite,
          attendu: comptages.attendu,
          compte: comptages.compte,
          ecart: comptages.ecart,
          cout: articles.coutUnitaire,
          par: compteur.name,
        })
        .from(comptages)
        .innerJoin(articles, eq(articles.id, comptages.articleId))
        .leftJoin(compteur, eq(compteur.id, comptages.compteParId))
        .where(and(eq(comptages.orgId, orgId), gte(comptages.jour, du), lte(comptages.jour, au)))
        .orderBy(asc(comptages.jour), asc(articles.name));
      return {
        title: REPORTS.inventaire.label,
        columns: [
          { key: "jour", label: "Jour", type: "date" },
          { key: "ref", label: "Référence", type: "text" },
          { key: "article", label: "Article", type: "text" },
          { key: "unite", label: "Unité", type: "text" },
          { key: "attendu", label: "Attendu", type: "number" },
          { key: "compte", label: "Compté", type: "number" },
          { key: "ecart", label: "Écart", type: "number" },
          { key: "valeurEcart", label: "Valeur de l'écart (FCFA)", type: "money" },
          { key: "par", label: "Compté par", type: "text" },
        ],
        rows: rows.map((r) => ({ ...r, unite: UNIT[r.unite], compte: r.compte, valeurEcart: r.ecart === null ? null : Math.round(r.ecart * r.cout), par: r.par ?? (r.compte === null ? "Non compté" : "") })),
      };
    }
    case "commandes": {
      const rows = await db
        .select({
          id: commandes.id,
          numero: commandes.numero,
          fournisseur: fournisseurs.name,
          statut: commandes.statut,
          creee: commandes.createdAt,
          envoyee: commandes.envoyeeAt,
          attendue: commandes.attenduLe,
          recue: commandes.recueAt,
        })
        .from(commandes)
        .leftJoin(fournisseurs, eq(fournisseurs.id, commandes.fournisseurId))
        .where(and(eq(commandes.orgId, orgId), gte(commandes.createdAt, from), lte(commandes.createdAt, to)))
        .orderBy(asc(commandes.createdAt));
      const lignes = await db
        .select({ commandeId: commandeLignes.commandeId, article: articles.name, quantite: commandeLignes.quantite, unite: articles.unite, cout: articles.coutUnitaire })
        .from(commandeLignes)
        .innerJoin(articles, eq(articles.id, commandeLignes.articleId))
        .innerJoin(commandes, eq(commandes.id, commandeLignes.commandeId))
        .where(eq(commandes.orgId, orgId));
      return {
        title: REPORTS.commandes.label,
        columns: [
          { key: "numero", label: "Bon", type: "text" },
          { key: "fournisseur", label: "Fournisseur", type: "text" },
          { key: "statut", label: "État", type: "text" },
          { key: "articles", label: "Articles", type: "text" },
          { key: "montant", label: "Montant indicatif (FCFA)", type: "money" },
          { key: "creee", label: "Préparé le", type: "datetime" },
          { key: "envoyee", label: "Envoyé le", type: "datetime" },
          { key: "attendue", label: "Attendu le", type: "date" },
          { key: "recue", label: "Reçu le", type: "datetime" },
        ],
        rows: rows.map(({ id, ...r }) => {
          const ls = lignes.filter((l) => l.commandeId === id);
          return {
            ...r,
            fournisseur: r.fournisseur ?? "",
            statut: STATUT_CMD[r.statut] ?? r.statut,
            articles: ls.map((l) => `${l.article} (${l.quantite} ${UNIT[l.unite]})`).join(", "),
            montant: Math.round(ls.reduce((s, l) => s + l.quantite * l.cout, 0)),
          };
        }),
      };
    }
    case "journal": {
      const rows = await db
        .select({ date: journal.createdAt, acteur: journal.acteur, categorie: journal.categorie, action: journal.action })
        .from(journal)
        .where(and(eq(journal.orgId, orgId), gte(journal.createdAt, from), lte(journal.createdAt, to)))
        .orderBy(desc(journal.createdAt));
      return {
        title: REPORTS.journal.label,
        columns: [
          { key: "date", label: "Date", type: "datetime" },
          { key: "acteur", label: "Qui", type: "text" },
          { key: "categorie", label: "Catégorie", type: "text" },
          { key: "action", label: "Action", type: "text" },
        ],
        rows,
      };
    }
  }
}

function fmtCell(v: unknown, type: ColType, tz: string): string {
  if (v === null || v === undefined) return "";
  if (v instanceof Date) {
    return new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: type === "datetime" ? "short" : undefined, timeZone: tz }).format(v);
  }
  if (typeof v === "number") return String(type === "pct" ? Math.round(v * 10) / 10 : v).replace(".", ",");
  return String(v);
}

/** CSV au format attendu par Excel en français : point-virgule, BOM UTF-8. */
export function toCsv(r: Report, tz: string): string {
  const esc = (s: string) => (/[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = [r.columns.map((c) => esc(c.label)).join(";")];
  for (const row of r.rows) lines.push(r.columns.map((c) => esc(fmtCell(row[c.key], c.type, tz))).join(";"));
  return "﻿" + lines.join("\r\n");
}

export async function toXlsx(r: Report, meta: { org: string; du: string; au: string; tz: string }): Promise<Buffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "LeukCore";
  wb.created = new Date();
  const ws = wb.addWorksheet(r.title.slice(0, 31), { views: [{ state: "frozen", ySplit: 3 }] });
  ws.addRow([`${r.title}, ${meta.org}`]).font = { bold: true, size: 14 };
  ws.addRow([`Du ${meta.du.split("-").reverse().join("/")} au ${meta.au.split("-").reverse().join("/")}`]).font = { color: { argb: "FF5C5C56" } };
  const head = ws.addRow(r.columns.map((c) => c.label));
  head.font = { bold: true };
  head.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFED00" } };
    cell.border = { bottom: { style: "thin", color: { argb: "FF121212" } } };
  });
  for (const row of r.rows) {
    ws.addRow(
      r.columns.map((c) => {
        const v = row[c.key];
        if (v === null || v === undefined) return null;
        if (c.type === "date" && typeof v === "string") return new Date(`${v}T12:00:00Z`);
        return v;
      }),
    );
  }
  r.columns.forEach((c, i) => {
    const col = ws.getColumn(i + 1);
    col.width = Math.min(48, Math.max(12, c.label.length + 2, ...r.rows.slice(0, 200).map((row) => String(row[c.key] ?? "").length + 2)));
    if (c.type === "money") col.numFmt = "# ##0";
    if (c.type === "number") col.numFmt = "# ##0.###";
    if (c.type === "pct") col.numFmt = "0.0";
    if (c.type === "datetime") col.numFmt = "dd/mm/yyyy hh:mm";
    if (c.type === "date") col.numFmt = "dd/mm/yyyy";
  });
  return Buffer.from(await wb.xlsx.writeBuffer());
}

export { fmtCell };
