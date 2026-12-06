import { Router } from 'express';
import { exportSchema, periodSchema, parse } from '../validation.js';
import { getStats } from '../services/stats.js';
import { EXPORT_FORMATS } from '../services/excel.js';
import { exportWorkbook, listExportHistory } from '../services/reports.js';

export function reportRoutes(db) {
  const r = Router();

  r.get('/stats', async (req, res) => {
    res.json(await getStats(db, req.user.company_id, parse(periodSchema, req.query)));
  });

  r.get('/export/formats', (_req, res) => {
    res.json(Object.entries(EXPORT_FORMATS).map(([id, f]) => ({ id, label: f.label })));
  });

  r.get('/export/history', async (req, res) => {
    res.json(await listExportHistory(db, req.user.company_id));
  });

  // Fichier Excel à transmettre au comptable.
  r.get('/export', async (req, res) => {
    const { buffer, filename } = await exportWorkbook(db, req.user, parse(exportSchema, req.query));
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(Buffer.from(buffer));
  });

  return r;
}
