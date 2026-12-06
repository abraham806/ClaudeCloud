import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { signToken } from '../auth.js';
import { loginSchema, passwordSchema, registerSchema, parse } from '../validation.js';
import { authenticate, changePassword, getAccount, publicUser, registerAccount } from '../services/accounts.js';

// Hash de référence : la vérification prend le même temps, que l'email existe ou non.
const DUMMY_HASH = '$2b$10$8pifJmz42pGwy/oDeMlQbupXA1Xnvzcn4q7vOG.EnPmdshzbggOZG';
export const passwords = {
  hash: (password) => bcrypt.hash(password, 10),
  verify: (password, hash) => bcrypt.compare(password, hash ?? DUMMY_HASH).then((ok) => ok && Boolean(hash)),
};

export function authRoutes(db, requireAuth) {
  const r = Router();

  // Inscription : crée l'entreprise et son propriétaire.
  r.post('/register', async (req, res) => {
    const user = await registerAccount(db, parse(registerSchema, req.body), passwords);
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  });

  r.post('/login', async (req, res) => {
    const user = await authenticate(db, parse(loginSchema, req.body), passwords);
    res.json({ token: signToken(user), user: publicUser(user) });
  });

  r.get('/me', requireAuth, async (req, res) => {
    res.json(await getAccount(db, req.user.id));
  });

  r.put('/password', requireAuth, async (req, res) => {
    await changePassword(db, req.user.id, parse(passwordSchema, req.body), passwords);
    res.status(204).end();
  });

  return r;
}
