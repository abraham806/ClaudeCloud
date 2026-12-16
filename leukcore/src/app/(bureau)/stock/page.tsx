import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { FamilleTile } from "@/components/famille";
import { Icon, PillArrow } from "@/components/icons";
import { Ring } from "@/components/ring";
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
import { posteCode, posteTone } from "@/lib/poste";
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
            <Link href="/etiquettes" className="btn">
              <Icon name="qr" size={18} />
              Imprimer des étiquettes
            </Link>
            <Link href="/stock/sortie" className="btn">
              <Icon name="arrowUpRight" size={18} />
              Sortie manuelle
            </Link>
            <Link href="/stock/articles/nouveau" className="btn">
              <Icon name="plus" size={18} />
              Nouvel article
            </Link>
            <Link href="/stock/reception" className="btn btn-ink">
              <Icon name="download" size={18} />
              Nouvelle réception
            </Link>
          </>
        }
      />

      {ok ? (
        <p role="status" className="chip chip-ok card !flex px-[18px] py-3 !text-sm font-medium">
          {ok}
        </p>
      ) : null}

      <div className="flex flex-wrap items-stretch gap-3.5">
        <section id="demandes" aria-labelledby="d-titre" className="card min-w-0 flex-[2_1_600px] px-[22px] pb-2.5 pt-[18px]">
          <SectionTitle id="d-titre" aside="Les consommables courants sont validés tout seuls">
            Demandes de l&apos;atelier
          </SectionTitle>
          <ul className="mt-2.5 flex flex-col">
            {demandes.length === 0 ? (
              <li className="border-t border-line-2 py-4 text-sm text-muted">Aucune demande en attente. Les demandes des tablettes apparaissent ici.</li>
            ) : (
              demandes.map((d) => <DemandeLigne key={d.id} d={d} tz={tz} />)
            )}
          </ul>
        </section>

        <section id="tournant" aria-labelledby="t-titre" className="card flex min-w-0 flex-[1_1_320px] flex-col gap-3 px-[22px] pb-5 pt-[18px]">
          <div className="flex items-center justify-between gap-3">
            <h2 id="t-titre" className="text-[19px] font-medium tracking-[-0.01em]">
              Inventaire tournant
            </h2>
            {comptes.length ? (
              <span className="flex items-center gap-2 text-[13.5px]">
                <Ring pct={(faits / comptes.length) * 100} />
                <span className="mono">
                  {faits} sur {comptes.length}
                </span>
              </span>
            ) : null}
          </div>
          <p className="text-[13px] text-muted">Quelques articles par jour, sans fermer le magasin.</p>
          <ul className="flex flex-col text-sm">
            {comptes.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2.5 border-t border-line-2 py-2.5">
                <span>{c.name}</span>
                {!c.compteAt ? (
                  <span className="text-muted-2">À compter</span>
                ) : c.ecart ? (
                  <span className="chip chip-crit text-sm">
                    Écart{" "}
                    <span className="mono">
                      {c.ecart > 0 ? "+" : "−"}
                      {fmtQtyText(c, Math.abs(c.ecart))}
                    </span>
                  </span>
                ) : (
                  <span className="chip chip-ok text-sm">Juste</span>
                )}
              </li>
            ))}
          </ul>
          {comptes.length > faits ? (
            <Link href="/stock/comptage" className="btn btn-pill mt-auto justify-between">
              {faits ? "Continuer le comptage" : "Commencer le comptage"}
              <PillArrow />
            </Link>
          ) : comptes.length ? (
            <span className="chip chip-ok mt-auto text-sm font-medium">Comptage du jour terminé.</span>
          ) : null}
        </section>
      </div>

      <div className="flex flex-wrap items-start gap-3.5">
        <section aria-labelledby="i-titre" className="card min-w-0 flex-[2_1_600px] px-2.5 pb-2 pt-[18px]">
          <div className="flex flex-wrap items-center justify-between gap-3 px-3 pb-2.5">
            <h2 id="i-titre" className="text-[19px] font-medium tracking-[-0.01em]">
              Inventaire
            </h2>
            <form role="search" className="flex items-center gap-2 text-muted" action="/stock">
              {filtre.key !== "tout" ? <input type="hidden" name="f" value={filtre.key} /> : null}
              <Icon name="search" size={17} />
              <label htmlFor="q" className="sr-only-lk">
                Chercher un article
              </label>
              <input id="q" name="q" type="search" defaultValue={q} placeholder="Chercher un article" className="field !min-h-9 !w-52 !py-1.5 !text-sm" />
            </form>
          </div>
          <div role="group" aria-label="Filtrer par famille" className="flex flex-wrap gap-0.5 px-3 pb-2">
            {FILTRES.map((f) => (
              <Link
                key={f.key}
                href={f.key === "tout" ? "/stock" : `/stock?f=${f.key}`}
                aria-current={f.key === filtre.key ? "true" : undefined}
                className={`btn btn-sm !px-2.5 !text-[13.5px] !font-normal ${f.key === filtre.key ? "!bg-grey-soft" : ""}`}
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
            <>
              <div className="overflow-x-auto">
                <table className="table-lk min-w-[720px]">
                  <thead>
                    <tr>
                      <th scope="col" className="w-[34%]">Article</th>
                      <th scope="col" className="w-[19%]">Emplacement</th>
                      <th scope="col" className="w-[15%] !text-right">Stock</th>
                      <th scope="col" className="w-[14%]">Niveau</th>
                      <th scope="col" className="w-[18%]">État</th>
                    </tr>
                  </thead>
                  <tbody>
                    {articles.map((a) => {
                      const qty = fmtQty(a, a.stock);
                      const etat = etatArticle(a, aCommander.has(a.id), ecarts.has(a.id));
                      const scale = Math.max(a.seuil * 2, a.stock, 1);
                      return (
                        <tr key={a.id}>
                          <th scope="row">
                            <span className="flex items-center gap-3">
                              <FamilleTile famille={a.famille} size={32} />
                              <span className="flex min-w-0 flex-col gap-0.5">
                                <Link href={`/stock/articles/${a.id}`} className="no-underline hover:underline">
                                  {a.name}
                                </Link>
                                <span className="text-xs font-normal text-muted">{articleSub(a, tz)}</span>
                              </span>
                            </span>
                          </th>
                          <td className="text-muted-2">{a.emplacement ?? <span className="text-muted">Non rangé</span>}</td>
                          <td className="num">
                            {qty.main}
                            <span className="sub">seuil {fmtQty(a, a.seuil).main}</span>
                          </td>
                          <td>
                            <span aria-hidden="true" className="bar w-[90px]">
                              <span className={`bar-fill ${etat.bar}`} style={{ width: `${Math.min(100, (a.stock / scale) * 100)}%` }} />
                              {a.seuil > 0 ? <span className="bar-tick" style={{ left: `${(a.seuil / scale) * 100}%` }} /> : null}
                            </span>
                          </td>
                          <td>
                            <span className={`chip text-sm ${etat.chip}`}>{etat.label}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="px-3 pb-2 pt-2.5 text-[12.5px] text-muted">Le trait noir marque le seuil de commande.</p>
            </>
          )}
        </section>

        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5">
          <section id="receptions" aria-labelledby="r-titre" className="card flex flex-col gap-1.5 px-[22px] pb-5 pt-[18px]">
            <div className="flex items-center justify-between gap-3">
              <h2 id="r-titre" className="text-[19px] font-medium tracking-[-0.01em]">
                Réceptions attendues
              </h2>
              <Link href="/commandes" className="text-[13.5px] text-muted-2">
                Commandes
              </Link>
            </div>
            {receptions.length === 0 ? (
              <p className="py-3 text-sm text-muted">Aucune commande envoyée en attente.</p>
            ) : (
              <ul className="mt-1.5 flex flex-col">
                {receptions.slice(0, 4).map((r) => {
                  const date = r.attenduLe ? new Date(`${r.attenduLe}T12:00:00Z`) : null;
                  const late = r.attenduLe ? r.attenduLe < isoDay(now, tz) : false;
                  return (
                    <li key={r.id} className="flex items-center gap-3.5 border-t border-line-2 py-3.5">
                      <FamilleTile famille={r.lignes[0]?.famille} />
                      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                        <span className={`text-[12.5px] ${late ? "chip chip-crit !text-[12.5px]" : "text-muted"}`}>
                          {date ? `${late ? "En retard, prévue le " : ""}${relDay(date, now, tz)}` : "Date non connue"}
                          {r.fournisseur ? `, ${r.fournisseur}` : ""}
                        </span>
                        <span className="text-sm font-medium">{r.lignes.map((l) => `${l.article}, ${fmtQtyText(l, l.quantite)}`).join(" ; ")}</span>
                      </span>
                      <Link href={`/commandes/${r.id}`} className="mono text-[13px]">
                        {r.numero}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            {receptions[0] ? (
              <Link href={`/commandes/${receptions[0].id}`} className="btn btn-pill mt-2 justify-between">
                Réceptionner {receptions[0].numero}
                <PillArrow />
              </Link>
            ) : null}
          </section>

          {propositions.length ? (
            <section aria-labelledby="p-titre" className="card flex flex-col gap-1.5 px-[22px] pb-4 pt-[18px]">
              <h2 id="p-titre" className="text-[19px] font-medium tracking-[-0.01em]">
                Produits proposés par l&apos;atelier
              </h2>
              <span className="text-[13px] text-muted">Complétez la fiche avant d&apos;accepter.</span>
              {propositions.map((p) => (
                <div key={p.id} className="flex flex-col gap-2 border-t border-line-2 py-3">
                  <span className="flex items-center gap-3">
                    <FamilleTile famille={p.famille} size={32} />
                    <span className="flex flex-col gap-0.5">
                      <span className="text-sm font-medium">{p.name}</span>
                      <span className="text-xs text-muted">
                        Proposé par {p.par ?? "un opérateur"} le {fmtDate(p.createdAt, tz)}
                      </span>
                    </span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Link href={`/stock/articles/${p.id}`} className="btn btn-sm btn-ink">
                      Compléter
                    </Link>
                    <ActionButton action={accepterProposition} fields={{ id: p.id }} className="btn btn-sm btn-outline">
                      Accepter tel quel
                    </ActionButton>
                    <ActionButton action={refuserProposition} fields={{ id: p.id }} className="btn btn-sm" confirm={`Écarter « ${p.name} » ?`}>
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
    <li className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 border-t border-line-2 py-3">
      <span className="mono w-11 text-[13px] text-muted">{fmtTime(d.demandeeAt, tz)}</span>
      <span aria-hidden="true" className={`av ${posteTone(d.poste)}`}>
        {posteCode(d.poste)}
      </span>
      <span className="flex min-w-0 flex-[1_1_190px] flex-col gap-0.5">
        <span className="text-sm font-medium">{d.article}</span>
        <span className="text-[12.5px] text-muted">
          {d.dossier ? <span className="mono">{d.dossier}</span> : "Sans dossier"}
          {d.poste ? `, ${d.poste}` : ""}
          {d.demandeur ? `, ${d.demandeur}` : ""}
        </span>
        {insuffisant ? <span className="chip chip-crit text-[12.5px]">Stock insuffisant : {fmtQtyText(d, d.articleStock)} disponibles</span> : null}
      </span>
      <span className="mono w-[72px] text-right text-sm">
        {qty.main}
        {qty.sub ? <span className="sub">{qty.sub}</span> : null}
      </span>
      <span className="flex w-[150px] flex-col gap-1.5">
        <span aria-hidden="true" className="grid grid-cols-4 gap-[3px]">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`h-1 rounded-[2px] ${!refused && i <= s ? (s === 3 ? "bg-cyan" : "bg-ink") : "bg-track"}`} />
          ))}
        </span>
        <span className="text-[12.5px] text-muted-2">
          <span className="sr-only-lk">Étape : </span>
          {stepText}
        </span>
      </span>
      <span className="ml-auto flex w-[180px] flex-wrap justify-end gap-1.5">
        {s === 0 ? (
          <>
            <ActionButton action={refuserDemande} fields={{ id: d.id }} className="btn btn-sm btn-outline" confirm={`Refuser la demande de ${d.article} ?`}>
              Refuser
            </ActionButton>
            <ActionButton action={validerDemande} fields={{ id: d.id }} className="btn btn-sm btn-ink">
              Valider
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
          <span className="chip chip-neutral text-[13px]">Refusée</span>
        ) : (
          <span className="chip chip-ok text-[13px]">Remise, stock mis à jour</span>
        )}
      </span>
    </li>
  );
}

function etatArticle(a: StockRow, aCommander: boolean, ecart: boolean) {
  if (a.stock <= 0) return { label: "Rupture", chip: "chip-crit", bar: "bg-magenta" };
  if (a.seuil > 0 && a.stock < a.seuil * 0.75) return { label: "Critique", chip: "chip-crit", bar: "bg-magenta" };
  if (a.stock < a.seuil) return { label: "Sous le seuil", chip: "chip-warn", bar: "bg-cmyk" };
  if (aCommander) return { label: "À commander", chip: "chip-warn", bar: "bg-cmyk" };
  if (ecart) return { label: "Écart à vérifier", chip: "chip-neutral", bar: "bg-cyan" };
  return { label: "OK", chip: "chip-ok", bar: "bg-cyan" };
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
