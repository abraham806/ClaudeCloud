import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ExcelJS from 'exceljs';
import request from 'supertest';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'facturo-test-'));
process.env.UPLOAD_DIR = path.join(tmp, 'uploads');

const { createDb } = await import('../src/db.js');
const { createStorage } = await import('../src/storage.js');
const { createApp } = await import('../src/app.js');

// TEST_DATABASE_URL permet de lancer les tests sur un vrai serveur Postgres.
const db = createDb({ url: process.env.TEST_DATABASE_URL });
after(() => db.close());
const app = createApp(db, createStorage({ uploadDir: process.env.UPLOAD_DIR }));
let token;
const auth = () => ({ Authorization: `Bearer ${token}` });

const binaryParser = (res, cb) => {
  const chunks = [];
  res.on('data', (c) => chunks.push(c));
  res.on('end', () => cb(null, Buffer.concat(chunks)));
};

before(async () => {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Awa', email: 'awa@example.com', password: 'motdepasse', company_name: 'Boutique Awa', currency: 'EUR',
  });
  assert.equal(res.status, 201);
  token = res.body.token;
});

test('refuse les requêtes non authentifiées', async () => {
  const res = await request(app).get('/api/documents');
  assert.equal(res.status, 401);
});

test('connexion', async () => {
  const ok = await request(app).post('/api/auth/login').send({ email: 'Awa@Example.com', password: 'motdepasse' });
  assert.equal(ok.status, 200);
  const ko = await request(app).post('/api/auth/login').send({ email: 'awa@example.com', password: 'mauvais' });
  assert.equal(ko.status, 401);
});

test('crée une vente numérotée avec calcul des totaux', async () => {
  const res = await request(app).post('/api/documents').set(auth()).send({
    kind: 'sale', doc_type: 'invoice', date: '2026-03-15', party_name: 'Client SARL',
    lines: [
      { description: 'Prestation', quantity: 2, unit_price: 100, vat_rate: 20 },
      { description: 'Fourniture', quantity: 3, unit_price: 9.99, vat_rate: 5.5 },
    ],
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.number, 'FAC-2026-0001');
  assert.equal(res.body.total_ht, 229.97);
  assert.equal(res.body.total_tva, 41.65); // 40 + 1.648 arrondi
  assert.equal(res.body.total_ttc, 271.62);

  const second = await request(app).post('/api/documents').set(auth()).send({
    kind: 'sale', doc_type: 'invoice', date: '2026-04-01', party_name: 'Autre client',
    lines: [{ description: 'X', quantity: 1, unit_price: 10, vat_rate: 0 }],
  });
  assert.equal(second.body.number, 'FAC-2026-0002');
});

test('valide les entrées', async () => {
  const res = await request(app).post('/api/documents').set(auth()).send({ kind: 'sale', date: '15/03/2026', lines: [] });
  assert.equal(res.status, 400);
  assert.match(res.body.error, /AAAA-MM-JJ/);
});

test('achat avec justificatif, stats, PDF et export Excel', async () => {
  const created = await request(app).post('/api/documents').set(auth()).send({
    kind: 'purchase', doc_type: 'receipt', number: 'T-889', date: '2026-03-20', party_name: 'Station Total',
    category: 'Carburant', payment_method: 'Carte',
    lines: [{ description: 'Gasoil', quantity: 1, unit_price: 50, vat_rate: 20 }],
  });
  assert.equal(created.status, 201);
  const id = created.body.id;

  const up = await request(app)
    .post(`/api/documents/${id}/attachments`).set(auth())
    .attach('files', Buffer.from('%PDF-1.4 test'), { filename: 'ticket.pdf', contentType: 'application/pdf' });
  assert.equal(up.status, 201);
  assert.equal(up.body.length, 1);

  const bad = await request(app)
    .post(`/api/documents/${id}/attachments`).set(auth())
    .attach('files', Buffer.from('x'), { filename: 'virus.exe', contentType: 'application/x-msdownload' });
  assert.equal(bad.status, 400);

  const file = await request(app).get(`/api/documents/${id}/attachments/${up.body[0].id}`).set(auth());
  assert.equal(file.status, 200);

  const stats = await request(app).get('/api/reports/stats?from=2026-03-01&to=2026-03-31').set(auth());
  assert.equal(stats.status, 200);
  assert.equal(stats.body.purchases.total_ttc, 60);
  assert.equal(stats.body.sales.total_ttc, 271.62);
  assert.equal(stats.body.by_category[0].category, 'Carburant');

  const pdf = await request(app).get(`/api/documents/${id}/pdf`).set(auth()).buffer().parse(binaryParser);
  assert.equal(pdf.status, 200);
  assert.equal(pdf.body.subarray(0, 4).toString(), '%PDF');

  for (const format of ['standard', 'ecritures']) {
    const xlsx = await request(app)
      .get(`/api/reports/export?from=2026-03-01&to=2026-03-31&format=${format}`).set(auth())
      .buffer().parse(binaryParser);
    assert.equal(xlsx.status, 200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsx.body);
    const sheet = wb.worksheets[0];
    if (format === 'standard') {
      assert.equal(sheet.rowCount, 3); // en-tête + 2 pièces de mars
    } else {
      // Écritures équilibrées : total débit = total crédit
      let debit = 0;
      let credit = 0;
      sheet.eachRow((row, n) => {
        if (n === 1) return;
        debit += Number(row.getCell(6).value || 0);
        credit += Number(row.getCell(7).value || 0);
      });
      assert.equal(Math.round(debit * 100), Math.round(credit * 100));
    }
  }
});

test("isole les données entre entreprises", async () => {
  const other = await request(app).post('/api/auth/register').send({
    name: 'Bob', email: 'bob@example.com', password: 'motdepasse', company_name: 'Bob SAS',
  });
  const list = await request(app).get('/api/documents').set({ Authorization: `Bearer ${other.body.token}` });
  assert.equal(list.body.total, 0);
  const mine = await request(app).get('/api/documents').set(auth());
  const foreign = await request(app)
    .get(`/api/documents/${mine.body.items[0].id}`).set({ Authorization: `Bearer ${other.body.token}` });
  assert.equal(foreign.status, 404);
});

test('devis → facture, statut, actions groupées, tiers, filtres', async () => {
  const quote = await request(app).post('/api/documents').set(auth()).send({
    kind: 'sale', doc_type: 'quote', date: '2026-05-02', party_name: 'Hôtel Teranga', party_address: 'Dakar',
    lines: [{ description: 'Étude', quantity: 1, unit_price: 500, vat_rate: 18 }],
  });
  assert.equal(quote.status, 201);
  assert.match(quote.body.number, /^DEV-2026-/);

  const badQuote = await request(app).post('/api/documents').set(auth()).send({
    kind: 'purchase', doc_type: 'quote', date: '2026-05-02', party_name: 'X',
    lines: [{ description: 'Y', quantity: 1, unit_price: 1 }],
  });
  assert.equal(badQuote.status, 400);

  // Un devis ne compte pas dans les statistiques
  const before = await request(app).get('/api/reports/stats?from=2026-05-01&to=2026-05-31').set(auth());
  assert.equal(before.body.sales.count, 0);

  const invoice = await request(app).post(`/api/documents/${quote.body.id}/convert`).set(auth());
  assert.equal(invoice.status, 201);
  assert.equal(invoice.body.doc_type, 'invoice');
  assert.equal(invoice.body.status, 'unpaid');
  assert.match(invoice.body.number, /^FAC-/);
  assert.equal(invoice.body.total_ttc, 590);

  const paid = await request(app).patch(`/api/documents/${invoice.body.id}/status`).set(auth()).send({ status: 'paid' });
  assert.equal(paid.body.status, 'paid');

  const overdue = await request(app).post('/api/documents').set(auth()).send({
    kind: 'sale', date: '2026-01-02', due_date: '2026-01-31', status: 'unpaid', party_name: 'Retard SA',
    lines: [{ description: 'Z', quantity: 1, unit_price: 100, vat_rate: 0 }],
  });
  assert.equal(overdue.body.overdue, true);
  const late = await request(app).get('/api/documents?overdue=1').set(auth());
  assert.equal(late.body.total, 1);
  const stats = await request(app).get('/api/reports/stats').set(auth());
  assert.equal(stats.body.todo.overdue_count, 1);

  const missing = await request(app).get('/api/documents?missing=1&kind=sale').set(auth());
  assert.ok(missing.body.total >= 1);

  const bulk = await request(app).post('/api/documents/bulk').set(auth())
    .send({ ids: [overdue.body.id, invoice.body.id], action: 'category', category: 'Hôtellerie' });
  assert.equal(bulk.body.count, 2);

  const parties = await request(app).get('/api/company/parties?kind=sale').set(auth());
  const teranga = parties.body.find((p) => p.name === 'Hôtel Teranga');
  assert.equal(teranga.address, 'Dakar');
  assert.equal(teranga.total, 590); // le devis n'est pas compté

  const del = await request(app).post('/api/documents/bulk').set(auth()).send({ ids: [overdue.body.id], action: 'delete' });
  assert.equal(del.body.count, 1);
});

test('équipe : comptable en lecture seule, historique des exports', async () => {
  const add = await request(app).post('/api/users').set(auth())
    .send({ name: 'Moussa', email: 'compta@example.com', password: 'motdepasse', role: 'accountant' });
  assert.equal(add.status, 201);
  const login = await request(app).post('/api/auth/login').send({ email: 'compta@example.com', password: 'motdepasse' });
  const acc = { Authorization: `Bearer ${login.body.token}` };
  const list = await request(app).get('/api/documents').set(acc);
  assert.equal(list.status, 200);
  const write = await request(app).post('/api/documents/bulk').set(acc).send({ ids: [1], action: 'paid' });
  assert.equal(write.status, 403);
  await request(app).get('/api/reports/export?format=ecritures').set(acc);
  const history = await request(app).get('/api/reports/export/history').set(auth());
  assert.ok(history.body.some((h) => h.user_name === 'Moussa'));
});

test('par défaut : FCFA, TVA 18 %, SYSCOHADA', async () => {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Fatou', email: 'fatou@example.sn', password: 'motdepasse', company_name: 'Fatou Couture',
  });
  const me = await request(app).get('/api/auth/me').set({ Authorization: `Bearer ${res.body.token}` });
  assert.equal(me.body.company.currency, 'XOF');
  assert.equal(me.body.company.default_vat, 18);
  assert.equal(me.body.company.accounting_plan, 'syscohada');
});

test('variables personnalisées : création, saisie, validation, PDF, export, suppression', async () => {
  const reg = await request(app).post('/api/auth/register').send({
    name: 'Moussa', email: 'moussa@example.com', password: 'motdepasse', company_name: 'Quincaillerie Moussa',
  });
  const h = { Authorization: `Bearer ${reg.body.token}` };

  // Aucune variable au départ.
  assert.deepEqual((await request(app).get('/api/fields').set(h)).body, []);

  const type = await request(app).post('/api/fields').set(h).send({
    label: 'Type de client', field_type: 'select', options: ['Particulier', 'Entreprise', 'Abonné', 'Entreprise'],
    applies_to: 'sale', required: true,
  });
  assert.equal(type.status, 201);
  assert.deepEqual(type.body.options, ['Particulier', 'Entreprise', 'Abonné']);
  const code = await request(app).post('/api/fields').set(h).send({ label: 'Code vendeur', field_type: 'text' });
  const qty = await request(app).post('/api/fields').set(h).send({ label: 'Nombre de colis', field_type: 'number', on_document: false });
  const badSelect = await request(app).post('/api/fields').set(h).send({ label: 'Vide', field_type: 'select', options: [] });
  assert.equal(badSelect.status, 400);

  const base = { kind: 'sale', doc_type: 'invoice', date: '2026-05-02', party_name: 'Hôtel Teranga',
    lines: [{ description: 'Ciment', quantity: 10, unit_price: 5000, vat_rate: 18 }] };

  // Variable requise manquante, puis choix invalide.
  const missing = await request(app).post('/api/documents').set(h).send(base);
  assert.equal(missing.status, 400);
  assert.match(missing.body.error, /Type de client/);
  const invalid = await request(app).post('/api/documents').set(h).send({ ...base, custom_values: { [type.body.id]: 'Inconnu' } });
  assert.equal(invalid.status, 400);

  const doc = await request(app).post('/api/documents').set(h).send({
    ...base,
    custom_values: { [type.body.id]: 'Entreprise', [code.body.id]: '  V-07 ', [qty.body.id]: '3,5', 99999: 'ignoré' },
  });
  assert.equal(doc.status, 201);
  assert.deepEqual(doc.body.custom_values, { [type.body.id]: 'Entreprise', [code.body.id]: 'V-07', [qty.body.id]: 3.5 });
  assert.deepEqual(doc.body.custom.map((c) => [c.label, c.text]), [['Type de client', 'Entreprise'], ['Code vendeur', 'V-07'], ['Nombre de colis', '3,5']]);

  // Une variable réservée aux ventes n'est pas exigée sur un achat.
  const purchase = await request(app).post('/api/documents').set(h).send({ ...base, kind: 'purchase', doc_type: 'receipt' });
  assert.equal(purchase.status, 201);

  // Recherche dans les valeurs.
  const found = await request(app).get('/api/documents?q=V-07').set(h);
  assert.equal(found.body.total, 1);

  const pdf = await request(app).get(`/api/documents/${doc.body.id}/pdf`).set(h).buffer().parse(binaryParser);
  assert.equal(pdf.status, 200);

  const xlsx = await request(app).get('/api/reports/export?format=standard').set(h).buffer().parse(binaryParser);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsx.body);
  const header = wb.getWorksheet('Pièces').getRow(1).values.filter(Boolean);
  assert.ok(header.includes('Type de client') && header.includes('Code vendeur'));

  // Ordre, modification (le type ne change pas), suppression.
  const order = await request(app).put('/api/fields/order').set(h).send({ ids: [code.body.id, type.body.id, qty.body.id] });
  assert.deepEqual(order.body.map((f) => f.label), ['Code vendeur', 'Type de client', 'Nombre de colis']);
  const renamed = await request(app).put(`/api/fields/${code.body.id}`).set(h).send({ label: 'Vendeur', field_type: 'text' });
  assert.equal(renamed.body.label, 'Vendeur');
  const retype = await request(app).put(`/api/fields/${code.body.id}`).set(h).send({ label: 'Vendeur', field_type: 'number' });
  assert.equal(retype.status, 400);
  assert.equal((await request(app).delete(`/api/fields/${code.body.id}`).set(h)).status, 204);
  const after = await request(app).get(`/api/documents/${doc.body.id}`).set(h);
  assert.equal(after.body.custom_values[code.body.id], undefined);

  // Les variables d'une entreprise ne sont pas visibles par une autre ; le comptable ne peut pas les gérer.
  assert.equal((await request(app).get('/api/fields').set(auth())).body.length, 0);
  assert.equal((await request(app).delete(`/api/fields/${type.body.id}`).set(auth())).status, 404);
  await request(app).post('/api/users').set(h).send({ name: 'Compta', email: 'compta-m@example.com', password: 'motdepasse', role: 'accountant' });
  const acc = await request(app).post('/api/auth/login').send({ email: 'compta-m@example.com', password: 'motdepasse' });
  const denied = await request(app).post('/api/fields').set({ Authorization: `Bearer ${acc.body.token}` }).send({ label: 'X', field_type: 'text' });
  assert.equal(denied.status, 403);
});

test('colonnes personnalisées des lignes de facture', async () => {
  const reg = await request(app).post('/api/auth/register').send({
    name: 'Fatou', email: 'fatou@example.com', password: 'motdepasse', company_name: 'Restaurant Chez Fatou',
  });
  const h = { Authorization: `Bearer ${reg.body.token}` };
  const columns = [
    { id: 'taille01', label: 'Taille', field_type: 'select', options: ['Petit', 'Grand'] },
    { id: 'note0001', label: 'Remarque', field_type: 'text' },
  ];
  const saved = await request(app).put('/api/company/line-columns').set(h).send({ columns });
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.line_columns.map((c) => c.label), ['Taille', 'Remarque']);
  assert.equal((await request(app).put('/api/company/line-columns').set(h).send({ columns: [{ id: 'x', label: 'A', field_type: 'text' }] })).status, 400);

  const base = { kind: 'sale', doc_type: 'invoice', date: '2026-06-01', party_name: 'Table 4' };
  const bad = await request(app).post('/api/documents').set(h).send({
    ...base, lines: [{ description: 'Thiéboudienne', quantity: 2, unit_price: 3500, vat_rate: 18, custom_values: { taille01: 'Moyen' } }],
  });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error, /Ligne 1/);

  const doc = await request(app).post('/api/documents').set(h).send({
    ...base,
    lines: [
      { description: 'Thiéboudienne', quantity: 2, unit_price: 3500, vat_rate: 18, custom_values: { taille01: 'Grand', note0001: 'Sans piment', inconnu: 'x' } },
      { description: 'Bissap', quantity: 3, unit_price: 500, vat_rate: 18 },
    ],
  });
  assert.equal(doc.status, 201);
  assert.deepEqual(doc.body.lines[0].custom_values, { taille01: 'Grand', note0001: 'Sans piment' });
  assert.deepEqual(doc.body.lines[1].custom_values, {});
  assert.equal(doc.body.total_ttc, 10030);

  const pdf = await request(app).get(`/api/documents/${doc.body.id}/pdf`).set(h).buffer().parse(binaryParser);
  assert.equal(pdf.status, 200);
  const xlsx = await request(app).get('/api/reports/export?format=standard').set(h).buffer().parse(binaryParser);
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(xlsx.body);
  const sheet = wb.getWorksheet('Détail des lignes');
  const header = sheet.getRow(1).values;
  const col = header.indexOf('Taille');
  assert.ok(col > 0);
  assert.equal(sheet.getRow(2).getCell(col).value, 'Grand');
});

test('tableau de bord : modules personnalisés et statistiques supplémentaires', async () => {
  const reg = await request(app).post('/api/auth/register').send({
    name: 'Ibou', email: 'ibou@example.com', password: 'motdepasse', company_name: 'Boutique Ibou',
  });
  const h = { Authorization: `Bearer ${reg.body.token}` };
  const type = await request(app).post('/api/fields').set(h).send({ label: 'Type de client', field_type: 'select', options: ['Particulier', 'Entreprise'], applies_to: 'sale' });
  const sale = (date, party, lines, extra = {}) => request(app).post('/api/documents').set(h).send({
    kind: 'sale', doc_type: 'invoice', date, party_name: party, payment_method: 'Wave', status: 'unpaid',
    lines: lines.map(([description, quantity, unit_price]) => ({ description, quantity, unit_price, vat_rate: 0 })), ...extra,
  });
  await sale('2026-04-10', 'Awa', [['Pagne wax', 2, 5000]]);
  await sale('2026-05-03', 'Awa', [['Pagne wax', 5, 5000], ['Bazin', 1, 15000]], { custom_values: { [type.body.id]: 'Entreprise' } });
  await sale('2026-05-20', 'Moussa', [['pagne wax ', 1, 5000]], { status: 'paid', due_date: '2026-05-01' });

  const st = (await request(app).get('/api/reports/stats?from=2026-05-01&to=2026-05-31').set(h)).body;
  assert.deepEqual(st.previous_period, { from: '2026-04-01', to: '2026-04-30' });
  assert.deepEqual(st.top_products.map((p) => [p.name, p.quantity, p.total]), [['Pagne wax', 6, 30000], ['Bazin', 1, 15000]]);
  assert.deepEqual(st.trending.map((p) => [p.name, p.growth]), [['Pagne wax', 200], ['Bazin', null]]);
  assert.deepEqual(st.top_clients.map((c) => c.name), ['Awa', 'Moussa']);
  assert.equal(st.by_payment[0].method, 'Wave');
  assert.deepEqual(st.activity, { sales_count: 2, clients: 2, average: 22500 });
  assert.deepEqual(st.by_field.map((f) => [f.field_id, f.value, f.total]), [[type.body.id, 'Entreprise', 40000]]);
  assert.equal(st.receivables.length, 2);

  const config = { modules: [{ id: 'top_products', visible: true }, { id: 'kpis', visible: false }], options: { goal_amount: 500000, field_id: type.body.id } };
  const saved = await request(app).put('/api/company/dashboard').set(h).send(config);
  assert.equal(saved.status, 200);
  assert.deepEqual(saved.body.dashboard, config);
  assert.equal((await request(app).put('/api/company/dashboard').set(h).send({ modules: [{ id: 'DROP TABLE', visible: true }] })).status, 400);
});

test('robustesse : accès révoqué, doublons, dates, bornes, renumérotation, justificatifs', async () => {
  const reg = await request(app).post('/api/auth/register').send({
    name: 'Khady', email: 'khady@example.com', password: 'motdepasse', company_name: 'Atelier Khady',
  });
  const h = { Authorization: `Bearer ${reg.body.token}` };

  // Un collaborateur supprimé perd l'accès immédiatement, même avec un jeton encore valide.
  const m = await request(app).post('/api/users').set(h).send({ name: 'Ali', email: 'ali@example.com', password: 'motdepasse', role: 'member' });
  const login = await request(app).post('/api/auth/login').send({ email: 'ali@example.com', password: 'motdepasse' });
  const hm = { Authorization: `Bearer ${login.body.token}` };
  assert.equal((await request(app).get('/api/documents').set(hm)).status, 200);
  assert.equal((await request(app).delete(`/api/users/${m.body.id}`).set(h)).status, 204);
  assert.equal((await request(app).get('/api/documents').set(hm)).status, 401);

  // Inscriptions simultanées avec le même email : une seule réussit, les autres reçoivent 409.
  const same = { name: 'X', email: 'meme@example.com', password: 'motdepasse', company_name: 'X' };
  const codes = (await Promise.all([1, 2, 3].map(() => request(app).post('/api/auth/register').send(same)))).map((r) => r.status).sort();
  assert.deepEqual(codes, [201, 409, 409]);

  // Dates impossibles refusées ; filtres de liste invalides ignorés au lieu d'une erreur 500.
  const base = { kind: 'sale', doc_type: 'quote', date: '2026-02-28', party_name: 'Client', lines: [{ description: 'A', quantity: 1, unit_price: 100, vat_rate: 0 }] };
  assert.equal((await request(app).post('/api/documents').set(h).send({ ...base, date: '2026-02-31' })).status, 400);
  assert.equal((await request(app).get('/api/reports/stats?from=2026-13-45&to=2026-01-31').set(h)).status, 400);
  assert.equal((await request(app).get('/api/documents?limit=-5&kind=a&kind=b').set(h)).status, 200);
  assert.equal((await request(app).get('/api/documents/99999999999').set(h)).status, 404);
  assert.equal((await request(app).post('/api/documents').set(h).send({ ...base, lines: [{ description: 'A', quantity: 1e9, unit_price: 1e11 }] })).status, 400);
  assert.equal((await request(app).get('/api/reports/export?format=inconnu').set(h)).status, 400);

  // Un devis transformé en facture par modification reçoit un numéro de facture.
  const quote = await request(app).post('/api/documents').set(h).send(base);
  assert.match(quote.body.number, /^DEV-/);
  const edited = await request(app).put(`/api/documents/${quote.body.id}`).set(h).send({ ...base, doc_type: 'invoice', status: 'unpaid' });
  assert.match(edited.body.number, /^FAC-/);

  // Justificatif servi sans interprétation possible ; suppression groupée avec ses fichiers.
  const up = await request(app).post(`/api/documents/${quote.body.id}/attachments`).set(h)
    .attach('files', Buffer.from('%PDF-1.4 test'), { filename: 'ticket.pdf', contentType: 'application/pdf' });
  assert.equal(up.status, 201);
  const file = await request(app).get(`/api/documents/${quote.body.id}/attachments/${up.body[0].id}`).set(h);
  assert.equal(file.headers['x-content-type-options'], 'nosniff');
  const other = await request(app).post('/api/documents').set(h).send(base);
  const bulk = await request(app).post('/api/documents/bulk').set(h).send({ ids: [quote.body.id, other.body.id], action: 'delete' });
  assert.equal(bulk.body.count, 2);
  assert.equal((await request(app).get(`/api/documents/${quote.body.id}`).set(h)).status, 404);
});
