"use client";

import { useActionState, useState } from "react";
import type { ActionResult } from "@/lib/action-result";

type Props = {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  id: string;
  quantite: number;
  feuillesParRame: number | null;
  unitLabel: string;
  label: string;
};

/** Modifie la quantité d'une ligne de bon préparé, en rames pour le papier. */
export function LigneForm({ action, id, quantite, feuillesParRame, unitLabel, label }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [editing, setEditing] = useState(false);
  const rames = feuillesParRame ? quantite / feuillesParRame : null;
  if (!editing) {
    return (
      <button type="button" className="text-[13px] text-muted-2 underline underline-offset-2" onClick={() => setEditing(true)}>
        Modifier
      </button>
    );
  }
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={id} />
      {feuillesParRame ? <input type="hidden" name="mode" value="rame" /> : null}
      <input
        name="quantite"
        aria-label={`Nouvelle quantité pour ${label}`}
        inputMode="decimal"
        defaultValue={String(rames !== null && Number.isInteger(rames) ? rames : quantite)}
        className="field mono !min-h-9 !w-24 !py-1"
        autoFocus
      />
      <span className="text-sm text-muted">{feuillesParRame ? "rames" : unitLabel}</span>
      <button type="submit" className="btn btn-sm btn-ink !min-h-9" disabled={pending}>
        OK
      </button>
      <button type="button" className="btn btn-sm !min-h-9" onClick={() => setEditing(false)}>
        Annuler
      </button>
      {state?.error ? (
        <span role="alert" className="w-full text-sm text-crit">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}
