import { fromCents } from './amounts.js';

// Statistiques du tableau de bord sur une période.
export async function getStats(db, companyId, { from, to }) {
  const where = ["company_id = @companyId", "doc_type != 'quote'"];
  if (from) where.push('date >= @from');
  if (to) where.push('date <= @to');
  const sqlWhere = where.join(' AND ');
  const params = { companyId, from, to };

  const totals = (await db.query(`SELECT kind, COUNT(*) AS count, SUM(total_ht) AS ht, SUM(total_tva) AS tva, SUM(total_ttc) AS ttc,
         SUM(CASE WHEN status = 'unpaid' THEN total_ttc ELSE 0 END) AS unpaid
       FROM documents WHERE ${sqlWhere} GROUP BY kind`, params));
  const byKind = Object.fromEntries(totals.map((t) => [t.kind, t]));
  const pick = (kind) => {
    const t = byKind[kind] || {};
    return {
      count: t.count || 0,
      total_ht: fromCents(t.ht || 0),
      total_tva: fromCents(t.tva || 0),
      total_ttc: fromCents(t.ttc || 0),
      unpaid: fromCents(t.unpaid || 0),
    };
  };
  const purchases = pick('purchase');
  const sales = pick('sale');

  const monthly = (await db.query(`SELECT substr(date, 1, 7) AS month,
         SUM(CASE WHEN kind = 'purchase' THEN total_ttc ELSE 0 END) AS purchases,
         SUM(CASE WHEN kind = 'sale' THEN total_ttc ELSE 0 END) AS sales
       FROM documents WHERE ${sqlWhere} GROUP BY month ORDER BY month`, params))
    .map((m) => ({ month: m.month, purchases: fromCents(m.purchases), sales: fromCents(m.sales) }));

  const byCategory = (await db.query(`SELECT COALESCE(NULLIF(category, ''), 'Sans catégorie') AS category, SUM(total_ttc) AS total, COUNT(*) AS count
       FROM documents WHERE ${sqlWhere} AND kind = 'purchase' GROUP BY 1 ORDER BY total DESC`, params))
    .map((c) => ({ category: c.category, total: fromCents(c.total), count: c.count }));

  const topSuppliers = (await db.query(`SELECT party_name AS name, SUM(total_ttc) AS total, COUNT(*) AS count
       FROM documents WHERE ${sqlWhere} AND kind = 'purchase' GROUP BY party_name ORDER BY total DESC LIMIT 5`, params))
    .map((s) => ({ name: s.name, total: fromCents(s.total), count: s.count }));

  // Modules supplémentaires du tableau de bord ----------------------------------
  const dWhere = ['d.company_id = @companyId', "d.doc_type != 'quote'", "d.kind = 'sale'"];
  if (from) dWhere.push('d.date >= @from');
  if (to) dWhere.push('d.date <= @to');
  const saleWhere = dWhere.join(' AND ');

  // Meilleures ventes : produits / services les plus vendus (par désignation).
  const topProducts = (await db.query(`SELECT (array_agg(l.description ORDER BY l.total_ht DESC, l.id))[1] AS name, SUM(l.quantity) AS quantity, SUM(l.total_ht) AS total,
         COUNT(DISTINCT d.id) AS count
       FROM document_lines l JOIN documents d ON d.id = l.document_id
       WHERE ${saleWhere} GROUP BY lower(trim(l.description)) ORDER BY total DESC LIMIT 8`, params))
    .map((p) => ({ name: p.name, quantity: Number(p.quantity), total: fromCents(p.total), count: p.count }));

  // Produits en forte hausse : comparaison avec la période précédente de même durée.
  let trending = [];
  const prev = previousPeriod(from, to);
  if (prev) {
    const rows = await db.query(`SELECT (array_agg(l.description ORDER BY l.total_ht DESC, l.id))[1] AS name,
         SUM(CASE WHEN d.date >= @from AND d.date <= @to THEN l.total_ht ELSE 0 END) AS cur,
         SUM(CASE WHEN d.date >= @pfrom AND d.date <= @pto THEN l.total_ht ELSE 0 END) AS prev
       FROM document_lines l JOIN documents d ON d.id = l.document_id
       WHERE d.company_id = @companyId AND d.doc_type != 'quote' AND d.kind = 'sale' AND d.date >= @pfrom AND d.date <= @to
       GROUP BY lower(trim(l.description))`, { ...params, pfrom: prev.from, pto: prev.to });
    trending = rows
      .map((r) => ({ name: r.name, current: fromCents(r.cur), previous: fromCents(r.prev) }))
      .filter((r) => r.current > r.previous)
      .map((r) => ({ ...r, growth: r.previous > 0 ? Math.round(((r.current - r.previous) / r.previous) * 100) : null }))
      .sort((a, b) => (b.current - b.previous) - (a.current - a.previous))
      .slice(0, 6);
  }

  const topClients = (await db.query(`SELECT d.party_name AS name, SUM(d.total_ttc) AS total, COUNT(*) AS count
       FROM documents d WHERE ${saleWhere} GROUP BY d.party_name ORDER BY total DESC LIMIT 6`, params))
    .map((c) => ({ name: c.name, total: fromCents(c.total), count: c.count }));

  const byPayment = (await db.query(`SELECT COALESCE(NULLIF(d.payment_method, ''), 'Non précisé') AS method, SUM(d.total_ttc) AS total, COUNT(*) AS count
       FROM documents d WHERE ${saleWhere} GROUP BY 1 ORDER BY total DESC`, params))
    .map((m) => ({ method: m.method, total: fromCents(m.total), count: m.count }));

  const act = await db.one(`SELECT COUNT(*) AS count, COUNT(DISTINCT d.party_name) AS clients, COALESCE(SUM(d.total_ttc), 0) AS total
       FROM documents d WHERE ${saleWhere}`, params);
  const activity = {
    sales_count: act.count || 0,
    clients: act.clients || 0,
    average: act.count ? fromCents(Math.round(act.total / act.count)) : 0,
  };

  // Ventes réparties selon les valeurs des variables personnalisées (ex. type de client).
  const byField = (await db.query(`SELECT cv.key AS field, cv.value AS value, SUM(d.total_ttc) AS total, COUNT(*) AS count
       FROM documents d, jsonb_each_text(d.custom_values) cv
       WHERE ${saleWhere} AND cv.value <> '' GROUP BY cv.key, cv.value ORDER BY total DESC`, params))
    .map((r) => ({ field_id: Number(r.field), value: r.value, total: fromCents(r.total), count: r.count }));

  // Points d'attention (indépendants de la période).
  const today = new Date().toISOString().slice(0, 10);
  const todo = (await db.one(`SELECT
         SUM(CASE WHEN kind = 'purchase' AND NOT EXISTS (SELECT 1 FROM attachments a WHERE a.document_id = d.id) THEN 1 ELSE 0 END) AS missing,
         SUM(CASE WHEN kind = 'sale' AND status = 'unpaid' AND due_date < @today THEN 1 ELSE 0 END) AS overdue_count,
         SUM(CASE WHEN kind = 'sale' AND status = 'unpaid' AND due_date < @today THEN total_ttc ELSE 0 END) AS overdue_amount
       FROM documents d WHERE company_id = @companyId AND doc_type != 'quote'`, { companyId, today }));

  // Factures clients à encaisser, les plus urgentes d'abord (indépendant de la période).
  const receivables = (await db.query(`SELECT id, number, party_name, due_date, date, total_ttc
       FROM documents WHERE company_id = @companyId AND kind = 'sale' AND doc_type != 'quote' AND status = 'unpaid'
       ORDER BY COALESCE(due_date, date) LIMIT 6`, { companyId }))
    .map((r) => ({ ...r, total_ttc: fromCents(r.total_ttc), overdue: !!r.due_date && r.due_date < today }));

  return {
    period: { from: from || null, to: to || null },
    todo: {
      missing_attachments: todo.missing || 0,
      overdue_count: todo.overdue_count || 0,
      overdue_amount: fromCents(todo.overdue_amount || 0),
    },
    purchases,
    sales,
    balance: fromCents(Math.round((sales.total_ttc - purchases.total_ttc) * 100)),
    vat_due: fromCents(Math.round((sales.total_tva - purchases.total_tva) * 100)),
    monthly,
    by_category: byCategory,
    top_suppliers: topSuppliers,
    top_products: topProducts,
    trending,
    previous_period: prev,
    top_clients: topClients,
    by_payment: byPayment,
    activity,
    by_field: byField,
    receivables,
  };
}

const iso = (d) => d.toISOString().slice(0, 10);
const parse = (s) => new Date(`${s}T00:00:00Z`);

// Période précédente de même longueur : mois entiers → mêmes nombre de mois avant ; sinon même nombre de jours.
export function previousPeriod(from, to) {
  if (!from || !to) return null;
  const f = parse(from);
  const t = parse(to);
  const endOfMonth = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0));
  if (f.getUTCDate() === 1 && t.getTime() === endOfMonth.getTime()) {
    const months = (t.getUTCFullYear() - f.getUTCFullYear()) * 12 + t.getUTCMonth() - f.getUTCMonth() + 1;
    return {
      from: iso(new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth() - months, 1))),
      to: iso(new Date(Date.UTC(f.getUTCFullYear(), f.getUTCMonth(), 0))),
    };
  }
  const days = Math.round((t - f) / 86400000) + 1;
  return { from: iso(new Date(f.getTime() - days * 86400000)), to: iso(new Date(f.getTime() - 86400000)) };
}
