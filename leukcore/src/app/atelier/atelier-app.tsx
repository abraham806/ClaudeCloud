"use client";

import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FamilleTile } from "@/components/famille";
import { fmtNum, fmtPct, fmtQtyText } from "@/lib/format";
import { proposerProduit } from "./actions";

type Dossier = {
  id: string;
  numero: string;
  titre: string;
  quantite: number;
  posteId: string | null;
  feuillesPrevues: number;
  papierConsomme: number;
  gache: number;
};
type Article = {
  id: string;
  ref: string;
  name: string;
  famille: string;
  unite: "feuille" | "kg" | "l" | "piece" | "m";
  feuillesParRame: number | null;
  emplacement: string | null;
  stockText: string;
};
type Demande = { id: string; clientId: string | null; statut: string; validationAuto: boolean; time: string; article: string; qty: string };
export type AtelierData = {
  userId: string;
  posteId: string | null;
  gacheObjectif: number;
  dossiers: Dossier[];
  articles: Article[];
  demandes: Demande[];
};

type QueueItem = {
  clientId: string;
  dossierId: string | null;
  articleId: string;
  quantite: number;
  motif: Motif;
  label: string;
  createdAt: number;
};
type Motif = "production" | "calage" | "gache" | "maintenance";

const MOTIFS: { v: Motif; l: string }[] = [
  { v: "production", l: "Production" },
  { v: "calage", l: "Calage" },
  { v: "gache", l: "Gâche" },
  { v: "maintenance", l: "Maintenance" },
];
const STEP: Record<string, number> = { demandee: 0, en_preparation: 1, prete: 2, remise: 3, refusee: -1 };
const STEP_LABEL = ["Demandée", "En préparation", "Prête, à récupérer au magasin", "Remise"];
const UNIT_PLURAL: Record<string, string> = { feuille: "feuilles", kg: "kg", l: "litres", piece: "pièces", m: "mètres" };

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** UUID v4, y compris hors HTTPS où crypto.randomUUID n'existe pas. */
function uuid(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** File d'envoi gardée sur la tablette : elle survit à une coupure et à un rechargement. */
function useQueue(userId: string) {
  const key = `leukcore.file.${userId}`;
  const [items, setItems] = useState<QueueItem[]>([]);
  const ref = useRef<QueueItem[]>([]);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "[]") as QueueItem[];
      ref.current = Array.isArray(saved) ? saved : [];
      setItems(ref.current);
    } catch {
      ref.current = [];
    }
  }, [key]);
  const save = useCallback(
    (next: QueueItem[]) => {
      ref.current = next;
      setItems(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* stockage plein : la file reste en mémoire */
      }
    },
    [key],
  );
  return { items, ref, save };
}

export function AtelierApp({ data }: { data: AtelierData }) {
  const router = useRouter();
  const [tab, setTab] = useState<"sortie" | "produit">("sortie");
  const { items: queue, ref: queueRef, save: saveQueue } = useQueue(data.userId);
  const netOnline = useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
  const [unreachable, setUnreachable] = useState(false);
  const online = netOnline && !unreachable;
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "crit"; text: string } | null>(null);
  const flushing = useRef(false);

  const flush = useCallback(async () => {
    if (flushing.current || queueRef.current.length === 0) return;
    flushing.current = true;
    setSending(true);
    const batch = queueRef.current.slice(0, 50);
    try {
      const res = await fetch("/api/atelier/sorties", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          items: batch.map((q) => ({ clientId: q.clientId, dossierId: q.dossierId, articleId: q.articleId, quantite: q.quantite, motif: q.motif })),
        }),
      });
      if (res.status === 401) {
        setNotice({ tone: "crit", text: "Votre session a expiré. Rouvrez le poste avec votre code : les sorties en attente seront envoyées ensuite." });
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const out = (await res.json()) as { accepted: string[]; rejected: { clientId: string; error: string }[] };
      const done = new Set([...out.accepted, ...out.rejected.map((r) => r.clientId)]);
      saveQueue(queueRef.current.filter((q) => !done.has(q.clientId)));
      setUnreachable(false);
      if (out.rejected.length) {
        const first = batch.find((b) => b.clientId === out.rejected[0].clientId);
        setNotice({ tone: "crit", text: `Non envoyée : ${first?.label ?? "une sortie"}. ${out.rejected[0].error}` });
      }
      router.refresh();
    } catch {
      setUnreachable(true);
    } finally {
      flushing.current = false;
      setSending(false);
    }
  }, [queueRef, saveQueue, router]);

  useEffect(() => {
    const goOnline = () => {
      setUnreachable(false);
      void flush();
    };
    window.addEventListener("online", goOnline);
    const first = window.setTimeout(() => void flush(), 0);
    const retry = window.setInterval(() => void flush(), 20000);
    const poll = window.setInterval(() => {
      if (navigator.onLine && queueRef.current.length === 0) router.refresh();
    }, 30000);
    return () => {
      window.removeEventListener("online", goOnline);
      window.clearTimeout(first);
      window.clearInterval(retry);
      window.clearInterval(poll);
    };
  }, [flush, queueRef, router]);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const enqueue = (item: QueueItem) => {
    saveQueue([...queueRef.current, item]);
    setNotice({
      tone: "ok",
      text: online ? `Envoyé au magasin : ${item.label}.` : `Gardé sur la tablette, envoi au retour du réseau : ${item.label}.`,
    });
    void flush();
  };

  const [dossierId, setDossierId] = useState<string>(data.dossiers[0]?.id ?? "");
  const dossier = data.dossiers.find((d) => d.id === dossierId) ?? null;

  return (
    <div className="flex flex-col gap-3.5">
      <div
        role="status"
        className={`flex flex-wrap items-center justify-between gap-3 rounded-[6px] px-[18px] py-3 text-[15px] ${online ? "card" : "bg-cmyk text-ink"}`}
      >
        <span className="flex items-center gap-2.5">
          {online ? <span aria-hidden="true" className="size-2 rounded-full bg-cyan" /> : <WifiIcon off />}
          {online
            ? queue.length
              ? `Connecté, envoi de ${queue.length} sortie${queue.length > 1 ? "s" : ""}…`
              : "Connecté au magasin"
            : `Hors connexion : ${queue.length} sortie${queue.length > 1 ? "s" : ""} gardée${queue.length > 1 ? "s" : ""} sur la tablette, envoi dès le retour du réseau`}
        </span>
        {queue.length ? (
          <button type="button" className="btn btn-outline !min-h-11" disabled={sending} onClick={() => void flush()}>
            {sending ? "Envoi…" : "Réessayer l'envoi"}
          </button>
        ) : null}
      </div>

      <div role="tablist" aria-label="Action" className="card grid grid-cols-2 gap-1 p-1">
        {(
          [
            ["sortie", "Déclarer une sortie"],
            ["produit", "Nouveau produit"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="tab"
            id={`tab-${k}`}
            aria-controls={`panel-${k}`}
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={`btn !min-h-[56px] text-lg ${tab === k ? "btn-ink" : "bg-transparent"}`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-start gap-3.5">
        <section id={`panel-${tab}`} role="tabpanel" aria-labelledby={`tab-${tab}`} className="card min-w-0 flex-[2_1_520px] p-6">
          {tab === "sortie" ? (
            <SortieForm data={data} dossierId={dossierId} setDossierId={setDossierId} onSend={enqueue} notice={notice} clearNotice={() => setNotice(null)} />
          ) : (
            <ProduitForm online={online} />
          )}
        </section>
        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5">
          {dossier ? <DossierCard d={dossier} objectif={data.gacheObjectif} /> : null}
          <MesDemandes demandes={data.demandes} queue={queue} />
        </div>
      </div>
    </div>
  );
}

function SortieForm({
  data,
  dossierId,
  setDossierId,
  onSend,
  notice,
  clearNotice,
}: {
  data: AtelierData;
  dossierId: string;
  setDossierId: (id: string) => void;
  onSend: (item: QueueItem) => void;
  notice: { tone: "ok" | "crit"; text: string } | null;
  clearNotice: () => void;
}) {
  const [query, setQuery] = useState("");
  const [articleId, setArticleId] = useState<string | null>(null);
  const [mode, setMode] = useState<"rame" | "feuille">("rame");
  const [qty, setQty] = useState("1");
  const [motif, setMotif] = useState<Motif>("production");
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const article = data.articles.find((a) => a.id === articleId) ?? null;
  const isPaper = !!article?.feuillesParRame;

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return data.articles.filter((a) => `${a.name} ${a.ref}`.toLowerCase().includes(q)).slice(0, 6);
  }, [query, data.articles]);

  const pick = (a: Article) => {
    setArticleId(a.id);
    setQuery("");
    setMode("rame");
    setQty("1");
    setError(null);
    clearNotice();
  };

  /** Code d'étiquette LeukCore (LK:A:REF) ou référence tapée par un lecteur de codes. */
  const fromCode = (code: string) => {
    const ref = code.trim().replace(/^LK:A:/i, "").toUpperCase();
    const a = data.articles.find((x) => x.ref.toUpperCase() === ref);
    if (a) pick(a);
    else setError(`Aucun article ne correspond au code ${code.trim()}.`);
    return !!a;
  };

  const n = Number(qty.replace(",", "."));
  const stockQty = article && Number.isFinite(n) && n > 0 ? (isPaper && mode === "rame" ? n * (article.feuillesParRame ?? 1) : n) : 0;
  const step = (d: number) => {
    const cur = Number.isFinite(n) ? n : 0;
    setQty(String(Math.max(0, Math.round((cur + d) * 100) / 100)));
  };

  const send = () => {
    if (!article) return setError("Choisissez d'abord un article : scannez son étiquette ou cherchez-le.");
    if (!stockQty) return setError("Indiquez une quantité supérieure à zéro.");
    setError(null);
    onSend({
      clientId: uuid(),
      dossierId: motif === "maintenance" && !dossierId ? null : dossierId || null,
      articleId: article.id,
      quantite: Math.round(stockQty * 1000) / 1000,
      motif,
      label: `${article.name}, ${fmtQtyText(article, stockQty)}`,
      createdAt: Date.now(),
    });
    setArticleId(null);
    setQty("1");
    setMotif("production");
  };

  return (
    <div className="flex flex-col gap-6">
      <label className="flex flex-col gap-2 text-base font-medium">
        Dossier de fabrication
        <select value={dossierId} onChange={(e) => setDossierId(e.target.value)} className="field !min-h-[60px] text-[17px] font-normal">
          {data.dossiers.map((d) => (
            <option key={d.id} value={d.id}>
              {d.numero}, {d.titre}, {fmtNum(d.quantite)} ex.
            </option>
          ))}
          <option value="">Hors dossier (maintenance)</option>
        </select>
      </label>

      <div className="flex flex-col gap-2">
        <span className="text-base font-medium">Article</span>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" className="btn btn-ink !min-h-[60px] px-5 text-base" onClick={() => setScanning(true)}>
            <ScanIcon />
            Scanner l&apos;étiquette
          </button>
          <div className="relative min-w-56 flex-1">
            <label htmlFor="recherche" className="sr-only-lk">
              Chercher un article
            </label>
            <input
              id="recherche"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (/^LK:A:/i.test(query) || data.articles.some((a) => a.ref.toUpperCase() === query.trim().toUpperCase())) fromCode(query);
                else if (results[0]) pick(results[0]);
              }}
              placeholder="ou chercher un article"
              autoComplete="off"
              className="field !min-h-[60px] text-[17px]"
              aria-controls="resultats"
            />
            {results.length ? (
              <ul id="resultats" className="absolute inset-x-0 top-full z-10 mt-1.5 flex flex-col overflow-hidden rounded-[4px] border border-line bg-white shadow-[0_12px_32px_-12px_rgba(22,23,26,.25)]">
                {results.map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => pick(a)} className="flex min-h-14 w-full flex-col items-start justify-center px-4 py-2 text-left hover:bg-paper-3 focus-visible:bg-paper-3">
                      <span className="font-medium">{a.name}</span>
                      <span className="text-sm text-muted">
                        {a.stockText} en stock{a.emplacement ? `, ${a.emplacement}` : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>
        {article ? (
          <div className="flex flex-wrap items-center gap-4 rounded-[4px] border border-line bg-white p-3.5">
            <FamilleTile famille={article.famille} size={56} />
            <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
              <span className="text-lg font-medium">{article.name}</span>
              <span className="text-sm text-muted">{article.emplacement ?? "Emplacement non renseigné"}</span>
            </div>
            <span className="flex flex-col items-end gap-0.5">
              <span className="text-[12.5px] text-muted">en stock</span>
              <span className="mono text-lg">{article.stockText}</span>
            </span>
            <button type="button" className="btn btn-outline" onClick={() => setArticleId(null)}>
              Changer
            </button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-end gap-5">
        <div className="flex flex-col gap-2">
          <span id="q-lbl" className="text-base font-medium">
            Quantité
          </span>
          <div role="group" aria-labelledby="q-lbl" className="flex items-center gap-2">
            <button type="button" aria-label="Retirer 1" onClick={() => step(-1)} className="btn btn-outline !min-h-[60px] !w-[60px] text-2xl">
              −
            </button>
            <input
              aria-labelledby="q-lbl"
              inputMode="decimal"
              value={qty}
              onChange={(e) => setQty(e.target.value.replace(/[^0-9.,]/g, ""))}
              className="field mono !min-h-[60px] !w-28 text-center text-2xl"
            />
            <button type="button" aria-label="Ajouter 1" onClick={() => step(1)} className="btn btn-primary !min-h-[60px] !w-[60px] text-2xl">
              +
            </button>
          </div>
        </div>
        {isPaper ? (
          <div role="group" aria-label="Unité" className="flex gap-0.5 rounded-[4px] bg-neutral-bg p-[3px]">
            {(["rame", "feuille"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={`btn !min-h-[50px] rounded-[3px] px-5 text-base ${mode === m ? "!bg-paper shadow-[0_1px_2px_rgba(22,23,26,.08)]" : "bg-transparent"}`}
              >
                {m === "rame" ? "Rames" : "Feuilles"}
              </button>
            ))}
          </div>
        ) : article ? (
          <span className="pb-4 text-lg text-muted-2">{UNIT_PLURAL[article.unite]}</span>
        ) : null}
        {isPaper && stockQty ? (
          <span className="pb-4 text-muted-2">
            soit <span className="mono">{fmtNum(stockQty)}</span> feuilles
          </span>
        ) : null}
      </div>

      <div className="flex flex-col gap-2">
        <span id="m-lbl" className="text-base font-medium">
          Motif
        </span>
        <div role="radiogroup" aria-labelledby="m-lbl" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MOTIFS.map((m) => (
            <button
              key={m.v}
              type="button"
              role="radio"
              aria-checked={motif === m.v}
              onClick={() => setMotif(m.v)}
              className={`btn !min-h-[56px] text-base ${motif === m.v ? "btn-ink" : "btn-outline"}`}
            >
              {m.l}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p role="alert" className="rounded-[4px] bg-crit-bg px-4 py-3 font-medium text-crit">
          {error}
        </p>
      ) : null}

      <button type="button" onClick={send} className="btn btn-primary btn-lg !min-h-[64px] text-lg">
        Envoyer au magasin
      </button>
      {notice ? (
        <p role="status" className={`rounded-[4px] px-4 py-3 font-medium ${notice.tone === "ok" ? "bg-ok-bg text-ok" : "bg-crit-bg text-crit"}`}>
          {notice.text}
        </p>
      ) : null}

      {scanning ? <ScanDialog onClose={() => setScanning(false)} onCode={(c) => fromCode(c)} /> : null}
    </div>
  );
}

function ProduitForm({ online }: { online: boolean }) {
  const [state, action, pending] = useActionState(proposerProduit, null);
  const [famille, setFamille] = useState("papier");
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={action} className="flex flex-col gap-6">
      <p className="text-muted-2">Un produit manque dans la liste ? Proposez-le : le magasinier le vérifie, lui donne un emplacement et imprime son étiquette.</p>
      <label className="flex flex-col gap-2 text-base font-medium">
        Nom du produit
        <input name="name" required placeholder="Ex. couché mat 170 g" className="field !min-h-[60px] text-[17px] font-normal" />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-base font-medium">Famille</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            ["papier", "Papier"],
            ["encre", "Encre ou vernis"],
            ["plaque", "Plaque"],
            ["consommable", "Consommable"],
          ].map(([v, l]) => (
            <label key={v} className={`btn !min-h-[56px] cursor-pointer text-base ${famille === v ? "btn-ink" : "btn-outline"}`}>
              <input type="radio" name="famille" value={v} checked={famille === v} onChange={() => setFamille(v)} className="sr-only-lk" />
              {l}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap gap-4">
        {famille === "papier" ? (
          <>
            <label className="flex w-40 flex-col gap-2 text-base font-medium">
              Format (cm)
              <input name="format" placeholder="70×100" className="field mono !min-h-[60px] font-normal" />
            </label>
            <label className="flex w-36 flex-col gap-2 text-base font-medium">
              Grammage (g)
              <input name="grammage" inputMode="numeric" className="field mono !min-h-[60px] font-normal" />
            </label>
          </>
        ) : null}
        <label className="flex min-w-48 flex-1 flex-col gap-2 text-base font-medium">
          Unité
          <select name="unite" key={famille} defaultValue={famille === "papier" ? "rame500" : famille === "encre" ? "kg" : "piece"} className="field !min-h-[60px] font-normal">
            <option value="rame500">Rame de 500 f.</option>
            <option value="rame250">Rame de 250 f.</option>
            <option value="rame125">Rame de 125 f.</option>
            <option value="kg">Kilogramme</option>
            <option value="l">Litre</option>
            <option value="piece">Pièce</option>
          </select>
        </label>
      </div>
      {state?.error ? (
        <p role="alert" className="rounded-[4px] bg-crit-bg px-4 py-3 font-medium text-crit">
          {state.error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary btn-lg !min-h-[64px] text-lg" disabled={pending || !online}>
        {pending ? "Envoi…" : online ? "Proposer au magasin" : "Connexion nécessaire pour proposer"}
      </button>
      {state?.ok ? (
        <p role="status" className="rounded-[4px] bg-ok-bg px-4 py-3 font-medium text-ok">
          {state.ok}
        </p>
      ) : null}
    </form>
  );
}

function DossierCard({ d, objectif }: { d: Dossier; objectif: number }) {
  const over = d.feuillesPrevues > 0 && d.gache > objectif;
  return (
    <section aria-labelledby="of-titre" className="card flex flex-col gap-3 p-[22px]">
      <h2 id="of-titre" className="flex flex-col gap-1 text-lg font-medium">
        <span className="mono text-[13px] font-normal text-muted">{d.numero}</span>
        {d.titre}, {fmtNum(d.quantite)} ex.
      </h2>
      {d.feuillesPrevues ? (
        <>
          <div className="flex justify-between border-t border-line-2 pt-3">
            <span className="text-muted-2">Papier prévu</span>
            <span className="mono">{fmtNum(d.feuillesPrevues)} f.</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-2">Déjà sorti</span>
            <span className="mono">{fmtNum(d.papierConsomme)} f.</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-2">Gâche du dossier</span>
            <span className={`chip mono !text-base ${over ? "chip-crit" : "chip-ok"}`}>
              {fmtPct(d.gache)}
              <span className="sr-only-lk">{over ? ", au-dessus de l'objectif" : ", dans l'objectif"}</span>
            </span>
          </div>
          <span className="text-[13px] text-muted">Objectif fixé par le responsable : {fmtPct(objectif)}</span>
        </>
      ) : (
        <span className="text-[13px] text-muted">Pas de papier prévu sur ce dossier.</span>
      )}
    </section>
  );
}

function MesDemandes({ demandes, queue }: { demandes: Demande[]; queue: QueueItem[] }) {
  const sent = new Set(demandes.map((d) => d.clientId));
  const waiting = queue.filter((q) => !sent.has(q.clientId));
  return (
    <section aria-labelledby="h-titre" className="card p-[22px]">
      <h2 id="h-titre" className="mb-1 text-lg font-medium">
        Mes demandes du jour
      </h2>
      {waiting.length === 0 && demandes.length === 0 ? <p className="py-2 text-muted">Aucune demande pour l&apos;instant.</p> : null}
      {waiting.map((q) => (
        <Ligne key={q.clientId} article={q.label} status="En attente d'envoi" step={-2} />
      ))}
      {demandes.map((d) => {
        const s = STEP[d.statut];
        const status = s === -1 ? "Refusée par le magasin" : STEP_LABEL[s] + (d.validationAuto && s > 0 && s < 3 ? ", validée automatiquement" : "");
        return <Ligne key={d.id} article={`${d.article}, ${d.qty}`} time={d.time} status={status} step={s} />;
      })}
    </section>
  );
}

function Ligne({ article, time, status, step }: { article: string; time?: string; status: string; step: number }) {
  return (
    <div className="flex flex-col gap-2 border-t border-line-2 py-3 first-of-type:border-t-0">
      <div className="flex justify-between gap-3">
        <span className="font-medium">{article}</span>
        {time ? <span className="mono text-sm text-muted">{time}</span> : null}
      </div>
      <div aria-hidden="true" className="flex gap-[3px]">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={`h-1 flex-1 rounded-[2px] ${step >= 0 && i <= step ? (step === 3 ? "bg-cyan" : "bg-ink") : step === -2 ? "bg-cmyk" : "bg-track"}`} />
        ))}
      </div>
      <span className={`text-sm ${step === 2 ? "font-medium" : "text-muted-2"}`}>{status}</span>
    </div>
  );
}

type Detector = { detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Lecture du QR de l'étiquette avec la caméra, quand le navigateur le permet. */
function ScanDialog({ onClose, onCode }: { onClose: () => void; onCode: (code: string) => boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const supported = "BarcodeDetector" in window && !!navigator.mediaDevices?.getUserMedia;
  const message = !supported
    ? "Cette tablette ne lit pas les QR codes dans le navigateur. Utilisez la recherche, ou un lecteur de codes branché sur la tablette."
    : cameraError;
  const cb = useRef({ onClose, onCode });
  useEffect(() => {
    cb.current = { onClose, onCode };
  });

  useEffect(() => {
    const dlg = ref.current;
    dlg?.showModal();
    let stream: MediaStream | null = null;
    let timer = 0;
    let stopped = false;
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    if (!BD || !navigator.mediaDevices?.getUserMedia) return () => dlg?.close();
    const detector = new BD({ formats: ["qr_code"] });
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" } })
      .then(async (s) => {
        if (stopped) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        if (!video.current) return;
        video.current.srcObject = s;
        await video.current.play();
        const tick = async () => {
          if (stopped || !video.current) return;
          try {
            const codes = await detector.detect(video.current);
            if (codes[0]?.rawValue) {
              if (cb.current.onCode(codes[0].rawValue)) return cb.current.onClose();
            }
          } catch {
            /* image pas prête */
          }
          timer = window.setTimeout(tick, 250);
        };
        void tick();
      })
      .catch(() => setCameraError("La caméra n'est pas accessible. Autorisez-la dans le navigateur, ou utilisez la recherche."));
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      dlg?.close();
    };
  }, []);

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="scan-titre" className="m-auto w-[min(560px,92vw)] rounded-[6px] bg-white p-6 backdrop:bg-ink/70">
      <div className="flex flex-col gap-4">
        <h2 id="scan-titre" className="text-xl font-medium">
          Scanner l&apos;étiquette
        </h2>
        {message ? <p className="text-muted-2">{message}</p> : <video ref={video} muted playsInline className="aspect-[4/3] w-full rounded-[6px] bg-ink object-cover" />}
        <button type="button" className="btn btn-outline !min-h-[56px]" onClick={onClose}>
          Fermer
        </button>
      </div>
    </dialog>
  );
}

function WifiIcon({ off }: { off: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M2 9a15 15 0 0 1 20 0M5.5 12.5a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
      <circle cx="12" cy="19.5" r="1.5" fill="currentColor" />
      {off ? <path d="M3 3l18 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /> : null}
    </svg>
  );
}

function ScanIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 8V4h4M17 4h4v4M21 16v4h-4M7 20H3v-4M7 7h4v4H7zM13 13h4v4h-4zM13 7h4M7 17h3" stroke="var(--color-cmyk)" strokeWidth="2" fill="none" />
    </svg>
  );
}
