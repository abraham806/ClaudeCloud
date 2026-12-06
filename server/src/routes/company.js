import { Router } from 'express';
import { requireOwner } from '../auth.js';
import { companySchema, dashboardSchema, lineColumnsSchema, parse } from '../validation.js';
import { listParties } from '../services/documents.js';
import { getCompany, listCategories, setDashboard, setLineColumns, updateCompany } from '../services/company.js';

export function companyRoutes(db) {
  const r = Router();

  r.get('/', async (req, res) => {
    res.json(await getCompany(db, req.user.company_id));
  });

  r.put('/', requireOwner, async (req, res) => {
    res.json(await updateCompany(db, req.user.company_id, parse(companySchema, req.body)));
  });

  // Colonnes personnalisées des lignes de facture.
  r.put('/line-columns', requireOwner, async (req, res) => {
    res.json(await setLineColumns(db, req.user.company_id, parse(lineColumnsSchema, req.body).columns));
  });

  // Modules du tableau de bord (choix du propriétaire, communs à l'entreprise).
  r.put('/dashboard', requireOwner, async (req, res) => {
    res.json(await setDashboard(db, req.user.company_id, parse(dashboardSchema, req.body)));
  });

  // Catégories déjà utilisées, pour l'auto-complétion.
  r.get('/categories', async (req, res) => {
    res.json(await listCategories(db, req.user.company_id));
  });

  r.get('/parties', async (req, res) => {
    const kind = ['purchase', 'sale'].includes(req.query.kind) ? req.query.kind : undefined;
    res.json(await listParties(db, req.user.company_id, kind));
  });

  return r;
}
