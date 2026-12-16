"use client";

import { useActionState, useState } from "react";
import { slugify } from "@/lib/format";
import { signup } from "./actions";

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, {});
  const v = state.values ?? {};
  const [name, setName] = useState(v.imprimerie ?? "");
  const [slug, setSlug] = useState(v.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(false);

  return (
    <form action={action} className="flex flex-col gap-4">
      <h2 className="text-2xl font-bold tracking-[-0.02em]">Créer votre espace</h2>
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
        <span className="flex items-center rounded-xl border-[1.5px] border-[#c9c9c2] bg-white pr-3 focus-within:border-ink">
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
            className="min-h-[2.875rem] w-full rounded-xl bg-transparent px-3.5 text-[15px] font-normal outline-none"
          />
          <span className="mono text-sm text-muted">.leukcore.app</span>
        </span>
      </label>
      <label className="label">
        Votre nom
        <input name="nom" required defaultValue={v.nom} autoComplete="name" className="field font-normal" />
      </label>
      <label className="label">
        Adresse e-mail
        <input name="email" type="email" required defaultValue={v.email} autoComplete="email" className="field font-normal" />
      </label>
      <label className="label">
        Mot de passe
        <input name="password" type="password" required minLength={10} autoComplete="new-password" className="field font-normal" />
        <span className="text-sm font-normal text-muted">10 caractères minimum.</span>
      </label>
      {state.error ? (
        <p role="alert" className="rounded-lg bg-crit-bg px-3.5 py-3 text-[15px] font-semibold text-crit">
          {state.error}
        </p>
      ) : null}
      <button type="submit" disabled={pending} className="btn btn-primary !min-h-12 !text-base">
        {pending ? "Création…" : "Créer l'espace"}
      </button>
      <p className="text-sm text-muted-2">Vous êtes le responsable de production de cet espace.</p>
    </form>
  );
}
