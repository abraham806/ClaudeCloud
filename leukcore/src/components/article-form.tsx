"use client";

import { submitWithoutReset } from "./use-form-submit";
import Link from "next/link";
import { useActionState, useState } from "react";

type FormState = { error?: string; values?: Record<string, string> } | null;

export type ArticleInitial = {
  id?: string;
  ref?: string;
  name?: string;
  famille?: string;
  unite?: string;
  feuillesParRame?: number | null;
  format?: string | null;
  grammage?: number | null;
  seuil?: number;
  coutUnitaire?: number;
  validationAuto?: boolean;
  peremption?: string | null;
  emplacementId?: string | null;
  fournisseurId?: string | null;
};

type Props = {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  initial: ArticleInitial;
  emplacements: { id: string; label: string }[];
  fournisseurs: { id: string; name: string; delaiJours: number }[];
  submitLabel: string;
};

const FAMILLES = [
  ["papier", "Papier"],
  ["bobine", "Bobine"],
  ["encre", "Encre"],
  ["vernis", "Vernis"],
  ["plaque", "Plaque"],
  ["consommable", "Consommable"],
  ["autre", "Autre"],
];
const UNITES = [
  ["feuille", "Feuille (rames de N feuilles)"],
  ["kg", "Kilogramme"],
  ["l", "Litre"],
  ["piece", "Pièce"],
  ["m", "Mètre"],
];
const DEFAULT_UNIT: Record<string, string> = { papier: "feuille", bobine: "piece", encre: "kg", vernis: "l", plaque: "piece", consommable: "piece", autre: "piece" };

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-48 flex-1 flex-col gap-1.5">
      <label htmlFor={id} className="label">
        {label} {hint ? <span className="font-normal text-muted">({hint})</span> : null}
      </label>
      {children}
    </div>
  );
}

export function ArticleForm({ action, initial, emplacements, fournisseurs, submitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const v = state?.values;
  const val = (k: keyof ArticleInitial) => (v ? v[k] : initial[k] == null ? undefined : String(initial[k]));
  const [famille, setFamille] = useState(val("famille") ?? "papier");
  const [unite, setUnite] = useState(val("unite") ?? DEFAULT_UNIT[famille]);
  const [empMode, setEmpMode] = useState(emplacements.length ? "liste" : "nouveau");
  const [fourMode, setFourMode] = useState(fournisseurs.length ? "liste" : "nouveau");

  return (
    <form action={formAction} onSubmit={submitWithoutReset(formAction)} className="card flex max-w-3xl flex-col gap-5 p-6">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="flex flex-wrap gap-4">
        <Field id="name" label="Nom de l'article">
          <input id="name" name="name" required defaultValue={val("name")} className="field" placeholder="Couché brillant 135 g, 70×100" />
        </Field>
        <div className="flex w-48 flex-col gap-1.5">
          <label htmlFor="ref" className="label">
            Référence
          </label>
          <input id="ref" name="ref" required defaultValue={val("ref")} className="field mono uppercase" placeholder="PAP-CB135" />
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <Field id="famille" label="Famille">
          <select
            id="famille"
            name="famille"
            value={famille}
            onChange={(e) => {
              setFamille(e.target.value);
              setUnite(DEFAULT_UNIT[e.target.value]);
            }}
            className="field"
          >
            {FAMILLES.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field id="unite" label="Unité de stock">
          <select id="unite" name="unite" value={unite} onChange={(e) => setUnite(e.target.value)} className="field">
            {UNITES.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {unite === "feuille" ? (
        <div className="flex flex-wrap gap-4">
          <Field id="feuillesParRame" label="Feuilles par rame">
            <input id="feuillesParRame" name="feuillesParRame" inputMode="numeric" defaultValue={val("feuillesParRame") ?? "500"} className="field mono" />
          </Field>
          <Field id="format" label="Format" hint="facultatif">
            <input id="format" name="format" defaultValue={val("format")} className="field" placeholder="70×100" />
          </Field>
          <Field id="grammage" label="Grammage en g/m²" hint="facultatif">
            <input id="grammage" name="grammage" inputMode="numeric" defaultValue={val("grammage")} className="field mono" />
          </Field>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-4">
        <Field id="seuil" label={`Seuil d'alerte${unite === "feuille" ? " en feuilles" : ""}`}>
          <input id="seuil" name="seuil" inputMode="decimal" defaultValue={val("seuil") ?? "0"} className="field mono" />
        </Field>
        <Field id="coutUnitaire" label={`Coût en FCFA par ${unite === "feuille" ? "feuille" : unite === "l" ? "litre" : unite === "kg" ? "kg" : unite === "m" ? "mètre" : "pièce"}`}>
          <input id="coutUnitaire" name="coutUnitaire" inputMode="decimal" defaultValue={val("coutUnitaire") ?? "0"} className="field mono" />
        </Field>
        <Field id="peremption" label="Péremption" hint="facultatif">
          <input id="peremption" name="peremption" type="date" defaultValue={val("peremption")} className="field" />
        </Field>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="label mb-1.5">Emplacement</legend>
        {emplacements.length ? (
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" checked={empMode === "liste"} onChange={() => setEmpMode("liste")} className="accent-ink" /> Existant
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={empMode === "nouveau"} onChange={() => setEmpMode("nouveau")} className="accent-ink" /> Nouveau
            </label>
          </div>
        ) : null}
        {empMode === "liste" ? (
          <select name="emplacementId" aria-label="Emplacement existant" defaultValue={val("emplacementId") ?? ""} className="field">
            <option value="">Non rangé</option>
            {emplacements.map((e) => (
              <option key={e.id} value={e.id}>
                {e.label}
              </option>
            ))}
          </select>
        ) : (
          <input name="emplacementNouveau" aria-label="Nouvel emplacement" placeholder="Allée A, palette 03" className="field" />
        )}
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="label mb-1.5">Fournisseur</legend>
        {fournisseurs.length ? (
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <input type="radio" checked={fourMode === "liste"} onChange={() => setFourMode("liste")} className="accent-ink" /> Existant
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" checked={fourMode === "nouveau"} onChange={() => setFourMode("nouveau")} className="accent-ink" /> Nouveau
            </label>
          </div>
        ) : null}
        {fourMode === "liste" ? (
          <select name="fournisseurId" aria-label="Fournisseur existant" defaultValue={val("fournisseurId") ?? ""} className="field">
            <option value="">Non renseigné</option>
            {fournisseurs.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}, livre en {f.delaiJours} j
              </option>
            ))}
          </select>
        ) : (
          <div className="flex flex-wrap gap-4">
            <input name="fournisseurNouveau" aria-label="Nom du fournisseur" placeholder="Nom du fournisseur" className="field min-w-48 flex-1" />
            <label className="flex items-center gap-2 text-sm">
              Délai de livraison
              <input name="fournisseurDelai" inputMode="numeric" defaultValue="7" aria-label="Délai en jours" className="field mono !w-20" /> jours
            </label>
          </div>
        )}
        <span className="text-sm text-muted">Le délai sert à calculer la date « commander avant ».</span>
      </fieldset>

      <label className="flex items-start gap-3 rounded-[4px] border border-line p-4 has-[:checked]:border-ink has-[:checked]:bg-cmyk-tint">
        <input type="checkbox" name="validationAuto" defaultChecked={v ? v.validationAuto === "on" : !!initial.validationAuto} className="mt-1 size-4 accent-ink" />
        <span className="flex flex-col gap-0.5">
          <span className="font-medium">Validation automatique</span>
          <span className="text-sm text-muted-2">Pour les petits consommables : la demande de l&apos;atelier passe directement à « prête ».</span>
        </span>
      </label>

      {state?.error ? (
        <p role="alert" className="rounded-[4px] bg-crit-bg px-4 py-3 text-sm font-medium text-crit">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2.5">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Enregistrement…" : submitLabel}
        </button>
        <Link href="/stock" className="btn btn-outline">
          Annuler
        </Link>
      </div>
    </form>
  );
}
