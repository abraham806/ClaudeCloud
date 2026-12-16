"use client";

import { useId, useState } from "react";

type Props = {
  name?: string;
  /** Nombre de feuilles par rame : affiche le choix rames ou feuilles. */
  feuillesParRame: number | null;
  unitLabel: string;
  defaultValue?: string;
  defaultMode?: string;
  label?: string;
  required?: boolean;
  size?: "md" | "lg";
};

/** Saisie d'une quantité, en rames ou en feuilles pour le papier. */
export function QtyInput({ name = "quantite", feuillesParRame, unitLabel, defaultValue, defaultMode, label = "Quantité", required = true, size = "md" }: Props) {
  const id = useId();
  const [mode, setMode] = useState(defaultMode === "feuille" ? "feuille" : "rame");
  const paper = !!feuillesParRame;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id={id}
          name={name}
          inputMode="decimal"
          autoComplete="off"
          required={required}
          defaultValue={defaultValue}
          pattern="[0-9]+([.,][0-9]+)?"
          className={`field mono !w-36 ${size === "lg" ? "!min-h-14 text-2xl" : ""}`}
        />
        {paper ? (
          <div role="radiogroup" aria-label="Unité" className="flex rounded-[4px] border border-line bg-white p-[3px]">
            {(["rame", "feuille"] as const).map((m) => (
              <label key={m} className={`cursor-pointer rounded-[9px] px-3 py-2 text-sm font-medium ${mode === m ? "bg-ink text-paper" : "text-ink"}`}>
                <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="sr-only-lk" />
                {m === "rame" ? "Rames" : "Feuilles"}
              </label>
            ))}
          </div>
        ) : (
          <span className="text-muted">{unitLabel}</span>
        )}
      </div>
      {paper && mode === "rame" ? <span className="text-sm text-muted">1 rame = {feuillesParRame} feuilles</span> : null}
    </div>
  );
}
