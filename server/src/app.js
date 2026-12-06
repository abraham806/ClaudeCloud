import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { createRequireAuth } from './auth.js';
import { authRoutes } from './routes/auth.js';
import { companyRoutes } from './routes/company.js';
import { documentRoutes } from './routes/documents.js';
import { reportRoutes } from './routes/reports.js';
import { userRoutes } from './routes/users.js';
import { fieldRoutes } from './routes/fields.js';

export function createApp(db, storage) {
  const app = express();
  app.use(cors({ origin: config.corsOrigin, exposedHeaders: ['Content-Disposition'] }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => res.json({ ok: true }));
  const requireAuth = createRequireAuth(db);
  app.use('/api/auth', authRoutes(db, requireAuth));
  app.use('/api/company', requireAuth, companyRoutes(db));
  app.use('/api/documents', requireAuth, documentRoutes(db, storage));
  app.use('/api/reports', requireAuth, reportRoutes(db));
  app.use('/api/users', requireAuth, userRoutes(db));
  app.use('/api/fields', requireAuth, fieldRoutes(db));

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Route inconnue' }));

  // En production, le même serveur sert l'application web compilée (web/dist).
  if (!config.onVercel && config.webDist && fs.existsSync(path.join(config.webDist, 'index.html'))) {
    app.use(express.static(config.webDist, { index: false, maxAge: '1h' }));
    // Routes de l'application (pas les fichiers manquants) → index.html.
    app.get(/^(?!\/api)(?!.*\.\w+$).*/, (_req, res) => res.sendFile(path.join(config.webDist, 'index.html')));
  }

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    const status = err.status || (err.code === 'LIMIT_FILE_SIZE' ? 413 : 500);
    if (status >= 500) console.error(err);
    res.status(status).json({ error: status >= 500 ? 'Erreur interne du serveur' : err.message, details: err.details });
  });

  return app;
}
