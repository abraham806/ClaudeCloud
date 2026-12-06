// Exports comptables. Partagé par le serveur et la démo.
import { documentsForExport } from './documents.js';
import { buildWorkbook } from './excel.js';
import { getCompany } from './company.js';

export function listExportHistory(db, companyId) {
  return db.query(
    `SELECT e.*, u.name AS user_name FROM exports e LEFT JOIN users u ON u.id = e.user_id
     WHERE e.company_id = $1 ORDER BY e.id DESC LIMIT 20`,
    [companyId],
  );
}

// Construit le fichier Excel de la période et l'inscrit dans l'historique.
export async function exportWorkbook(db, user, { from, to, kind, format }) {
  const company = await getCompany(db, user.company_id);
  const docs = await documentsForExport(db, user.company_id, { from, to, kind });
  const buffer = await buildWorkbook(format, docs, company);
  await db.run(
    `INSERT INTO exports (company_id, user_id, format, date_from, date_to, kind, doc_count)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [user.company_id, user.id, format, from || null, to || null, kind || null, docs.length],
  );
  return { buffer, filename: `export-${format}-${from || 'debut'}-${to || 'fin'}.xlsx`, count: docs.length };
}
