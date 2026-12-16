"use client";

import { useActionState, useState } from "react";
import { slugify } from "@/lib/format";
import { signup } from "./actions";

export function SignupForm({ offre }: { offre?: string }) {
  const [state, action, pending] = useActionState(signup, {});
  const v = state.values ?? {};
  const [name, setName] = useState(v.imprimerie ?? "");
  const [slug, setSlug] = useState(v.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(false);

  return (
    <form action={action} className="flex flex-col gap-[18px]">
      <div className="flex flex-col gap-1">
        <h2 className="text-2xl font-medium tracking-[-0.02em]">Créer votre espace</h2>
        {offre ? <span className="text-[13.5px] text-muted">{offre}</span> : null}
      </div>
      <label className="label">
        Nom de l&apos;imprimerie
        <input
          name="imprimerie"
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (!slugTouched) setSlug(slugify(e.target.value));
          }}
          className="field font-normal"
        />
      </label>
      <label className="label">
        Adresse de votre espace
        <span className="flex items-center rounded-[4px] border border-line-3 bg-white pr-3 focus-within:border-ink">
          <input
            name="slug"
            required
            value={slug}
            onChange={(e) => {
              setSlugTouched(true);
              setSlug(slugify(e.target.value));
            }}
            autoCapitalize="none"
            spellCheck={false}
            className="min-h-[2.875rem] w-full rounded-[4px] bg-transparent px-3.5 text-[15px] font-normal outline-none"
          />
          <span className="mono text-[12.5px] text-muted">.leukcore.app</span>
        </span>
      </label>
      <div className="grid gap-[14px] [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]">
        <label className="label">
          Votre nom
          <input name="nom" required defaultValue={v.nom} autoComplete="name" className="field font-normal" />
        </label>
        <label className="label">
          Adresse e-mail
          <input name="email" type="email" required defaultValue={v.email} autoComplete="email" className="field font-normal" />
        </label>
      </div>
      <label className="label">
        Mot de passe
        <input name="password" type="password" required minLength={10} autoComplete="new-password" className="field font-normal" />
        <span className="text-[12.5px] font-normal text-muted">10 caractères minimum.</span>
      </label>
      {state.error ? (
        <p role="alert" className="rounded-[4px] bg-crit-bg px-3.5 py-3 text-[15px] font-medium text-crit">
          {state.error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="btn btn-ink !min-h-12 !text-[15px]">
        {pending ? "Création…" : "Créer l'espace"}
      </button>
      <p className="text-[13px] text-muted">Vous êtes le responsable de production de cet espace.</p>
    </form>
  );
}
