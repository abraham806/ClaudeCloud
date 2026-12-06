// Variables personnalisées : définies par chaque entreprise, renseignées sur ses pièces.

import { httpError as fail } from '../errors.js';

export async function listFields(db, companyId) {
  return db.query('SELECT * FROM custom_fields WHERE company_id = $1 ORDER BY position, id', [companyId]);
}

// Champs qui s'appliquent à un type de pièce (vente ou achat).
const forKind = (fields, kind) => fields.filter((f) => f.applies_to === 'all' || f.applies_to === kind);

function uniqueOptions(input) {
  return input.field_type === 'select' ? [...new Set(input.options)] : [];
}

export async function createField(db, companyId, input) {
  const { next } = await db.one(
    'SELECT COALESCE(MAX(position), -1) + 1 AS next FROM custom_fields WHERE company_id = $1',
    [companyId],
  );
  return db.one(
    `INSERT INTO custom_fields (company_id, label, field_type, options, applies_to, required, on_document, position)
     VALUES (@companyId, @label, @field_type, CAST(CAST(@options AS text) AS jsonb), @applies_to, @required, @on_document, @position)
     RETURNING *`,
    { ...input, companyId, options: JSON.stringify(uniqueOptions(input)), position: next },
  );
}

// Le type d'une variable ne change pas après sa création (les valeurs déjà saisies resteraient incohérentes).
export async function updateField(db, companyId, id, input) {
  const existing = await db.one('SELECT * FROM custom_fields WHERE id = $1 AND company_id = $2', [id, companyId]);
  if (!existing) return null;
  if (existing.field_type !== input.field_type) throw fail(400, "Le type d'une variable ne peut pas être modifié");
  return db.one(
    `UPDATE custom_fields SET label=@label, options=CAST(CAST(@options AS text) AS jsonb), applies_to=@applies_to,
       required=@required, on_document=@on_document
     WHERE id=@id AND company_id=@companyId RETURNING *`,
    { ...input, id, companyId, options: JSON.stringify(uniqueOptions(input)) },
  );
}

// Supprime la variable et retire ses valeurs des pièces.
export async function deleteField(db, companyId, id) {
  return db.tx(async (q) => {
    const { count } = await q.run('DELETE FROM custom_fields WHERE id = $1 AND company_id = $2', [id, companyId]);
    if (count) {
      await q.run('UPDATE documents SET custom_values = custom_values - CAST($1 AS text) WHERE company_id = $2', [String(id), companyId]);
    }
    return count > 0;
  });
}

// Nouvel ordre des variables, en une requête.
export async function reorderFields(db, companyId, ids) {
  await db.run(
    `UPDATE custom_fields f SET position = x.ord - 1
     FROM unnest($1::int[]) WITH ORDINALITY AS x(id, ord) WHERE f.id = x.id AND f.company_id = $2`,
    [ids, companyId],
  );
  return listFields(db, companyId);
}

const empty = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

// Vérifie et nettoie les valeurs envoyées pour une pièce. Les clés inconnues sont ignorées.
export async function cleanCustomValues(q, companyId, kind, raw = {}) {
  const fields = forKind(await listFields(q, companyId), kind);
  const { out, errors } = cleanValues(fields, raw);
  if (errors.length) throw fail(400, errors.join(' · '));
  return out;
}

// Colonnes personnalisées des lignes : mêmes types et mêmes règles (sans champ obligatoire).
export async function cleanLineValues(q, companyId, lines) {
  const company = await q.one('SELECT line_columns FROM companies WHERE id = $1', [companyId]);
  const columns = company?.line_columns || [];
  const errors = [];
  const cleaned = lines.map((l, i) => {
    const res = cleanValues(columns, l.custom_values || {});
    errors.push(...res.errors.map((e) => `Ligne ${i + 1} : ${e}`));
    return { ...l, custom_values: res.out };
  });
  if (errors.length) throw fail(400, errors.join(' · '));
  return cleaned;
}

function cleanValues(fields, raw = {}) {
  const out = {};
  const errors = [];
  for (const f of fields) {
    const key = String(f.id);
    const v = raw[key];
    if (f.field_type === 'checkbox') {
      if (!empty(v)) out[key] = v === true || v === 'true';
      continue;
    }
    if (empty(v)) {
      if (f.required) errors.push(`« ${f.label} » est requis`);
      continue;
    }
    if (f.field_type === 'number') {
      const n = typeof v === 'number' ? v : Number(String(v).replace(/\s/g, '').replace(',', '.'));
      if (!Number.isFinite(n)) errors.push(`« ${f.label} » doit être un nombre`);
      else out[key] = n;
    } else if (f.field_type === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v)) || Number.isNaN(Date.parse(`${v}T00:00:00Z`)) || new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) !== String(v)) {
        errors.push(`« ${f.label} » : date attendue au format AAAA-MM-JJ`);
      }
      else out[key] = String(v);
    } else if (f.field_type === 'select') {
      if (!f.options.includes(String(v))) errors.push(`« ${f.label} » : choix non valide`);
      else out[key] = String(v);
    } else {
      out[key] = String(v).trim().slice(0, 1000);
    }
  }
  return { out, errors };
}

// Texte des colonnes personnalisées d'une ligne, ex. « Taille : Grand · Cuisson : À point ».
export function describeLineValues(columns, values = {}) {
  return (columns || [])
    .map((c) => [c.label, formatFieldValue(c, values[c.id])])
    .filter(([, text]) => text)
    .map(([label, text]) => `${label} : ${text}`)
    .join(' · ');
}

// Texte affichable d'une valeur (PDF, Excel, fiche de la pièce).
export function formatFieldValue(field, value) {
  if (value === undefined || value === null || value === '') return '';
  if (field.field_type === 'checkbox') return value ? 'Oui' : 'Non';
  if (field.field_type === 'date') return String(value).split('-').reverse().join('/');
  if (field.field_type === 'number') return new Intl.NumberFormat('fr-FR').format(value).replace(/[  ]/g, ' ');
  return String(value);
}

// Variables renseignées d'une pièce, dans l'ordre défini par l'entreprise.
export function describeCustomValues(fields, doc) {
  const values = doc.custom_values || {};
  return forKind(fields, doc.kind)
    .filter((f) => values[String(f.id)] !== undefined)
    .map((f) => ({
      id: f.id,
      label: f.label,
      value: values[String(f.id)],
      text: formatFieldValue(f, values[String(f.id)]),
      on_document: f.on_document,
    }));
}
