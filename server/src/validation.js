import { z } from 'zod';

import { EXPORT_FORMATS } from './services/excel.js';

// Vraie date du calendrier (refuse 2026-02-31) au format AAAA-MM-JJ.
const isoDate = z.iso.date({ error: 'Date attendue au format AAAA-MM-JJ' });
const optionalText = z.string().trim().max(500).optional().nullable();
// Identifiant de ligne en base (entier Postgres).
export const MAX_ID = 2_147_483_647;
const dbId = z.number().int().positive().max(MAX_ID);

export const registerSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis').max(120),
  email: z.email('Email invalide').transform((v) => v.trim().toLowerCase()),
  password: z.string().min(8, 'Mot de passe : 8 caractères minimum').max(200),
  company_name: z.string().trim().min(1, "Nom de l'entreprise requis").max(200),
  currency: z.string().trim().length(3).toUpperCase().optional(),
});

export const loginSchema = z.object({
  email: z.email('Email invalide').transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1, 'Mot de passe requis'),
});

export const companySchema = z.object({
  name: z.string().trim().min(1).max(200),
  address: optionalText,
  phone: optionalText,
  email: z.union([z.literal(''), z.email('Email de l’entreprise invalide')]).optional().nullable(),
  tax_id: optionalText,
  rccm: optionalText,
  currency: z.string().trim().length(3).toUpperCase(),
  default_vat: z.coerce.number().min(0).max(100),
  accounting_plan: z.enum(['syscohada', 'pcg']),
  invoice_footer: optionalText,
});

export const lineSchema = z.object({
  description: z.string().trim().min(1, 'Désignation requise').max(500),
  quantity: z.coerce.number().positive('Quantité > 0').max(1e9, 'Quantité trop grande'),
  unit_price: z.coerce.number().min(0, 'Prix unitaire ≥ 0').max(1e11, 'Prix unitaire trop grand'),
  vat_rate: z.coerce.number().min(0).max(100).default(0),
  custom_values: z.record(z.string(), z.unknown()).optional().default({}),
});

export const documentSchema = z.object({
  kind: z.enum(['purchase', 'sale']),
  doc_type: z.enum(['invoice', 'receipt', 'quote']).default('invoice'),
  number: optionalText,
  date: isoDate,
  due_date: isoDate.optional().nullable(),
  party_name: z.string().trim().min(1, 'Fournisseur / client requis').max(200),
  party_address: optionalText,
  party_tax_id: optionalText,
  category: optionalText,
  payment_method: optionalText,
  status: z.enum(['paid', 'unpaid']).default('paid'),
  notes: z.string().max(2000).optional().nullable(),
  custom_values: z.record(z.string(), z.unknown()).optional().default({}),
  lines: z.array(lineSchema).min(1, 'Au moins une ligne est requise').max(200),
}).refine((d) => !(d.kind === 'purchase' && d.doc_type === 'quote'), {
  message: 'Un devis est forcément une vente',
}).refine((d) => d.lines.reduce((s, l) => s + l.quantity * l.unit_price, 0) < 1e13, {
  message: 'Montant total trop élevé',
});

export const FIELD_TYPES = ['text', 'number', 'date', 'select', 'checkbox'];

export const fieldSchema = z.object({
  label: z.string().trim().min(1, 'Nom de la variable requis').max(80, 'Nom trop long (80 caractères max.)'),
  field_type: z.enum(FIELD_TYPES),
  options: z.array(z.string().trim().min(1).max(80)).max(50, '50 choix maximum').optional().default([]),
  applies_to: z.enum(['sale', 'purchase', 'all']).default('all'),
  required: z.boolean().default(false),
  on_document: z.boolean().default(true),
}).refine((f) => f.field_type !== 'select' || f.options.length > 0, {
  message: 'Ajoutez au moins un choix à la liste',
});

// Colonnes des lignes de facture : identifiant court stable (survit au renommage).
export const lineColumnSchema = z.object({
  id: z.string().regex(/^[a-z0-9]{4,24}$/, 'Identifiant de colonne invalide'),
  label: z.string().trim().min(1, 'Nom de la colonne requis').max(40, 'Nom de colonne trop long (40 caractères max.)'),
  field_type: z.enum(FIELD_TYPES),
  options: z.array(z.string().trim().min(1).max(60)).max(50).optional().default([]),
}).refine((c) => c.field_type !== 'select' || c.options.length > 0, {
  message: 'Ajoutez au moins un choix à la liste',
});

export const lineColumnsSchema = z.object({
  columns: z.array(lineColumnSchema).max(10, '10 colonnes personnalisées maximum'),
}).refine((d) => new Set(d.columns.map((c) => c.id)).size === d.columns.length, { message: 'Colonnes en double' });

export const dashboardSchema = z.object({
  modules: z.array(z.object({ id: z.string().regex(/^[a-z_]{2,40}$/), visible: z.boolean() })).max(60),
  options: z.object({
    goal_amount: z.coerce.number().min(0).max(1e13).optional().nullable(),
    field_id: z.coerce.number().int().positive().max(MAX_ID).optional().nullable(),
  }).optional().default({}),
});

export const fieldOrderSchema = z.object({ ids: z.array(dbId).max(200) });

export const statusSchema = z.object({ status: z.enum(['paid', 'unpaid']) });

export const bulkSchema = z.object({
  ids: z.array(dbId).min(1).max(500),
  action: z.enum(['paid', 'unpaid', 'category', 'delete']),
  category: z.string().trim().max(500).optional(),
});

export const memberSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis').max(120),
  email: z.email('Email invalide').transform((v) => v.trim().toLowerCase()),
  password: z.string().min(8, 'Mot de passe : 8 caractères minimum').max(200),
  role: z.enum(['member', 'accountant']),
});

export const passwordSchema = z.object({
  current_password: z.string().min(1),
  new_password: z.string().min(8, 'Mot de passe : 8 caractères minimum').max(200),
});

export const periodSchema = z.object({
  from: z.union([isoDate, z.literal('')]).optional().transform((v) => v || undefined),
  to: z.union([isoDate, z.literal('')]).optional().transform((v) => v || undefined),
  kind: z.enum(['purchase', 'sale']).optional(),
});

// Filtres de la liste des pièces (paramètres d'URL) : valeurs inconnues ignorées, pagination bornée.
const flag = z.literal('1').optional().catch(undefined).transform(Boolean);
export const listQuerySchema = z.object({
  from: isoDate.optional().catch(undefined),
  to: isoDate.optional().catch(undefined),
  kind: z.enum(['purchase', 'sale']).optional().catch(undefined),
  status: z.enum(['paid', 'unpaid']).optional().catch(undefined),
  doc_type: z.enum(['invoice', 'receipt', 'quote']).optional().catch(undefined),
  q: z.string().trim().max(200).optional().catch(undefined).transform((v) => v || undefined),
  party: z.string().max(200).optional().catch(undefined).transform((v) => v || undefined),
  missing: flag,
  overdue: flag,
  limit: z.coerce.number().int().min(1).max(200).catch(50),
  offset: z.coerce.number().int().min(0).max(10_000_000).catch(0),
});

export const exportSchema = periodSchema.extend({
  format: z.enum(Object.keys(EXPORT_FORMATS)).default('standard'),
});

// Paramètre d'URL « :id » numérique et dans les bornes d'un entier Postgres.
export const isDbId = (value) => /^\d{1,10}$/.test(value) && Number(value) <= MAX_ID;

export function parse(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    const err = new Error(result.error.issues.map((i) => i.message).join(' · '));
    err.status = 400;
    err.details = result.error.issues;
    throw err;
  }
  return result.data;
}
