import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { requireWriter } from '../auth.js';
import { config } from '../config.js';
import { httpError } from '../errors.js';
import { bulkSchema, documentSchema, isDbId, listQuerySchema, parse, statusSchema } from '../validation.js';
import {
  ALLOWED_MIME, addAttachments, bulkUpdate, convertQuote, createDocument, deleteAttachment, deleteDocument,
  documentExists, findAttachment, getDocument, listAttachments, listDocuments, setStatus, updateDocument,
} from '../services/documents.js';
import { getCompany } from '../services/company.js';
import { renderDocumentPdf } from '../services/pdf.js';

const MAX_FILES = 10;
// Plafond par envoi (tous fichiers confondus) : la mémoire du serveur reste maîtrisée.
const MAX_TOTAL_BYTES = Math.max(config.maxUploadBytes, 30 * 1024 * 1024);

function notFound(res) {
  return res.status(404).json({ error: 'Document introuvable' });
}

export function documentRoutes(db, storage) {
  const r = Router();

  // Fichiers gardés en mémoire puis envoyés au stockage (disque local ou Vercel Blob).
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: config.maxUploadBytes, files: MAX_FILES, fields: 10, fieldSize: 1024 },
    fileFilter: (_req, file, cb) => {
      if (ALLOWED_MIME.has(file.mimetype)) return cb(null, true);
      cb(httpError(400, 'Format non accepté (PDF, JPG, PNG, WEBP ou HEIC)'));
    },
  });

  // Identifiants numériques dans les bornes d'un entier Postgres.
  r.param('id', (req, res, next, value) => (isDbId(value) ? next() : notFound(res)));
  r.param('attachmentId', (req, res, next, value) => (isDbId(value) ? next() : notFound(res)));
  const id = (req) => Number(req.params.id);

  const removeFiles = (files) => Promise.all(files.map((f) => storage.remove(f).catch(() => {})));

  r.get('/', async (req, res) => {
    res.json(await listDocuments(db, req.user.company_id, parse(listQuerySchema, req.query)));
  });

  r.get('/attachments', async (req, res) => {
    res.json(await listAttachments(db, req.user.company_id));
  });

  // Actions groupées : marquer payé / non payé, changer la catégorie, supprimer.
  r.post('/bulk', requireWriter, async (req, res) => {
    const { count, files } = await bulkUpdate(db, req.user.company_id, parse(bulkSchema, req.body));
    await removeFiles(files);
    res.json({ count });
  });

  r.post('/', requireWriter, async (req, res) => {
    res.status(201).json(await createDocument(db, req.user, parse(documentSchema, req.body)));
  });

  r.get('/:id', async (req, res) => {
    const doc = await getDocument(db, req.user.company_id, id(req));
    return doc ? res.json(doc) : notFound(res);
  });

  r.put('/:id', requireWriter, async (req, res) => {
    const doc = await updateDocument(db, req.user, id(req), parse(documentSchema, req.body));
    return doc ? res.json(doc) : notFound(res);
  });

  r.delete('/:id', requireWriter, async (req, res) => {
    const files = await deleteDocument(db, req.user.company_id, id(req));
    if (!files) return notFound(res);
    await removeFiles(files);
    res.status(204).end();
  });

  r.patch('/:id/status', requireWriter, async (req, res) => {
    const { status } = parse(statusSchema, req.body);
    if (!(await setStatus(db, req.user.company_id, [id(req)], status))) return notFound(res);
    res.json(await getDocument(db, req.user.company_id, id(req)));
  });

  r.post('/:id/convert', requireWriter, async (req, res) => {
    const doc = await convertQuote(db, req.user, id(req));
    if (!doc) return res.status(400).json({ error: 'Seul un devis peut être transformé en facture' });
    res.status(201).json(doc);
  });

  // Facture / reçu / devis imprimable.
  r.get('/:id/pdf', async (req, res) => {
    const doc = await getDocument(db, req.user.company_id, id(req));
    if (!doc) return notFound(res);
    const company = await getCompany(db, req.user.company_id);
    const filename = `${(doc.number || `document-${doc.id}`).replace(/[^\w.-]/g, '_')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `${req.query.download ? 'attachment' : 'inline'}; filename="${filename}"`);
    renderDocumentPdf(doc, company, res);
  });

  // Justificatifs (photo du ticket, PDF de la facture fournisseur...).
  r.post('/:id/attachments', requireWriter, async (req, res, next) => {
    if (!(await documentExists(db, req.user.company_id, id(req)))) return notFound(res);
    upload.array('files', MAX_FILES)(req, res, async (err) => {
      if (err) {
        const message = err.code === 'LIMIT_FILE_SIZE'
          ? `Fichier trop lourd (${Math.round(config.maxUploadBytes / 1024 / 1024)} Mo maximum)`
          : err.code === 'LIMIT_FILE_COUNT' ? `${MAX_FILES} fichiers maximum par envoi` : err.message;
        return next(httpError(err.status || 400, message));
      }
      const files = req.files || [];
      if (files.reduce((s, f) => s + f.size, 0) > MAX_TOTAL_BYTES) {
        return next(httpError(413, `Envoi trop lourd (${Math.round(MAX_TOTAL_BYTES / 1024 / 1024)} Mo maximum au total)`));
      }
      // Tous les fichiers sont stockés, puis enregistrés ensemble ; en cas d'échec, rien ne reste à moitié.
      const stored = [];
      try {
        for (const f of files) {
          const key = `${crypto.randomUUID()}${path.extname(f.originalname).toLowerCase().slice(0, 10)}`;
          stored.push({ stored: await storage.put(key, f.buffer, f.mimetype), name: f.originalname, type: f.mimetype, size: f.size });
        }
        res.status(201).json(await addAttachments(db, req.user.company_id, id(req), stored));
      } catch (e) {
        await removeFiles(stored.map((s) => s.stored));
        next(e);
      }
    });
  });

  r.get('/:id/attachments/:attachmentId', async (req, res) => {
    const att = await findAttachment(db, req.user.company_id, id(req), Number(req.params.attachmentId));
    const data = att && (await storage.get(att.stored_name));
    if (!data) return res.status(404).json({ error: 'Fichier introuvable' });
    res.setHeader('Content-Type', att.mime_type);
    res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(att.original_name)}`);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    // Un fichier envoyé par un utilisateur ne doit jamais être interprété comme une page du site.
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', 'sandbox');
    res.send(data);
  });

  r.delete('/:id/attachments/:attachmentId', requireWriter, async (req, res) => {
    const att = await findAttachment(db, req.user.company_id, id(req), Number(req.params.attachmentId));
    if (!att) return res.status(404).json({ error: 'Fichier introuvable' });
    await deleteAttachment(db, att.id);
    await removeFiles([att.stored_name]);
    res.status(204).end();
  });

  return r;
}
