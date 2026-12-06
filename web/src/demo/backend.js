// Version de démonstration (GitHub Pages) : l'API tourne entièrement dans le navigateur.
// On réutilise le schéma, la validation et les services du serveur, sur une base
// PGlite (Postgres en WebAssembly) enregistrée dans l'IndexedDB du navigateur.
// Les données ne quittent pas l'appareil.
import { PGlite } from '@electric-sql/pglite';
import { SCHEMA, toNumber, wrap } from '../../../server/src/sql.js';
import {
  bulkSchema, companySchema, documentSchema, dashboardSchema, exportSchema, fieldOrderSchema, fieldSchema, lineColumnsSchema,
  listQuerySchema, loginSchema, MAX_ID, memberSchema, parse, passwordSchema, periodSchema, registerSchema, statusSchema,
} from '../../../server/src/validation.js';
import { assertOwner, assertWriter, httpError as fail } from '../../../server/src/errors.js';
import { createField, deleteField, listFields, reorderFields, updateField } from '../../../server/src/services/fields.js';
import {
  ALLOWED_MIME, addAttachments, bulkUpdate, convertQuote, createDocument, deleteAttachment, deleteDocument,
  documentExists, findAttachment, getDocument, listAttachments, listDocuments, listParties, setStatus, updateDocument,
} from '../../../server/src/services/documents.js';
import {
  authenticate, changePassword, createMember, deleteMember, getAccount, listUsers, publicUser, registerAccount,
} from '../../../server/src/services/accounts.js';
import { getCompany, listCategories, setDashboard, setLineColumns, updateCompany } from '../../../server/src/services/company.js';
import { exportWorkbook, listExportHistory } from '../../../server/src/services/reports.js';
import { getStats } from '../../../server/src/services/stats.js';
import { EXPORT_FORMATS } from '../../../server/src/services/excel.js';
import { createDocumentPdf } from '../../../server/src/services/pdf.js';
import { registerStdFonts } from 'pdfkit';
import { toBytes } from 'pdfkit/output';
import Helvetica from 'pdfkit/standard-fonts/Helvetica';
import HelveticaBold from 'pdfkit/standard-fonts/HelveticaBold';
import { seedDemo } from './seed.js';
import { exportDb, importDb } from './backup.js';
import { fetchRemote } from './github.js';

registerStdFonts(Helvetica, HelveticaBold);

let dbPromise;
function getDb() {
  dbPromise ??= (async () => {
    const lite = new PGlite('idb://facturo-demo', { parsers: { 20: toNumber, 1700: toNumber } });
    await lite.exec(`${SCHEMA}
      CREATE TABLE IF NOT EXISTS demo_files (key TEXT PRIMARY KEY, data BYTEA NOT NULL);
      CREATE TABLE IF NOT EXISTS demo_meta (key TEXT PRIMARY KEY, value TEXT);`);
    // Demande au navigateur de ne pas effacer ces données quand l'espace manque.
    navigator.storage?.persist?.().catch(() => {});
    const db = {
      ...wrap((text, values) => lite.query(text, values)),
      tx: (fn) => lite.transaction((t) => fn(wrap((text, values) => t.query(text, values)))),
      // Force l'écriture dans IndexedDB (sinon une fermeture rapide de l'onglet peut perdre la saisie).
      sync: () => lite.syncToFs(),
    };
    await pullFromGithub(db).catch((e) => console.warn('Sauvegarde GitHub non chargée :', e.message));
    return db;
  })();
  return dbPromise;
}

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

// Mots de passe : PBKDF2 avec sel (les sauvegardes peuvent être publiées dans le dépôt GitHub).
async function hash(password, saltHex) {
  const salt = saltHex ? Uint8Array.from(saltHex.match(/../g), (h) => parseInt(h, 16)) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 210000 }, key, 256);
  return `pbkdf2$${hex(salt)}$${hex(bits)}`;
}

async function verify(password, stored) {
  // Email inconnu : on calcule quand même un hash pour que la réponse prenne le même temps.
  if (!stored) {
    await hash(password);
    return false;
  }
  if (stored.startsWith('pbkdf2$')) return (await hash(password, stored.split('$')[1])) === stored;
  // Anciens comptes de la démo (SHA-256 simple).
  return stored === hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`facturo-demo:${password}`)));
}

// --- Sauvegarde GitHub ---------------------------------------------------------
const meta = {
  get: async (db, key) => (await db.one('SELECT value FROM demo_meta WHERE key = $1', [key]))?.value ?? null,
  set: (db, key, value) => db.run(
    'INSERT INTO demo_meta (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value',
    [key, value],
  ),
};

// Au démarrage : charge la sauvegarde du dépôt si ce navigateur n'a pas de données,
// ou si elle est plus récente et qu'aucune modification locale n'attend d'être envoyée.
async function pullFromGithub(db, { force = false } = {}) {
  const remote = await fetchRemote();
  if (!remote?.saved_at) return false;
  const [synced, dirty, local] = await Promise.all([
    meta.get(db, 'synced_at'), meta.get(db, 'dirty'), db.one('SELECT COUNT(*) AS n FROM companies'),
  ]);
  const empty = Number(local.n) === 0;
  const newer = !synced || remote.saved_at > synced;
  if (force || (empty && !synced) || (newer && dirty !== '1')) {
    await importDb(db, remote);
    await meta.set(db, 'synced_at', remote.saved_at);
    await meta.set(db, 'dirty', '0');
    await db.run("DELETE FROM demo_meta WHERE key = 'remote_newer'");
    await db.sync();
    return true;
  }
  if (newer) await meta.set(db, 'remote_newer', remote.saved_at);
  return false;
}

const passwords = { hash: (p) => hash(p), verify };
const token = (u) => `demo.${u.id}`;

async function currentUser(db, headers) {
  const m = /^Bearer demo\.(\d+)$/.exec(headers.get('authorization') || '');
  const user = m && (await db.one('SELECT * FROM users WHERE id = $1', [Number(m[1])]));
  if (!user) throw fail(401, 'Session expirée, veuillez vous reconnecter');
  return { id: user.id, company_id: user.company_id, role: user.role };
}

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json' } });
const file = (data, type) => new Response(new Blob([data].flat(), { type }), { status: 200, headers: { 'content-type': type } });

// [méthode, chemin, besoin d'être connecté, traitement]
const ROUTES = [
  ['GET', '/health', false, async () => json({ ok: true, demo: true })],

  ['POST', '/auth/register', false, async ({ db, body }) => {
    const user = await registerAccount(db, parse(registerSchema, body), passwords);
    return json({ token: token(user), user: publicUser(user) }, 201);
  }],
  ['POST', '/auth/login', false, async ({ db, body }) => {
    const user = await authenticate(db, parse(loginSchema, body), passwords);
    return json({ token: token(user), user: publicUser(user) });
  }],
  ['GET', '/auth/me', true, async ({ db, user }) => json(await getAccount(db, user.id))],
  ['PUT', '/auth/password', true, async ({ db, user, body }) => {
    await changePassword(db, user.id, parse(passwordSchema, body), passwords);
    return noContent();
  }],

  ['GET', '/company', true, async ({ db, user }) => json(await getCompany(db, user.company_id))],
  ['PUT', '/company', true, async ({ db, user, body }) => {
    assertOwner(user);
    return json(await updateCompany(db, user.company_id, parse(companySchema, body)));
  }],
  ['PUT', '/company/dashboard', true, async ({ db, user, body }) => {
    assertOwner(user);
    return json(await setDashboard(db, user.company_id, parse(dashboardSchema, body)));
  }],
  ['PUT', '/company/line-columns', true, async ({ db, user, body }) => {
    assertOwner(user);
    return json(await setLineColumns(db, user.company_id, parse(lineColumnsSchema, body).columns));
  }],
  ['GET', '/company/categories', true, async ({ db, user }) => json(await listCategories(db, user.company_id))],
  ['GET', '/company/parties', true, async ({ db, user, query }) => {
    const kind = ['purchase', 'sale'].includes(query.get('kind')) ? query.get('kind') : undefined;
    return json(await listParties(db, user.company_id, kind));
  }],

  ['GET', '/users', true, async ({ db, user }) => json(await listUsers(db, user.company_id))],
  ['POST', '/users', true, async ({ db, user, body }) => {
    assertOwner(user);
    return json(await createMember(db, user.company_id, parse(memberSchema, body), passwords), 201);
  }],
  ['DELETE', '/users/:id', true, async ({ db, user, params }) => {
    assertOwner(user);
    await deleteMember(db, user.company_id, user.id, params.id);
    return noContent();
  }],

  ['GET', '/fields', true, async ({ db, user }) => json(await listFields(db, user.company_id))],
  ['POST', '/fields', true, async ({ db, user, body }) => {
    assertOwner(user);
    return json(await createField(db, user.company_id, parse(fieldSchema, body)), 201);
  }],
  ['PUT', '/fields/order', true, async ({ db, user, body }) => {
    assertOwner(user);
    return json(await reorderFields(db, user.company_id, parse(fieldOrderSchema, body).ids));
  }],
  ['PUT', '/fields/:id', true, async ({ db, user, params, body }) => {
    assertOwner(user);
    const field = await updateField(db, user.company_id, params.id, parse(fieldSchema, body));
    if (!field) throw fail(404, 'Variable introuvable');
    return json(field);
  }],
  ['DELETE', '/fields/:id', true, async ({ db, user, params }) => {
    assertOwner(user);
    if (!(await deleteField(db, user.company_id, params.id))) throw fail(404, 'Variable introuvable');
    return noContent();
  }],

  ['GET', '/documents', true, async ({ db, user, query }) =>
    json(await listDocuments(db, user.company_id, parse(listQuerySchema, Object.fromEntries(query))))],
  ['GET', '/documents/attachments', true, async ({ db, user }) => json(await listAttachments(db, user.company_id))],
  ['POST', '/documents/bulk', true, async ({ db, user, body }) => {
    assertWriter(user);
    const { count, files } = await bulkUpdate(db, user.company_id, parse(bulkSchema, body));
    await removeFiles(db, files);
    return json({ count });
  }],
  ['POST', '/documents', true, async ({ db, user, body }) => {
    assertWriter(user);
    return json(await createDocument(db, user, parse(documentSchema, body)), 201);
  }],
  ['GET', '/documents/:id', true, async ({ db, user, params }) => json(await found(getDocument(db, user.company_id, params.id)))],
  ['PUT', '/documents/:id', true, async ({ db, user, params, body }) => {
    assertWriter(user);
    return json(await found(updateDocument(db, user, params.id, parse(documentSchema, body))));
  }],
  ['DELETE', '/documents/:id', true, async ({ db, user, params }) => {
    assertWriter(user);
    await removeFiles(db, await found(deleteDocument(db, user.company_id, params.id)));
    return noContent();
  }],
  ['PATCH', '/documents/:id/status', true, async ({ db, user, params, body }) => {
    assertWriter(user);
    const { status } = parse(statusSchema, body);
    if (!(await setStatus(db, user.company_id, [params.id], status))) throw fail(404, 'Document introuvable');
    return json(await getDocument(db, user.company_id, params.id));
  }],
  ['POST', '/documents/:id/convert', true, async ({ db, user, params }) => {
    assertWriter(user);
    const doc = await convertQuote(db, user, params.id);
    if (!doc) throw fail(400, 'Seul un devis peut être transformé en facture');
    return json(doc, 201);
  }],
  ['GET', '/documents/:id/pdf', true, async ({ db, user, params }) => {
    const doc = await found(getDocument(db, user.company_id, params.id));
    const pdf = createDocumentPdf(doc, await getCompany(db, user.company_id));
    const bytes = toBytes(pdf);
    pdf.end();
    return file(await bytes, 'application/pdf');
  }],
  ['POST', '/documents/:id/attachments', true, async ({ db, user, params, form }) => {
    assertWriter(user);
    if (!(await documentExists(db, user.company_id, params.id))) throw fail(404, 'Document introuvable');
    const files = form?.getAll('files') || [];
    if (files.some((f) => !ALLOWED_MIME.has(f.type))) throw fail(400, 'Format non accepté (PDF, JPG, PNG, WEBP ou HEIC)');
    const stored = [];
    try {
      for (const f of files) {
        const key = crypto.randomUUID();
        await db.run('INSERT INTO demo_files (key, data) VALUES ($1, $2)', [key, new Uint8Array(await f.arrayBuffer())]);
        stored.push({ stored: key, name: f.name, type: f.type, size: f.size });
      }
      return json(await addAttachments(db, user.company_id, params.id, stored), 201);
    } catch (e) {
      await removeFiles(db, stored.map((s) => s.stored));
      throw e;
    }
  }],
  ['GET', '/documents/:id/attachments/:aid', true, async ({ db, user, params }) => {
    const att = await findAttachment(db, user.company_id, params.id, params.aid);
    const data = att && (await db.one('SELECT data FROM demo_files WHERE key = $1', [att.stored_name]));
    if (!data) throw fail(404, 'Fichier introuvable');
    return file(data.data, att.mime_type);
  }],
  ['DELETE', '/documents/:id/attachments/:aid', true, async ({ db, user, params }) => {
    assertWriter(user);
    const att = await findAttachment(db, user.company_id, params.id, params.aid);
    if (!att) throw fail(404, 'Fichier introuvable');
    await deleteAttachment(db, att.id);
    await removeFiles(db, [att.stored_name]);
    return noContent();
  }],

  ['GET', '/reports/stats', true, async ({ db, user, query }) =>
    json(await getStats(db, user.company_id, parse(periodSchema, Object.fromEntries(query))))],
  ['GET', '/reports/export/formats', true, async () =>
    json(Object.entries(EXPORT_FORMATS).map(([id, f]) => ({ id, label: f.label })))],
  ['GET', '/reports/export/history', true, async ({ db, user }) => json(await listExportHistory(db, user.company_id))],
  ['GET', '/reports/export', true, async ({ db, user, query }) => {
    const { buffer } = await exportWorkbook(db, user, parse(exportSchema, Object.fromEntries(query)));
    return file(buffer, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }],

  // Propre à la démo : sauvegarde complète, restauration, état de la synchronisation GitHub.
  // Nouvel appareil : récupère la sauvegarde avant de se connecter (seulement si ce navigateur est vide).
  ['POST', '/demo/pull', false, async ({ db }) => {
    const { n } = await db.one('SELECT COUNT(*) AS n FROM companies');
    if (Number(n) > 0) throw fail(409, 'Ce navigateur contient déjà des données : connectez-vous puis utilisez Paramètres → Sauvegarde.');
    if (!(await pullFromGithub(db, { force: true }))) throw fail(404, 'Aucune sauvegarde trouvée dans le dépôt.');
    return json({ ok: true });
  }],
  // La sauvegarde contient les comptes (mots de passe hachés) : réservée au propriétaire.
  ['GET', '/demo/backup', true, async ({ db, user }) => {
    assertOwner(user);
    return json(await exportDb(db));
  }],
  ['POST', '/demo/restore', true, async ({ db, user, body }) => {
    assertOwner(user);
    await importDb(db, body);
    await markSynced(db, body.saved_at || new Date().toISOString());
    return noContent();
  }],
  ['GET', '/demo/sync', true, async ({ db }) => json({
    synced_at: await meta.get(db, 'synced_at'),
    dirty: (await meta.get(db, 'dirty')) === '1',
    remote_newer: await meta.get(db, 'remote_newer'),
  })],
  ['POST', '/demo/synced', true, async ({ db, body }) => {
    await markSynced(db, String(body.saved_at));
    return json({ ok: true });
  }],

  // Propre à la démo : données d'exemple et remise à zéro.
  ['POST', '/demo/seed', true, async ({ db, user }) => {
    assertWriter(user);
    // Une seule transaction pour tout l'échantillon : beaucoup plus rapide dans le navigateur.
    const count = await db.tx((q) => seedDemo({ ...q, tx: (fn) => fn(q) }, user, createDocument));
    return json({ count });
  }],
  ['POST', '/demo/reset', true, async ({ db, user }) => {
    assertOwner(user);
    const files = await db.tx(async (q) => {
      const rows = await q.query('SELECT stored_name FROM attachments WHERE company_id = $1', [user.company_id]);
      await q.run('DELETE FROM companies WHERE id = $1', [user.company_id]);
      return rows.map((f) => f.stored_name);
    });
    await removeFiles(db, files);
    return noContent();
  }],
].map(([method, path, auth, handler]) => {
  const names = [];
  const pattern = new RegExp(`^${path.replace(/:(\w+)/g, (_, n) => { names.push(n); return '(\\d{1,10})'; })}$`);
  return { method, pattern, names, auth, handler };
});

const noContent = () => new Response(null, { status: 204 });

// Résultat attendu, sinon 404 « Document introuvable ».
async function found(promise) {
  const value = await promise;
  if (!value) throw fail(404, 'Document introuvable');
  return value;
}

async function markSynced(db, savedAt) {
  await meta.set(db, 'synced_at', savedAt);
  await meta.set(db, 'dirty', '0');
  await db.run("DELETE FROM demo_meta WHERE key = 'remote_newer'");
}

async function removeFiles(db, keys) {
  if (keys.length) await db.run('DELETE FROM demo_files WHERE key = ANY($1::text[])', [keys]);
}

// Équivalent de fetch() pour l'API de démonstration.
export async function handle(path, init = {}, headers = new Headers()) {
  const url = new URL(path, 'http://demo');
  const method = (init.method || 'GET').toUpperCase();
  let params = null;
  const route = ROUTES.find((r) => {
    if (r.method !== method) return false;
    const m = r.pattern.exec(url.pathname);
    if (m) params = Object.fromEntries(r.names.map((n, i) => [n, Number(m[i + 1])]));
    // Identifiant hors des bornes d'un entier Postgres : introuvable plutôt qu'une erreur de base.
    return Boolean(m) && Object.values(params).every((v) => v <= MAX_ID);
  });
  try {
    if (!route) throw fail(404, 'Route inconnue');
    const db = await getDb();
    const ctx = {
      db,
      params,
      query: url.searchParams,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
      form: init.body instanceof FormData ? init.body : undefined,
      user: route.auth ? await currentUser(db, headers) : null,
    };
    const res = await route.handler(ctx);
    if (method !== 'GET') {
      // Toute modification (hors synchronisation elle-même) devra être renvoyée sur GitHub.
      if (res.ok && !['/auth/login', '/demo/restore', '/demo/synced', '/demo/pull'].includes(url.pathname)) {
        await meta.set(db, 'dirty', '1');
        window.dispatchEvent(new CustomEvent('leukflow:changed'));
      }
      await db.sync();
    }
    return res;
  } catch (e) {
    if (!e.status) console.error(e);
    return json({ error: e.status ? e.message : 'Erreur interne' }, e.status || 500);
  }
}
