"use client";

import { submitWithoutReset } from "./use-form-submit";
import Link from "next/link";
import { useActionState, useState } from "react";
import { QtyInput } from "./qty-input";

type FormState = { error?: string; values?: Record<string, string> } | null;

type Props = {
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  postes: { id: string; name: string }[];
  papiers: { id: string; name: string; feuillesParRame: number | null; stockText: string }[];
  numeroSuggere: string;
};

export function DossierForm({ action, postes, papiers, numeroSuggere }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const v = state?.values ?? {};
  const [papierId, setPapierId] = useState(v.papierId ?? "");
  const papier = papiers.find((p) => p.id === papierId);
  return (
    <form action={formAction} onSubmit={submitWithoutReset(formAction)} className="card flex max-w-2xl flex-col gap-5 p-6">
      <div className="flex flex-wrap gap-4">
        <div className="flex w-44 flex-col gap-1.5">
          <label htmlFor="numero" className="label">
            Numéro
          </label>
          <input id="numero" name="numero" defaultValue={v.numero} placeholder={numeroSuggere} className="field mono uppercase" />
          <span className="text-sm text-muted">Vide : {numeroSuggere}</span>
        </div>
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <label htmlFor="titre" className="label">
            Travail
          </label>
          <input id="titre" name="titre" required defaultValue={v.titre} placeholder="Brochures A4, client Sonatel" className="field" />
        </div>
      </div>
      <div className="flex flex-wrap gap-4">
        <div className="flex w-44 flex-col gap-1.5">
          <label htmlFor="quantite" className="label">
            Exemplaires
          </label>
          <input id="quantite" name="quantite" required inputMode="numeric" defaultValue={v.quantite} className="field mono" />
        </div>
        <div className="flex min-w-56 flex-1 flex-col gap-1.5">
          <label htmlFor="posteId" className="label">
            Machine
          </label>
          <select id="posteId" name="posteId" required defaultValue={v.posteId ?? ""} className="field">
            <option value="">Choisir la machine</option>
            {postes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="papierId" className="label">
          Papier
        </label>
        <select id="papierId" name="papierId" value={papierId} onChange={(e) => setPapierId(e.target.value)} className="field">
          <option value="">Pas de papier suivi</option>
          {papiers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.stockText} en stock)
            </option>
          ))}
        </select>
      </div>
      {papier ? (
        <QtyInput key={papier.id} name="feuillesPrevues" label="Papier prévu, calage compris" feuillesParRame={papier.feuillesParRame} unitLabel="feuilles" defaultValue={v.feuillesPrevues} defaultMode={v.mode} />
      ) : null}
      <p className="text-sm text-muted-2">La gâche du dossier compare ce papier prévu aux sorties réelles enregistrées sur ce dossier.</p>
      {state?.error ? (
        <p role="alert" className="rounded-[4px] bg-crit-bg px-4 py-3 text-sm font-medium text-crit">
          {state.error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2.5">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Création…" : "Ouvrir le dossier"}
        </button>
        <Link href="/dossiers" className="btn btn-outline">
          Annuler
        </Link>
      </div>
    </form>
  );
}
