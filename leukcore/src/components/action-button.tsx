"use client";

import { useActionState, type ReactNode } from "react";
import type { ActionResult } from "@/lib/action-result";

type Props = {
  action: (prev: ActionResult, form: FormData) => Promise<ActionResult>;
  fields?: Record<string, string>;
  children: ReactNode;
  className?: string;
  /** Message affiché avant d'agir ; l'action n'a lieu que si l'on confirme. */
  confirm?: string;
  pendingLabel?: string;
  /** Affiche aussi le message de réussite (un code provisoire, par exemple). */
  showOk?: boolean;
};

/** Un bouton qui lance une action serveur et affiche son erreur juste à côté. */
export function ActionButton({ action, fields = {}, children, className = "btn btn-sm btn-ink", confirm, pendingLabel, showOk = false }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className="flex flex-col items-end gap-1"
    >
      {Object.entries(fields).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <button type="submit" className={className} disabled={pending}>
        {pending && pendingLabel ? pendingLabel : children}
      </button>
      {showOk && state?.ok ? (
        <span role="status" className="mono max-w-72 text-right text-sm font-medium text-ok">
          {state.ok}
        </span>
      ) : null}
      {state?.error ? (
        <span role="alert" className="max-w-64 text-right text-sm text-crit">
          {state.error}
        </span>
      ) : null}
    </form>
  );
}
