import { useEffect, useState } from 'react';
import { api, type CustomField, type CustomValue, type Kind, type LineColumn } from './api';

export const FIELD_TYPE_LABEL: Record<CustomField['field_type'], string> = {
  text: 'Texte', number: 'Nombre', date: 'Date', select: 'Liste de choix', checkbox: 'Oui / Non',
};

export const APPLIES_LABEL: Record<CustomField['applies_to'], string> = {
  all: 'Ventes et achats', sale: 'Ventes', purchase: 'Achats',
};

export const fieldsFor = (fields: CustomField[], kind: Kind) =>
  fields.filter((f) => f.applies_to === 'all' || f.applies_to === kind);

// Variables de l'entreprise (chargées une fois par écran).
export function useFields() {
  const [fields, setFields] = useState<CustomField[]>([]);
  useEffect(() => { api.fields().then(setFields, () => {}); }, []);
  return fields;
}

// Texte affiché d'une valeur (aperçu de la facture).
export function fieldText(f: Pick<CustomField, 'field_type'>, v: CustomValue | undefined) {
  if (v === undefined || v === null || v === '') return '';
  if (f.field_type === 'checkbox') return v ? 'Oui' : 'Non';
  if (f.field_type === 'date') return String(v).split('-').reverse().join('/');
  return String(v);
}

// Résumé des colonnes personnalisées d'une ligne : « Taille : Grand · Remarque : Sans piment ».
export function lineDetails(columns: LineColumn[] | undefined, values: Record<string, CustomValue> | undefined) {
  if (!columns?.length || !values) return '';
  return columns
    .map((c) => [c.label, fieldText(c, values[c.id])])
    .filter(([, t]) => t)
    .map(([l, t]) => `${l} : ${t}`)
    .join(' · ');
}
