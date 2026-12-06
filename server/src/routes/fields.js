import { Router } from 'express';
import { requireOwner } from '../auth.js';
import { fieldOrderSchema, fieldSchema, isDbId, parse } from '../validation.js';
import { createField, deleteField, listFields, reorderFields, updateField } from '../services/fields.js';

// Variables personnalisées : tout le monde les lit, seul le propriétaire les gère.
export function fieldRoutes(db) {
  const r = Router();
  const notFound = (res) => res.status(404).json({ error: 'Variable introuvable' });

  r.param('id', (req, res, next, value) => (isDbId(value) ? next() : notFound(res)));

  r.get('/', async (req, res) => {
    res.json(await listFields(db, req.user.company_id));
  });

  r.post('/', requireOwner, async (req, res) => {
    res.status(201).json(await createField(db, req.user.company_id, parse(fieldSchema, req.body)));
  });

  r.put('/order', requireOwner, async (req, res) => {
    res.json(await reorderFields(db, req.user.company_id, parse(fieldOrderSchema, req.body).ids));
  });

  r.put('/:id', requireOwner, async (req, res) => {
    const field = await updateField(db, req.user.company_id, Number(req.params.id), parse(fieldSchema, req.body));
    return field ? res.json(field) : notFound(res);
  });

  r.delete('/:id', requireOwner, async (req, res) => {
    if (!(await deleteField(db, req.user.company_id, Number(req.params.id)))) return notFound(res);
    res.status(204).end();
  });

  return r;
}
