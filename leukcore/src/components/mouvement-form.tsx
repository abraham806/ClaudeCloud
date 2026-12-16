"use client";

import { submitWithoutReset } from "./use-form-submit";
import Link from "next/link";
import { useActionState, useState } from "react";
import { QtyInput } from "./qty-input";

export type ArticleOption = {
  id: string;
  name: string;
  ref: string;
  stockText: string;
  unite: string;
  unitLabel: string;
  feuillesParRame: number | null;
};

type FormState = { error?: string; values?: Record<string, string> } | null;

type Props = {
  kind: "reception" | "sortie";
  action: (prev: FormState, form: FormData) => Promise<FormState>;
  articles: ArticleOption[];
  dossiers?: { id: string; label: string; posteId: string | null }[];
  postes?: { id: string; name: string }[];
  defaultArticleId?: string;
};

const MOTIFS = [
  { v: "production", l: "Production" },
  { v: "calage", l: "Calage" },
  { v: "gache", l: "Gâche" },
  { v: "maintenance", l: "Maintenance" },
];

export function MouvementForm({ kind, action, articles, dossiers = [], postes = [], defaultArticleId }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const v = state?.values ?? {};
  const [articleId, setArticleId] = useState(v.articleId ?? defaultArticleId ?? "");
  const [posteId, setPosteId] = useState(v.posteId ?? "");
  const article = articles.find((a) => a.id === articleId);

  return (
    <form action={formAction} onSubmit={submitWithoutReset(formAction)} className="card flex max-w-2xl flex-col gap-5 p-6">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="articleId" className="label">
          Article
        </label>
        <select
          id="articleId"
          name="articleId"
          required
          value={articleId}
          onChange={(e) => setArticleId(e.target.value)}
          className="field"
        >
          <option value="">Choisir un article</option>
          {articles.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} ({a.ref})
            </option>
          ))}
        </select>
        {article ? <span className="text-sm text-muted">En stock : {article.stockText}</span> : null}
      </div>

      <QtyInput key={article?.id ?? "none"} feuillesParRame={article?.feuillesParRame ?? null} unitLabel={article?.unitLabel ?? ""} defaultValue={v.quantite} defaultMode={v.mode} />

      {kind === "reception" ? (
        <div className="flex flex-wrap gap-4">
          <div className="flex min-w-48 flex-1 flex-col gap-1.5">
            <label htmlFor="lot" className="label">
              Numéro de lot <span className="font-normal text-muted">(facultatif)</span>
            </label>
            <input id="lot" name="lot" defaultValue={v.lot} className="field" autoComplete="off" />
          </div>
          <div className="flex min-w-48 flex-1 flex-col gap-1.5">
            <label htmlFor="peremption" className="label">
              Date de péremption <span className="font-normal text-muted">(facultatif)</span>
            </label>
            <input id="peremption" name="peremption" type="date" defaultValue={v.peremption} className="field" />
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap gap-4">
            <div className="flex min-w-48 flex-1 flex-col gap-1.5">
              <label htmlFor="dossierId" className="label">
                Dossier de fabrication
              </label>
              <select
                id="dossierId"
                name="dossierId"
                defaultValue={v.dossierId ?? ""}
                className="field"
                onChange={(e) => {
                  const d = dossiers.find((x) => x.id === e.target.value);
                  if (d?.posteId) setPosteId(d.posteId);
                }}
              >
                <option value="">Sans dossier</option>
                {dossiers.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex min-w-48 flex-1 flex-col gap-1.5">
              <label htmlFor="posteId" className="label">
                Machine
              </label>
              <select id="posteId" name="posteId" value={posteId} onChange={(e) => setPosteId(e.target.value)} className="field">
                <option value="">Aucune</option>
                {postes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <fieldset className="flex flex-col gap-1.5">
            <legend className="label mb-1.5">Motif</legend>
            <div className="flex flex-wrap gap-2">
              {MOTIFS.map((m) => (
                <label key={m.v} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[4px] border border-line bg-white px-3.5 has-[:checked]:border-ink has-[:checked]:bg-cmyk-tint">
                  <input type="radio" name="motif" value={m.v} defaultChecked={(v.motif ?? "production") === m.v} className="accent-ink" />
                  {m.l}
                </label>
              ))}
            </div>
          </fieldset>
        </>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="note" className="label">
          Note <span className="font-normal text-muted">(facultatif)</span>
        </label>
        <input id="note" name="note" defaultValue={v.note} className="field" maxLength={200} autoComplete="off" />
      </div>

      {state?.error ? (
        <p role="alert" className="rounded-[4px] bg-crit-bg px-4 py-3 text-sm font-medium text-crit">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2.5">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Enregistrement…" : kind === "reception" ? "Enregistrer l'entrée" : "Enregistrer la sortie"}
        </button>
        <Link href="/stock" className="btn btn-outline">
          Annuler
        </Link>
      </div>
    </form>
  );
}
