"use client";

import { useMemo, useState } from "react";

export type LabelItem = { id: string; name: string; code: string; where: string; svg: string };

type Kind = "articles" | "emplacements";
type Support = "a4" | "rouleau";

const SUPPORTS: { v: Support; label: string; hint: string }[] = [
  { v: "a4", label: "Planche A4", hint: "24 étiquettes de 70×37 mm" },
  { v: "rouleau", label: "Rouleau thermique", hint: "Étiquettes de 50×30 mm" },
];

export function LabelStudio({ articles, emplacements, preselect }: { articles: LabelItem[]; emplacements: LabelItem[]; preselect: string[] }) {
  const [kind, setKind] = useState<Kind>("articles");
  const [support, setSupport] = useState<Support>("a4");
  const [selected, setSelected] = useState<Set<string>>(() => new Set(preselect.length ? preselect : articles.slice(0, 6).map((a) => a.id)));
  const [copies, setCopies] = useState(1);
  const [filter, setFilter] = useState("");
  const list = kind === "articles" ? articles : emplacements;
  const visible = list.filter((i) => `${i.name} ${i.code}`.toLowerCase().includes(filter.trim().toLowerCase()));
  const chosen = list.filter((i) => selected.has(i.id));
  const labels = useMemo(() => chosen.flatMap((i) => Array.from({ length: copies }, (_, k) => ({ ...i, key: `${i.id}-${k}` }))), [chosen, copies]);
  const sheets = support === "a4" ? Math.max(1, Math.ceil(labels.length / 24)) : 0;

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  return (
    <div className="flex flex-wrap items-start gap-5">
      <style>{support === "a4" ? "@page { size: A4; margin: 0 }" : "@page { size: 50mm 30mm; margin: 0 }"}</style>
      <section aria-label="Réglages" className="no-print card flex min-w-0 flex-[1_1_340px] flex-col gap-5 p-5">
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">Quoi étiqueter</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["articles", "Articles", "Le QR ouvre la sortie"],
                ["emplacements", "Emplacements", "Allées, étagères, armoires"],
              ] as const
            ).map(([v, l, h]) => (
              <label key={v} className="flex cursor-pointer flex-col gap-0.5 rounded-xl border border-line p-3 has-[:checked]:border-ink has-[:checked]:bg-cmyk-tint">
                <input
                  type="radio"
                  name="kind"
                  className="sr-only-lk"
                  checked={kind === v}
                  onChange={() => {
                    setKind(v);
                    setSelected(new Set());
                  }}
                />
                <span className="font-semibold">{l}</span>
                <span className="text-sm text-muted">{h}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">Support</legend>
          <div className="grid grid-cols-2 gap-2">
            {SUPPORTS.map((s) => (
              <label key={s.v} className="flex cursor-pointer flex-col gap-0.5 rounded-xl border border-line p-3 has-[:checked]:border-ink has-[:checked]:bg-cmyk-tint">
                <input type="radio" name="support" className="sr-only-lk" checked={support === s.v} onChange={() => setSupport(s.v)} />
                <span className="font-semibold">{s.label}</span>
                <span className="text-sm text-muted">{s.hint}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-semibold">
            {kind === "articles" ? "Articles" : "Emplacements"} ({selected.size} choisi{selected.size > 1 ? "s" : ""})
          </legend>
          <div className="flex gap-2">
            <label htmlFor="filtre" className="sr-only-lk">
              Filtrer
            </label>
            <input id="filtre" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrer" className="field !min-h-10 flex-1 !py-2" />
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setSelected(new Set(visible.map((v) => v.id)))}>
              Tout
            </button>
            <button type="button" className="btn btn-sm btn-outline" onClick={() => setSelected(new Set())}>
              Aucun
            </button>
          </div>
          <div className="flex max-h-80 flex-col overflow-y-auto rounded-xl border border-line-2">
            {visible.map((i) => (
              <label key={i.id} className="flex cursor-pointer items-center gap-3 border-b border-line-2 px-3 py-2.5 last:border-b-0 hover:bg-paper-2">
                <input type="checkbox" checked={selected.has(i.id)} onChange={() => toggle(i.id)} className="size-4 accent-ink" />
                <span className="flex flex-col">
                  <span className="font-medium">{i.name}</span>
                  <span className="mono text-xs text-muted">{i.code}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-center gap-3">
          <span id="c-lbl" className="font-semibold">
            Exemplaires de chaque
          </span>
          <div role="group" aria-labelledby="c-lbl" className="flex items-center gap-2">
            <button type="button" aria-label="Moins" className="btn btn-outline !w-11" onClick={() => setCopies((c) => Math.max(1, c - 1))}>
              −
            </button>
            <output className="mono w-8 text-center text-lg">{copies}</output>
            <button type="button" aria-label="Plus" className="btn btn-outline !w-11" onClick={() => setCopies((c) => Math.min(50, c + 1))}>
              +
            </button>
          </div>
        </div>
        <button type="button" className="btn btn-primary btn-lg" disabled={!labels.length} onClick={() => window.print()}>
          Imprimer {labels.length} étiquette{labels.length > 1 ? "s" : ""}
          {support === "a4" ? `, ${sheets} planche${sheets > 1 ? "s" : ""}` : ""}
        </button>
      </section>

      <section aria-label="Aperçu" className="print-area flex min-w-0 flex-[2_1_520px] flex-col items-center gap-3">
        {labels.length === 0 ? (
          <p className="no-print card w-full p-10 text-center text-muted">Choisissez des {kind} pour voir l&apos;aperçu.</p>
        ) : support === "a4" ? (
          Array.from({ length: sheets }, (_, s) => (
            <div key={s} className="etq-sheet">
              {labels.slice(s * 24, s * 24 + 24).map((l) => (
                <Label key={l.key} l={l} size="a4" />
              ))}
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center gap-2">
            {labels.map((l) => (
              <div key={l.key} className="etq-roll">
                <Label l={l} size="roll" />
              </div>
            ))}
          </div>
        )}
        <span className="no-print text-sm text-muted">
          {support === "a4" ? `Planche A4, 24 étiquettes de 70×37 mm, ${labels.length} utilisée${labels.length > 1 ? "s" : ""}` : `Rouleau thermique 50×30 mm, ${labels.length} étiquette${labels.length > 1 ? "s" : ""}`}
        </span>
      </section>
    </div>
  );
}

function Label({ l, size }: { l: LabelItem; size: "a4" | "roll" }) {
  return (
    <div className={size === "a4" ? "etq etq-a4" : "etq etq-r"}>
      <div className="etq-qr" dangerouslySetInnerHTML={{ __html: l.svg }} />
      <div className="etq-text">
        <span className="etq-name">{l.name}</span>
        <span className="etq-code">{l.code}</span>
        {l.where ? <span className="etq-where">{l.where}</span> : null}
      </div>
    </div>
  );
}
