"use client";

import { useActionState } from "react";
import type { ActionResult } from "@/lib/action-result";
import { QtyInput } from "./qty-input";

type Props = {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  id: string;
  name: string;
  emplacement: string | null;
  feuillesParRame: number | null;
  unitLabel: string;
};

export function ComptageForm({ action, id, name, emplacement, feuillesParRame, unitLabel }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-4 border-t border-line-2 py-4">
      <input type="hidden" name="id" value={id} />
      <div className="flex min-w-56 flex-1 flex-col gap-1">
        <span className="font-semibold">{name}</span>
        <span className="text-sm text-muted">{emplacement ?? "Emplacement non renseigné"}</span>
      </div>
      <QtyInput name="compte" label="Quantité comptée" feuillesParRame={feuillesParRame} unitLabel={unitLabel} />
      <div className="flex flex-col gap-1">
        <button type="submit" className="btn btn-ink" disabled={pending}>
          {pending ? "Enregistrement…" : "Valider le comptage"}
        </button>
        {state?.error ? (
          <span role="alert" className="text-sm text-crit">
            {state.error}
          </span>
        ) : null}
      </div>
    </form>
  );
}
