// Comptes : inscription, connexion, mot de passe. Partagé par le serveur et la démo ;
// le hachage est fourni par l'appelant (bcrypt côté serveur, PBKDF2 dans le navigateur).
import { httpError, isUniqueViolation } from '../errors.js';

export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, company_id: u.company_id });

const DUPLICATE = 'Un compte existe déjà avec cet email';

async function ensureFreeEmail(db, email) {
  if (await db.one('SELECT 1 FROM users WHERE email = $1', [email])) throw httpError(409, DUPLICATE);
}

// Deux inscriptions simultanées avec le même email : la seconde reçoit un 409, pas une erreur 500.
async function uniqueEmail(fn) {
  try {
    return await fn();
  } catch (e) {
    if (isUniqueViolation(e)) throw httpError(409, DUPLICATE);
    throw e;
  }
}

// Crée l'entreprise et son propriétaire. Valeurs par défaut : FCFA, TVA 18 %, SYSCOHADA (EUR : 20 %, PCG).
export async function registerAccount(db, input, { hash }) {
  await ensureFreeEmail(db, input.email);
  const passwordHash = await hash(input.password);
  const currency = input.currency || 'XOF';
  const eur = currency === 'EUR';
  return uniqueEmail(() => db.tx(async (q) => {
    const company = await q.one(
      'INSERT INTO companies (name, currency, default_vat, accounting_plan, email) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [input.company_name, currency, eur ? 20 : 18, eur ? 'pcg' : 'syscohada', input.email],
    );
    return q.one(
      "INSERT INTO users (company_id, email, name, password_hash, role) VALUES ($1, $2, $3, $4, 'owner') RETURNING *",
      [company.id, input.email, input.name, passwordHash],
    );
  }));
}

// `verify` est appelé même si l'email est inconnu (avec un hash nul) : même durée de réponse dans les deux cas.
export async function authenticate(db, { email, password }, { verify }) {
  const user = await db.one('SELECT * FROM users WHERE email = $1', [email]);
  const ok = await verify(password, user?.password_hash ?? null);
  if (!user || !ok) throw httpError(401, 'Email ou mot de passe incorrect');
  return user;
}

export async function getAccount(db, userId) {
  const user = await db.one('SELECT * FROM users WHERE id = $1', [userId]);
  if (!user) throw httpError(401, 'Utilisateur introuvable');
  const company = await db.one('SELECT * FROM companies WHERE id = $1', [user.company_id]);
  return { user: publicUser(user), company };
}

export async function changePassword(db, userId, input, { hash, verify }) {
  const user = await db.one('SELECT * FROM users WHERE id = $1', [userId]);
  if (!user || !(await verify(input.current_password, user.password_hash))) {
    throw httpError(400, 'Mot de passe actuel incorrect');
  }
  await db.run('UPDATE users SET password_hash = $1 WHERE id = $2', [await hash(input.new_password), user.id]);
}

// --- Équipe ---------------------------------------------------------------------

export function listUsers(db, companyId) {
  return db.query('SELECT id, name, email, role, created_at FROM users WHERE company_id = $1 ORDER BY id', [companyId]);
}

export async function createMember(db, companyId, input, { hash }) {
  await ensureFreeEmail(db, input.email);
  const passwordHash = await hash(input.password);
  return uniqueEmail(() => db.one(
    `INSERT INTO users (company_id, email, name, password_hash, role) VALUES ($1, $2, $3, $4, $5)
     RETURNING id, name, email, role, created_at`,
    [companyId, input.email, input.name, passwordHash, input.role],
  ));
}

export async function deleteMember(db, companyId, actorId, id) {
  if (id === actorId) throw httpError(400, 'Vous ne pouvez pas supprimer votre propre compte');
  const { count } = await db.run("DELETE FROM users WHERE id = $1 AND company_id = $2 AND role != 'owner'", [id, companyId]);
  if (!count) throw httpError(404, 'Utilisateur introuvable');
}
