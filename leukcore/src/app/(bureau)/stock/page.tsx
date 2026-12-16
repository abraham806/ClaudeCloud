import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { EmptyState, LoadingBlock, PageHeader, SectionTitle } from "@/components/page-header";
import type { Famille } from "@/db/schema";
import { requireUser } from "@/lib/auth/session";
import {
  articlesAvecEcart,
  ensureComptagesDuJour,
  listComptages,
  listDemandes,
  listPropositions,
  receptionsAttendues,
  type DemandeRow,
} from "@/lib/data/magasin";
import { getOrg } from "@/lib/data/org";
import { listArticles, reorderList, type StockRow } from "@/lib/data/stock";
import { fmtDate, fmtDayLong, fmtDayShort, fmtQty, fmtQtyText, fmtTime, isoDay } from "@/lib/format";
import {
  accepterProposition,
  marquerPrete,
  refuserDemande,
  refuserProposition,
  remettreDemande,
  validerDemande,
} from "./actions";

export const metadata: Metadata = { title: "Stock" };

const FILTRES: { key: string; label: string; familles?: Famille[] }[] = [
  { key: "tout", label: "Tout" },
  { key: "papiers", label: "Papiers", familles: ["papier", "bobine"] },
  { key: "encres", label: "Encres et vernis", familles: ["encre", "vernis"] },
  { key: "plaques", label: "Plaques", familles: ["plaque"] },
  { key: "consommables", label: "Consommables", familles: ["consommable", "autre"] },
  { key: "seuil", label: "Sous le seuil" },
];

const OK_MESSAGES: Record<string, string> = {
  reception: "Réception enregistrée, le stock est à jour.",
  sortie: "Sortie enregistrée, le stock est à jour.",
  article: "Article enregistré.",
};

export default function StockPage({ searchParams }: PageProps<"/stock">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Stock searchParams={searchParams} />
    </Suspense>
  );
}

async function Stock({ searchParams }: { searchParams: PageProps<"/stock">["searchParams"] }) {
  const user = await requireUser(["responsable", "magasinier"]);
  const sp = await searchParams;
  const org = await getOrg(user.orgId);
  const tz = org.timezone;
  const now = new Date();
  const jour = isoDay(now, tz);
  const filtre = FILTRES.find((f) => f.key === sp.f) ?? FILTRES[0];
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const startOfDay = new Date(now.getTime() - 18 * 3600000);

  await ensureComptagesDuJour(user.orgId, jour);
  const [demandes, rows, reorder, ecarts, comptes, receptions, propositions] = await Promise.all([
    listDemandes(user.orgId, startOfDay),
    listArticles(user.orgId, { famille: filtre.familles }),
    reorderList(user.orgId, now, 7),
    articlesAvecEcart(user.orgId, now),
    listComptages(user.orgId, jour),
    receptionsAttendues(user.orgId),
    listPropositions(user.orgId),
  ]);
  const aCommander = new Set(reorder.filter((r) => !r.commandeEnCours).map((r) => r.articleId));
  let articles = filtre.key === "seuil" ? rows.filter((a) => a.stock < a.seuil) : rows;
  if (q) articles = articles.filter((a) => `${a.name} ${a.ref} ${a.emplacement ?? ""}`.toLowerCase().includes(q));
  const faits = comptes.filter((c) => c.compteAt).length;
  const ok = typeof sp.ok === "string" ? OK_MESSAGES[sp.ok] : undefined;

  return (
    <>
      <PageHeader
        title="Stock"
        sub={`${org.name}, ${fmtDayLong(now, tz)}`}
        actions={
          <>
            <Link href="/stock/reception" className="btn btn-primary">
              Nouvelle réception
            </Link>
            <Link href="/stock/sortie" className="btn btn-outline">
              Sortie manuelle
            </Link>
            <Link href="/stock/articles/nouveau" className="btn btn-outline">
              Nouvel article
            </Link>
          </>
        }
      />

      {ok ? (
        <p role="status" className="rounded-xl bg-ok-bg px-4 py-3 font-semibold text-ok">
          {ok}
        </p>
      ) : null}

      <section id="demandes" aria-labelledby="d-titre" className="card px-[22px] pb-1.5 pt-5">
        <SectionTitle id="d-titre" aside="Les consommables courants sont validés automatiquement">
          Demandes de l&apos;atelier
        </SectionTitle>
        <div className="mt-2 flex flex-col">
          {demandes.length === 0 ? (
            <p className="border-t border-line-2 py-4 text-sm text-muted">Aucune demande en attente. Les demandes des tablettes apparaissent ici.</p>
          ) : (
            demandes.map((d) => <DemandeLigne key={d.id} d={d} tz={tz} />)
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-4">
        <section aria-labelledby="i-titre" className="card min-w-0 flex-[2_1_600px] px-2.5 pb-2 pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3 px-3 pb-3">
            <h2 id="i-titre" className="text-[19px] font-bold">Inventaire</h2>
            <form role="search" className="flex items-center gap-2" action="/stock">
              {filtre.key !== "tout" ? <input type="hidden" name="f" value={filtre.key} /> : null}
              <label htmlFor="q" className="sr-only-lk">Chercher un article</label>
              <input id="q" name="q" defaultValue={q} placeholder="Chercher un article" className="field !min-h-10 !w-56 !py-2" />
            </form>
          </div>
          <div role="group" aria-label="Filtrer par famille" className="flex flex-wrap gap-1.5 px-3 pb-3">
            {FILTRES.map((f) => (
              <Link
                key={f.key}
                href={f.key === "tout" ? "/stock" : `/stock?f=${f.key}`}
                aria-current={f.key === filtre.key ? "true" : undefined}
                className={`rounded-[9px] px-3 py-2 text-sm no-underline ${f.key === filtre.key ? "bg-ink font-semibold text-paper" : "bg-paper-2 text-ink hover:bg-line-2"}`}
              >
                {f.label}
              </Link>
            ))}
          </div>
          {articles.length === 0 ? (
            <div className="px-3 pb-3">
              <EmptyState title="Aucun article ici">
                {q ? "Essayez un autre mot." : <Link href="/stock/articles/nouveau">Ajouter un article</Link>}
              </EmptyState>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-lk min-w-[680px]">
                <thead>
                  <tr>
                    <th scope="col" className="w-[34%]">Article</th>
                    <th scope="col" className="w-[20%]">Emplacement</th>
                    <th scope="col" className="w-[16%] !text-right">Stock</th>
                    <th scope="col" className="w-[12%] !text-right">Seuil</th>
                    <th scope="col" className="w-[18%]">État</th>
                  </tr>
                </thead>
                <tbody>
                  {articles.map((a) => {
                    const qty = fmtQty(a, a.stock);
                    return (
                      <tr key={a.id}>
                        <th scope="row">
                          <Link href={`/stock/articles/${a.id}`} className="no-underline hover:underline">
                            {a.name}
                          </Link>
                          <span className="sub">{articleSub(a, tz)}</span>
                        </th>
                        <td>{a.emplacement ?? <span className="text-muted">Non rangé</span>}</td>
                        <td className="num">
                          {qty.main}
                          {qty.sub ? <span className="sub">{qty.sub}</span> : null}
                        </td>
                        <td className="num">{fmtQty(a, a.seuil).main}</td>
                        <td>
                          <EtatChip a={a} aCommander={aCommander.has(a.id)} ecart={ecarts.has(a.id)} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
          <section id="tournant" aria-labelledby="t-titre" className="card flex flex-col gap-1.5 p-[22px]">
            <h2 id="t-titre" className="text-[19px] font-bold">Inventaire tournant du jour</h2>
            <span className="text-sm text-muted">
              {comptes.length} article{comptes.length > 1 ? "s" : ""} à compter, {faits} fait{faits > 1 ? "s" : ""}. Pas besoin de fermer le magasin.
            </span>
            <div className="mt-1.5 flex flex-col">
              {comptes.map((c) => (
                <div key={c.id} className="flex justify-between gap-2.5 border-t border-line-2 py-2.5 text-[15px]">
                  <span>{c.name}</span>
                  {!c.compteAt ? (
                    <span className="text-sm text-muted">À compter</span>
                  ) : c.ecart ? (
                    <span className="chip chip-neutral">
                      Écart {c.ecart > 0 ? "+" : "−"}
                      {fmtQtyText(c, Math.abs(c.ecart))}
                    </span>
                  ) : (
                    <span className="chip chip-ok">Juste</span>
                  )}
                </div>
              ))}
            </div>
            {comptes.length > faits ? (
              <Link href="/stock/comptage" className="btn btn-ink mt-1.5">
                {faits ? "Continuer le comptage" : "Commencer le comptage"}
              </Link>
            ) : comptes.length ? (
              <span className="mt-1.5 text-sm font-semibold">Comptage du jour terminé.</span>
            ) : null}
          </section>

          <section aria-labelledby="r-titre" className="card-dark on-dark p-[22px]">
            <div className="mb-1 flex items-baseline justify-between gap-3">
              <h2 id="r-titre" className="text-[19px] font-bold">Réceptions attendues</h2>
              <Link href="/commandes" className="text-sm font-semibold">
                Commandes
              </Link>
            </div>
            {receptions.length === 0 ? (
              <p className="py-3 text-sm text-on-dark">Aucune commande envoyée en attente.</p>
            ) : (
              receptions.slice(0, 4).map((r, i) => {
                const date = r.attenduLe ? new Date(`${r.attenduLe}T12:00:00Z`) : null;
                const late = r.attenduLe ? r.attenduLe < isoDay(now, tz) : false;
                return (
                  <div key={r.id} className={`flex flex-col gap-[3px] py-3.5 ${i ? "border-t border-ink-2" : ""}`}>
                    <span className={`text-[13px] font-semibold ${late ? "text-cmyk" : "text-on-dark"}`}>
                      {date ? `${late ? "En retard, prévue le " : ""}${relDay(date, now, tz)}` : "Date non connue"}
                    </span>
                    <span className="font-semibold">
                      {r.lignes.map((l) => `${l.article}, ${fmtQtyText(l, l.quantite)}`).join(" ; ")}
                    </span>
                    <span className="text-sm text-on-dark">
                      {r.fournisseur ?? "Fournisseur non renseigné"}, bon <span className="mono">{r.numero}</span>
                    </span>
                  </div>
                );
              })
            )}
          </section>

          {propositions.length ? (
            <section aria-labelledby="p-titre" className="card flex flex-col gap-1.5 p-[22px]">
              <h2 id="p-titre" className="text-[19px] font-bold">Produits proposés par l&apos;atelier</h2>
              <span className="text-sm text-muted">Complétez la fiche avant d&apos;accepter.</span>
              {propositions.map((p) => (
                <div key={p.id} className="flex flex-col gap-2 border-t border-line-2 py-3">
                  <span className="font-semibold">{p.name}</span>
                  <span className="text-sm text-muted-2">
                    Proposé par {p.par ?? "un opérateur"} le {fmtDate(p.createdAt, tz)}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/stock/articles/${p.id}`} className="btn btn-sm btn-primary">
                      Compléter
                    </Link>
                    <ActionButton action={accepterProposition} fields={{ id: p.id }} className="btn btn-sm btn-outline">
                      Accepter tel quel
                    </ActionButton>
                    <ActionButton action={refuserProposition} fields={{ id: p.id }} className="btn btn-sm btn-outline" confirm={`Écarter « ${p.name} » ?`}>
                      Écarter
                    </ActionButton>
                  </div>
                </div>
              ))}
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}

const STEP: Record<string, number> = { demandee: 0, en_preparation: 1, prete: 2, remise: 3, refusee: -1 };
const STEP_LABEL = ["Demandée", "En préparation", "Prête", "Remise"];

function DemandeLigne({ d, tz }: { d: DemandeRow; tz: string }) {
  const s = STEP[d.statut];
  const refused = s === -1;
  const insuffisant = !refused && s < 3 && d.articleStock < d.quantite;
  let stepText = refused ? "Refusée" : STEP_LABEL[s];
  if (d.validationAuto && s > 0 && s < 3) stepText += ", validée automatiquement";
  const qty = fmtQty(d, d.quantite);
  return (
    <div className="flex flex-wrap items-center gap-4 border-t border-line-2 py-3.5">
      <span className="mono w-12 text-sm text-muted">{fmtTime(d.demandeeAt, tz)}</span>
      <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-[3px]">
        <span className="font-semibold">{d.article}</span>
        <span className="text-sm text-muted-2">
          {d.dossier ? <span className="mono">{d.dossier}</span> : "Sans dossier"}
          {d.poste ? `, ${d.poste}` : ""}
          {d.demandeur ? `, ${d.demandeur}` : ""}
        </span>
        {insuffisant ? <span className="text-sm font-semibold text-crit">Stock insuffisant : {fmtQtyText(d, d.articleStock)} disponibles</span> : null}
      </div>
      <span className="mono w-24 text-right">
        {qty.main}
        {qty.sub ? <span className="sub">{qty.sub}</span> : null}
      </span>
      <div className="flex w-[200px] flex-col gap-1.5">
        <div aria-hidden="true" className="flex gap-[3px]">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-[3px] ${!refused && i <= s ? "bg-ink" : "bg-line"}`} />
          ))}
        </div>
        <span className="text-[13px] text-muted-2">
          <span className="sr-only-lk">Étape : </span>
          {stepText}
        </span>
      </div>
      <div className="flex w-[260px] flex-wrap justify-end gap-2">
        {s === 0 ? (
          <>
            <ActionButton action={validerDemande} fields={{ id: d.id }} className="btn btn-sm btn-ink">
              Valider
            </ActionButton>
            <ActionButton action={refuserDemande} fields={{ id: d.id }} className="btn btn-sm btn-outline" confirm={`Refuser la demande de ${d.article} ?`}>
              Refuser
            </ActionButton>
          </>
        ) : s === 1 ? (
          <ActionButton action={marquerPrete} fields={{ id: d.id }} className="btn btn-sm btn-primary">
            Marquer prête
          </ActionButton>
        ) : s === 2 ? (
          <ActionButton action={remettreDemande} fields={{ id: d.id }} className="btn btn-sm btn-primary" pendingLabel="Enregistrement…">
            Confirmer la remise
          </ActionButton>
        ) : refused ? (
          <span className="chip chip-neutral">Refusée</span>
        ) : (
          <span className="chip chip-ok">Remise, stock mis à jour</span>
        )}
      </div>
    </div>
  );
}

function EtatChip({ a, aCommander, ecart }: { a: StockRow; aCommander: boolean; ecart: boolean }) {
  if (a.stock <= 0) return <span className="chip chip-crit">Rupture</span>;
  if (a.seuil > 0 && a.stock < a.seuil * 0.75) return <span className="chip chip-crit">Critique</span>;
  if (a.stock < a.seuil) return <span className="chip chip-warn">Sous le seuil</span>;
  if (aCommander) return <span className="chip chip-warn">À commander</span>;
  if (ecart) return <span className="chip chip-neutral">Écart à vérifier</span>;
  return <span className="chip chip-ok">OK</span>;
}

function articleSub(a: StockRow, tz: string) {
  const parts: string[] = [];
  if (a.lot) parts.push(`Lot ${a.lot}`);
  if (a.peremption) {
    const d = new Date(`${a.peremption}T12:00:00Z`);
    parts.push(`périme en ${new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: tz }).format(d)}`);
  }
  if (!parts.length) parts.push(a.ref);
  const s = parts.join(", ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function relDay(d: Date, now: Date, tz: string) {
  const a = isoDay(d, tz);
  const today = isoDay(now, tz);
  const tomorrow = isoDay(new Date(now.getTime() + 86400000), tz);
  if (a === today) return "Aujourd'hui";
  if (a === tomorrow) return "Demain";
  return fmtDayShort(d, tz);
}
