"use client";

import { useActionState, useState, type ReactNode } from "react";
import type { ActionResult } from "@/lib/action-result";
import { submitWithoutReset } from "./use-form-submit";

/** Formulaire d'administration : message de réussite ou d'erreur sous le bouton. */
export function ActionForm({
  action,
  children,
  submitLabel,
  className = "flex flex-col gap-4",
  resetOnSuccess = false,
  okMono = false,
}: {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  children: ReactNode;
  submitLabel: string;
  className?: string;
  resetOnSuccess?: boolean;
  /** Le message de réussite contient un code ou un mot de passe à recopier. */
  okMono?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} onSubmit={resetOnSuccess ? undefined : submitWithoutReset(formAction)} className={className}>
      {children}
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Enregistrement…" : submitLabel}
        </button>
        {state?.ok ? (
          <span role="status" className={`${okMono ? "mono " : ""}rounded-[4px] bg-ok-bg px-3 py-2 text-sm font-medium text-ok`}>
            {state.ok}
          </span>
        ) : null}
        {state?.error ? (
          <span role="alert" className="text-sm font-medium text-crit">
            {state.error}
          </span>
        ) : null}
      </div>
    </form>
  );
}

export function InviteFields({ postes }: { postes: { id: string; name: string }[] }) {
  const [role, setRole] = useState("conducteur");
  const [mode, setMode] = useState("pin");
  const pinAllowed = role === "conducteur" || role === "magasinier";
  const effMode = role === "conducteur" ? "pin" : pinAllowed ? mode : "password";
  return (
    <>
      <div className="flex flex-wrap gap-4">
        <label className="label min-w-56 flex-1">
          Nom ou poste
          <input name="name" required placeholder="Conducteur presse numérique" className="field font-normal" />
        </label>
        <label className="label w-52">
          Rôle
          <select name="role" value={role} onChange={(e) => setRole(e.target.value)} className="field font-normal">
            <option value="conducteur">Conducteur</option>
            <option value="magasinier">Magasinier</option>
            <option value="responsable">Responsable</option>
            <option value="lecture">Lecture seule</option>
          </select>
        </label>
      </div>
      {role === "magasinier" ? (
        <fieldset className="flex gap-4 text-sm">
          <legend className="label mb-1.5">Connexion</legend>
          <label className="flex items-center gap-2">
            <input type="radio" checked={mode === "password"} onChange={() => setMode("password")} className="accent-ink" /> E-mail et mot de passe
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" checked={mode === "pin"} onChange={() => setMode("pin")} className="accent-ink" /> Code PIN
          </label>
        </fieldset>
      ) : null}
      <input type="hidden" name="mode" value={effMode} />
      <div className="flex flex-wrap gap-4">
        {effMode === "password" ? (
          <label className="label min-w-56 flex-1">
            E-mail
            <input name="email" type="email" required autoComplete="off" className="field font-normal" />
          </label>
        ) : (
          <label className="label w-52">
            Code PIN (4 chiffres)
            <input name="pin" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} placeholder="Laisser vide : généré" autoComplete="off" className="field mono font-normal" />
          </label>
        )}
        {role === "conducteur" || role === "magasinier" ? (
          <label className="label min-w-56 flex-1">
            Poste
            <select name="posteId" defaultValue="" className="field font-normal">
              <option value="">Aucun</option>
              {postes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <p className="text-sm text-muted-2">Le mot de passe ou le code s&apos;affiche une seule fois : notez-le pour le transmettre.</p>
    </>
  );
}
