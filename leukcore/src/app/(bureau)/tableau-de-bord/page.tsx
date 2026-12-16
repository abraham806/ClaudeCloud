import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { EmptyState, LoadingBlock, PageHeader, SectionTitle } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { listAlertes } from "@/lib/data/alerts";
import { dossierStats, gacheGlobale, gacheParMachine } from "@/lib/data/dossiers";
import { getOrg } from "@/lib/data/org";
import { reorderList, stockValue } from "@/lib/data/stock";
import { fmtCompact, fmtDayLong, fmtDayShort, fmtFcfa, fmtNum, fmtPct, fmtQty } from "@/lib/format";
import { prepareCommande } from "../commandes/actions";

export const metadata: Metadata = { title: "Tableau de bord" };

const PERIODES = [7, 30, 90] as const;

export default function DashboardPage({ searchParams }: PageProps<"/tableau-de-bord">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({ searchParams }: { searchParams: PageProps<"/tableau-de-bord">["searchParams"] }) {
  const user = await requireUser(["responsable", "lecture"]);
  const sp = await searchParams;
  const periode = PERIODES.find((p) => String(p) === sp.p) ?? 30;
  const org = await getOrg(user.orgId);
  const now = new Date();
  const tz = org.timezone;

  const [valeur, reorder, stats, alertes] = await Promise.all([
    stockValue(user.orgId),
    reorderList(user.orgId, now),
    dossierStats(user.orgId, { sinceDays: periode }),
    listAlertes(user.orgId, tz, now),
  ]);
  const global = gacheGlobale(stats);
  const machines = gacheParMachine(stats);
  const enCours = stats.filter((d) => d.statut === "en_cours");
  const auDessus = enCours.filter((d) => d.gache > org.gacheObjectif).length;
  const aPasser = reorder.filter((r) => !r.commandeEnCours);
  const cetteSemaine = aPasser.filter((r) => r.commanderAvant.getTime() - now.getTime() <= 7 * 86400000).length;
  const maxScale = Math.max(10, Math.ceil(Math.max(org.gacheObjectif * 2, ...machines.map((m) => m.gache)) / 5) * 5);
  const canAct = user.role === "responsable";

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        sub={fmtDayLong(now, tz)}
        actions={
          <>
            <div role="group" aria-label="Période" className="flex rounded-xl border border-line bg-white p-[3px]">
              {PERIODES.map((p) => (
                <Link
                  key={p}
                  href={`/tableau-de-bord?p=${p}`}
                  aria-current={p === periode ? "true" : undefined}
                  className={`btn btn-sm !min-h-9 ${p === periode ? "btn-ink" : "bg-transparent"}`}
                >
                  {p} j
                </Link>
              ))}
            </div>
            <Link href="/rapports" className="btn btn-primary">
              Exporter
            </Link>
          </>
        }
      />

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
        <Kpi label="Valeur du stock" value={fmtCompact(valeur.total)} note={`FCFA${valeur.total ? `, dont ${fmtNum((valeur.papier / valeur.total) * 100)} % en papier` : ""}`} />
        <div className="card-dark flex flex-col gap-2 p-5">
          <span className="text-sm text-on-dark">Gâche papier, {periode} jours</span>
          <span className="mono text-[30px] text-cmyk">{fmtPct(global.gache)}</span>
          <span className="text-sm text-on-dark">
            Objectif {fmtPct(org.gacheObjectif)}, soit {fmtNum(global.depassement)} feuilles au-delà du prévu
          </span>
        </div>
        <Kpi label="Commandes à passer" value={String(aPasser.length)} note={cetteSemaine ? `dont ${cetteSemaine} dans les 7 jours` : "Rien d'urgent"} />
        <Kpi label="Dossiers en cours" value={String(enCours.length)} note={auDessus ? `dont ${auDessus} au-dessus de l'objectif de gâche` : "Tous dans l'objectif"} />
      </div>

      <div className="flex flex-wrap items-stretch gap-4">
        <section aria-labelledby="c-titre" className="card min-w-0 flex-[2_1_560px] px-2.5 pb-2 pt-5">
          <div className="px-3 pb-2.5">
            <SectionTitle id="c-titre" aside="Calculé avec le délai de chaque fournisseur">
              À commander
            </SectionTitle>
          </div>
          {reorder.length === 0 ? (
            <div className="px-3 pb-3">
              <EmptyState title="Rien à commander dans les 3 semaines">Le stock couvre la consommation et les délais.</EmptyState>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-lk min-w-[620px]">
                <thead>
                  <tr>
                    <th scope="col" className="w-[36%]">Article</th>
                    <th scope="col" className="w-[13%] !text-right">Stock pour</th>
                    <th scope="col" className="w-[11%] !text-right">Délai</th>
                    <th scope="col" className="w-[16%]">Commander avant</th>
                    <th scope="col" className="w-[24%] !text-right"><span className="sr-only-lk">Action</span></th>
                  </tr>
                </thead>
                <tbody>
                  {reorder.map((r) => (
                    <tr key={r.articleId}>
                      <th scope="row">
                        {r.name}
                        <span className="sub">En stock : {fmtQty(r, r.stock).main}</span>
                      </th>
                      <td className="num">{r.joursRestants === null ? "—" : `${fmtNum(r.joursRestants)} j`}</td>
                      <td className="num">{r.delai} j</td>
                      <td>
                        <span className={`chip ${r.urgence === "crit" ? "chip-crit" : r.urgence === "warn" ? "chip-warn" : "chip-neutral"}`}>
                          {r.commanderAvant.getTime() <= now.getTime() ? "Aujourd'hui" : fmtDayShort(r.commanderAvant, tz)}
                        </span>
                      </td>
                      <td className="text-right">
                        {r.commandeEnCours ? (
                          <Link href="/commandes" className="text-sm font-semibold">
                            Bon {r.commandeEnCours} en cours
                          </Link>
                        ) : canAct ? (
                          <ActionButton action={prepareCommande} fields={{ articleId: r.articleId }} className="btn btn-primary btn-sm">
                            Préparer la commande
                          </ActionButton>
                        ) : (
                          <span className="text-sm text-muted">{fmtQty(r, r.quantiteConseillee).main} conseillées</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="g-titre" className="card flex min-w-0 flex-[1_1_320px] flex-col gap-4 p-5">
          <div className="flex flex-col gap-1">
            <h2 id="g-titre" className="text-[19px] font-bold">Gâche par machine</h2>
            <span className="text-sm text-muted">
              {periode} jours, trait pointillé : objectif {fmtPct(org.gacheObjectif)}
            </span>
          </div>
          {machines.length === 0 ? (
            <EmptyState title="Pas encore de données">La gâche apparaît dès les premières sorties liées à un dossier.</EmptyState>
          ) : (
            <div
              role="img"
              aria-label={`Gâche sur ${periode} jours : ${machines.map((m) => `${m.poste} ${fmtPct(m.gache)}`).join(", ")}`}
              className="relative flex flex-col gap-3.5"
            >
              <div
                aria-hidden="true"
                className="absolute bottom-0 top-[22px] border-l-2 border-dashed border-ink"
                style={{ left: `${(org.gacheObjectif / maxScale) * 100}%` }}
              />
              {machines.map((m) => {
                const over = m.gache > org.gacheObjectif;
                return (
                  <div key={m.poste} className="flex flex-col gap-1.5">
                    <div className="flex justify-between gap-3 text-sm">
                      <span>{m.poste}</span>
                      <span className={`mono ${over ? "font-semibold" : ""}`}>{fmtPct(m.gache)}</span>
                    </div>
                    <div className="h-3 rounded bg-line-2">
                      <div
                        className={`h-3 rounded ${over ? "bg-ink" : "bg-[#A8A8A1]"}`}
                        style={{ width: `${Math.min(100, (m.gache / maxScale) * 100)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <span className="mt-auto border-t border-line-2 pt-3 text-sm text-muted-2">
            En noir : au-dessus de l&apos;objectif. Échelle de 0 à {maxScale} %.
          </span>
        </section>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <section aria-labelledby="d-titre" className="card min-w-0 flex-[2_1_560px] px-2.5 pb-2 pt-5">
          <div className="flex items-center justify-between px-3 pb-2.5">
            <h2 id="d-titre" className="text-[19px] font-bold">Consommation par dossier</h2>
            {canAct ? (
              <Link href="/dossiers" className="text-sm font-semibold">
                Tous les dossiers
              </Link>
            ) : null}
          </div>
          {stats.length === 0 ? (
            <div className="px-3 pb-3">
              <EmptyState title="Aucun dossier sur la période">Créez un dossier de fabrication pour suivre son papier.</EmptyState>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-lk min-w-[660px]">
                <thead>
                  <tr>
                    <th scope="col" className="w-[32%]">Dossier</th>
                    <th scope="col" className="w-[15%] !text-right">Papier prévu</th>
                    <th scope="col" className="w-[15%] !text-right">Consommé</th>
                    <th scope="col" className="w-[13%] !text-right">Gâche</th>
                    <th scope="col" className="w-[25%] !text-right">Coût matière</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.slice(0, 8).map((d) => (
                    <tr key={d.id}>
                      <th scope="row">
                        <span className="mono block text-[13px] font-medium text-muted">{d.numero}</span>
                        {d.titre}, {fmtNum(d.quantite)} ex.
                      </th>
                      <td className="num">{fmtNum(d.feuillesPrevues)} f.</td>
                      <td className="num">{fmtNum(d.papierConsomme)} f.</td>
                      <td className="num">
                        {d.gache > org.gacheObjectif ? (
                          <span className="chip chip-crit mono">{fmtPct(d.gache)}</span>
                        ) : (
                          fmtPct(d.gache)
                        )}
                      </td>
                      <td className="num">{fmtFcfa(d.cout)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="a-titre" className="card min-w-0 flex-[1_1_320px] p-5">
          <h2 id="a-titre" className="mb-1 text-[19px] font-bold">Alertes</h2>
          {alertes.length === 0 ? (
            <p className="py-3 text-sm text-muted">Aucune alerte en ce moment.</p>
          ) : (
            alertes.slice(0, 5).map((a, i) => (
              <div key={i} className="flex flex-col gap-1.5 border-b border-line-2 py-3.5">
                <span className={`chip self-start chip-${a.tone}`}>{a.chip}</span>
                <span className="font-semibold">{a.titre}</span>
                <span className="text-sm text-muted-2">{a.detail}</span>
              </div>
            ))
          )}
          {canAct ? (
            <div className="flex items-center justify-between gap-3 pt-3.5 text-sm">
              <span className="text-muted-2">Alertes envoyées par WhatsApp, SMS ou e-mail</span>
              <Link href="/administration#alertes" className="font-semibold">
                Régler
              </Link>
            </div>
          ) : null}
        </section>
      </div>
    </>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="card flex flex-col gap-2 p-5">
      <span className="text-sm text-muted">{label}</span>
      <span className="mono text-[30px]">{value}</span>
      <span className="text-sm text-muted-2">{note}</span>
    </div>
  );
}
