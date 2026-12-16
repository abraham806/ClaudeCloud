"use client";

import { useActionState, useState } from "react";
import type { ActionResult } from "@/lib/action-result";

type Props = { action: (prev: ActionResult, form: FormData) => Promise<ActionResult>; id: string; date: string };

/** Restauration en deux temps : on explique, puis on fait taper le mot pour confirmer. */
export function RestoreForm({ action, id, date }: Props) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState(action, null);
  if (state?.ok) return <span className="chip chip-ok">Restaurée</span>;
  if (!open) {
    return (
      <button type="button" className="btn btn-sm btn-outline" onClick={() => setOpen(true)}>
        Restaurer
      </button>
    );
  }
  return (
    <form action={formAction} role="alertdialog" aria-labelledby={`r-${id}`} className="flex w-[320px] flex-col gap-2 rounded-xl bg-cmyk-tint p-3 text-left ring-1 ring-cmyk-soft">
      <input type="hidden" name="id" value={id} />
      <span id={`r-${id}`} className="font-semibold">
        Revenir à la sauvegarde du {date} ?
      </span>
      <span className="whitespace-normal text-sm text-muted-2">
        Le stock, les dossiers, demandes et commandes saisis depuis seront retirés. Une copie de l&apos;état actuel est gardée avant.
      </span>
      <label className="flex flex-col gap-1 text-sm font-semibold">
        Tapez RESTAURER pour confirmer
        <input name="confirmation" autoComplete="off" className="field mono !min-h-10 !py-1.5" />
      </label>
      <div className="flex gap-2">
        <button type="button" className="btn btn-sm btn-outline" onClick={() => setOpen(false)}>
          Annuler
        </button>
        <button type="submit" className="btn btn-sm btn-ink" disabled={pending}>
          {pending ? "Restauration…" : "Oui, restaurer"}
        </button>
      </div>
      {state?.error ? (
        <span role="alert" className="text-sm text-crit">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}
