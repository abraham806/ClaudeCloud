import { Router } from 'express';
import { requireOwner } from '../auth.js';
import { isDbId, memberSchema, parse } from '../validation.js';
import { createMember, deleteMember, listUsers } from '../services/accounts.js';
import { passwords } from './auth.js';

// Équipe : le propriétaire peut ajouter un collaborateur (saisie) ou son comptable (lecture seule).
export function userRoutes(db) {
  const r = Router();

  r.get('/', async (req, res) => {
    res.json(await listUsers(db, req.user.company_id));
  });

  r.post('/', requireOwner, async (req, res) => {
    res.status(201).json(await createMember(db, req.user.company_id, parse(memberSchema, req.body), passwords));
  });

  r.delete('/:id', requireOwner, async (req, res) => {
    if (!isDbId(req.params.id)) return res.status(404).json({ error: 'Utilisateur introuvable' });
    await deleteMember(db, req.user.company_id, req.user.id, Number(req.params.id));
    res.status(204).end();
  });

  return r;
}
