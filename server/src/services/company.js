// Réglages de l'entreprise. Partagé par le serveur et la démo.
import { httpError } from '../errors.js';

export async function getCompany(db, companyId) {
  const company = await db.one('SELECT * FROM companies WHERE id = $1', [companyId]);
  if (!company) throw httpError(404, 'Entreprise introuvable');
  return company;
}

export async function updateCompany(db, companyId, input) {
  await db.run(
    `UPDATE companies SET name=@name, address=@address, phone=@phone, email=@email, tax_id=@tax_id, rccm=@rccm,
       currency=@currency, default_vat=@default_vat, accounting_plan=@accounting_plan, invoice_footer=@invoice_footer
     WHERE id=@id`,
    { ...input, id: companyId },
  );
  return getCompany(db, companyId);
}

// Réglages JSON de l'entreprise (liste fermée de colonnes : pas de nom de colonne venant de l'extérieur).
const JSON_SETTINGS = { line_columns: 'line_columns', dashboard: 'dashboard' };

async function setJson(db, companyId, key, value) {
  const column = JSON_SETTINGS[key];
  await db.run(`UPDATE companies SET ${column} = CAST(CAST($1 AS text) AS jsonb) WHERE id = $2`, [JSON.stringify(value), companyId]);
  return getCompany(db, companyId);
}

export const setLineColumns = (db, companyId, columns) => setJson(db, companyId, 'line_columns', columns);
export const setDashboard = (db, companyId, config) => setJson(db, companyId, 'dashboard', config);

// Catégories déjà utilisées, pour l'auto-complétion.
export async function listCategories(db, companyId) {
  const rows = await db.query(
    "SELECT DISTINCT category FROM documents WHERE company_id = $1 AND category IS NOT NULL AND category != '' ORDER BY category",
    [companyId],
  );
  return rows.map((r) => r.category);
}
