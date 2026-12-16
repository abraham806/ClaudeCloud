"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { loginAtelier, loginBureau, type LoginState } from "./actions";

const SLUG_KEY = "leukcore.slug";

export function LoginPanel() {
  const [mode, setMode] = useState<"bureau" | "atelier">("bureau");
  const [slug, setSlug] = useState("");

  useEffect(() => {
    // Lecture unique du stockage local, après l'hydratation.
    const saved = window.localStorage.getItem(SLUG_KEY);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setSlug(saved);
    if (window.location.hash === "#atelier") setMode("atelier");
  }, []);

  const remember = (value: string) => {
    setSlug(value);
    window.localStorage.setItem(SLUG_KEY, value.trim().toLowerCase());
  };

  return (
    <div className="flex flex-col gap-6">
      <div role="tablist" aria-label="Type de connexion" className="grid grid-cols-2 gap-0.5 rounded-[4px] bg-neutral-bg p-[3px]">
        {(["bureau", "atelier"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`btn !min-h-[38px] rounded-[3px] ${mode === m ? "!bg-paper shadow-[0_1px_2px_rgba(22,23,26,.08)]" : "bg-transparent"}`}
          >
            {m === "bureau" ? "Bureau" : "Atelier"}
          </button>
        ))}
      </div>
      <label className="label">
        Imprimerie
        <span className="flex items-center rounded-[4px] border border-line-3 bg-white pr-3 focus-within:border-ink">
          <input
            name="slug-visible"
            value={slug}
            onChange={(e) => remember(e.target.value)}
            autoComplete="organization"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="mon-imprimerie"
            className="min-h-[2.875rem] w-full rounded-[4px] bg-transparent px-3.5 text-[15px] font-normal outline-none"
          />
          <span className="mono text-[12.5px] text-muted">.leukcore.app</span>
        </span>
      </label>
      {mode === "bureau" ? <BureauForm slug={slug} /> : <AtelierForm slug={slug} />}
    </div>
  );
}

function ErrorText({ state }: { state: LoginState }) {
  if (!state.error) return null;
  return (
    <p role="alert" className="rounded-[4px] bg-crit-bg px-3.5 py-3 text-[15px] font-medium text-crit">
      {state.error}
    </p>
  );
}

function BureauForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(loginBureau, {});
  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="slug" value={slug} />
      <label className="label">
        Adresse e-mail
        <input name="email" type="email" required autoComplete="email" defaultValue={state.email} className="field font-normal" />
      </label>
      <label className="label">
        Mot de passe
        <input name="password" type="password" required autoComplete="current-password" className="field font-normal" />
      </label>
      <ErrorText state={state} />
      <button type="submit" disabled={pending} className="btn btn-ink btn-lg !min-h-12 !text-base">
        {pending ? "Connexion…" : "Se connecter"}
      </button>
      <p className="text-sm text-muted-2">Mot de passe oublié ? Votre responsable peut le réinitialiser.</p>
    </form>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "C", "0", "←"];

function AtelierForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(loginAtelier, {});
  const [pin, setPin] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (pin.length === 4) formRef.current?.requestSubmit();
  }, [pin]);

  // Code refusé : on vide le clavier (ajustement pendant le rendu, sans effet).
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.error) setPin("");
  }

  const press = (k: string) => {
    if (pending) return;
    if (k === "C") setPin("");
    else if (k === "←") setPin((p) => p.slice(0, -1));
    else setPin((p) => (p.length < 4 ? p + k : p));
  };

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-5">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="pin" value={pin} />
      <div className="flex flex-col items-center gap-3">
        <span id="pin-label" className="text-base font-medium">
          Votre code PIN
        </span>
        <div role="status" aria-labelledby="pin-label" aria-live="polite" className="flex gap-3">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`size-3.5 rounded-full shadow-[inset_0_0_0_1.5px_var(--color-ink)] ${i < pin.length ? "bg-ink" : "bg-transparent"}`}
            />
          ))}
          <span className="sr-only-lk">{pin.length} chiffres saisis sur 4</span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2.5">
        {KEYS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => press(k)}
            aria-label={k === "C" ? "Effacer" : k === "←" ? "Retirer un chiffre" : k}
            className={`btn mono min-h-[54px] text-xl !font-normal ${k === "C" || k === "←" ? "bg-neutral-bg" : "border border-line-3 bg-white"}`}
          >
            {k}
          </button>
        ))}
      </div>
      <ErrorText state={state} />
      {pending ? <p className="text-center font-medium">Ouverture du poste…</p> : null}
    </form>
  );
}
