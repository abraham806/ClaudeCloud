import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { assertOwner, assertWriter } from './errors.js';

export function signToken(user) {
  return jwt.sign({ sub: user.id, company_id: user.company_id, role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  });
}

// Vérifie le jeton puis relit l'utilisateur en base : un compte supprimé perd l'accès immédiatement,
// et un changement de rôle est pris en compte sans attendre l'expiration du jeton.
export function createRequireAuth(db) {
  return async (req, res, next) => {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Authentification requise' });
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      return res.status(401).json({ error: 'Session expirée, veuillez vous reconnecter' });
    }
    const user = await db.one('SELECT id, company_id, role FROM users WHERE id = $1', [Number(payload.sub) || 0]);
    if (!user) return res.status(401).json({ error: 'Session expirée, veuillez vous reconnecter' });
    req.user = user;
    next();
  };
}

export function requireWriter(req, _res, next) {
  assertWriter(req.user);
  next();
}

export function requireOwner(req, _res, next) {
  assertOwner(req.user);
  next();
}
