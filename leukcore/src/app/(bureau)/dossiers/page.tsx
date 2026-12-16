import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { Icon } from "@/components/icons";
import { EmptyState, LoadingBlock, PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { dossierStats } from "@/lib/data/dossiers";
import { getOrg } from "@/lib/data/org";
import { fmtDate, fmtFcfa, fmtNum, fmtPct } from "@/lib/format";
import { posteCode, posteTone } from "@/lib/poste";
import { rouvrirDossier, terminerDossier } from "./actions";

export const metadata: Metadata = { title: "Dossiers de fabrication" };

export default function DossiersPage({ searchParams }: PageProps<"/dossiers">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Dossiers searchParams={searchParams} />
    </Suspense>
  );
}

async function Dossiers({ searchParams }: { searchParams: PageProps<"/dossiers">["searchParams"] }) {
  const user = await requireUser(["responsable"]);
  const sp = await searchParams;
  const termines = sp.vue === "termines";
  const org = await getOrg(user.orgId);
  const rows = await dossierStats(user.orgId, termines ? { statut: "termine", sinceDays: 90 } : { statut: "en_cours" });
  const list = rows;

  const objectif = org.gacheObjectif;
  const vues = [
    { k: "en_cours", label: "En cours", href: "/dossiers", active: !termines },
    { k: "termines", label: "Terminés, 90 jours", href: "/dossiers?vue=termines", active: termines },
  ];

  return (
    <>
      <PageHeader
        title="Dossiers de fabrication"
        sub="Ce que chaque travail a consommé, et ce qu'il a coûté."
        actions={
          <Link href="/dossiers/nouveau" className="btn btn-ink">
            <Icon name="plus" size={18} />
            Nouveau dossier
          </Link>
        }
      />
      <section aria-labelledby="ls-titre" className="card px-2.5 pb-2 pt-[18px]">
        <div className="flex flex-wrap items-center justify-between gap-3 px-3 pb-2.5">
          <h2 id="ls-titre" className="text-[19px] font-medium tracking-[-0.01em]">
            Dossiers
          </h2>
          <div role="group" aria-label="Vue" className="flex gap-0.5">
            {vues.map((v) => (
              <Link
                key={v.k}
                href={v.href}
                aria-current={v.active ? "true" : undefined}
                className={`btn btn-sm !px-2.5 !text-[13.5px] !font-normal ${v.active ? "!bg-grey-soft" : ""}`}
              >
                {v.label}
              </Link>
            ))}
          </div>
        </div>
        {list.length === 0 ? (
          <div className="px-3 pb-3">
            <EmptyState title={termines ? "Aucun dossier terminé récemment" : "Aucun dossier en cours"}>
              {termines ? null : <Link href="/dossiers/nouveau">Ouvrir un dossier</Link>}
            </EmptyState>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table-lk min-w-[900px]">
                <thead>
                  <tr>
                    <th scope="col" className="w-[30%]">Travail</th>
                    <th scope="col" className="w-[17%]">Papier</th>
                    <th scope="col" className="w-[17%]">Gâche</th>
                    <th scope="col" className="w-[14%] !text-right">Coût matière</th>
                    <th scope="col" className="w-[10%] !text-right"><span className="sr-only-lk">Action</span></th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((d) => {
                    const mesure = d.feuillesPrevues > 0 && d.papierConsomme > 0;
                    const over = mesure && d.gache > objectif;
                    // Le trait marque le papier prévu ; la barre dépasse quand la gâche dépasse.
                    const echelle = Math.max(d.feuillesPrevues * 1.15, d.papierConsomme, 1);
                    return (
                      <tr key={d.id}>
                        <th scope="row">
                          <span className="flex items-center gap-3">
                            <span aria-hidden="true" className={`av ${posteTone(d.poste)}`}>
                              {posteCode(d.poste)}
                            </span>
                            <span className="flex min-w-0 flex-col gap-0.5">
                              <Link href={`/dossiers/${d.id}`} className="no-underline hover:underline">
                                {d.titre}, {fmtNum(d.quantite)} ex.
                              </Link>
                              <span className="text-xs font-normal text-muted">
                                <span className="mono">{d.numero}</span>, {d.poste ?? "machine non renseignée"},{" "}
                                {termines && d.termineAt ? `terminé le ${fmtDate(d.termineAt, org.timezone)}` : `ouvert le ${fmtDate(d.createdAt, org.timezone)}`}
                              </span>
                            </span>
                          </span>
                        </th>
                        <td>
                          {d.feuillesPrevues ? (
                            <span className="flex flex-col gap-1.5">
                              <span aria-hidden="true" className="bar w-[110px] !h-1">
                                <span className={`bar-fill ${over ? "bg-magenta" : "bg-cyan"}`} style={{ width: `${(d.papierConsomme / echelle) * 100}%` }} />
                                <span className="bar-tick" style={{ left: `${(d.feuillesPrevues / echelle) * 100}%` }} />
                              </span>
                              <span className="mono text-[12.5px] text-muted-2">
                                {fmtNum(d.papierConsomme)} / {fmtNum(d.feuillesPrevues)} f.
                              </span>
                            </span>
                          ) : (
                            <span className="mono text-[12.5px] text-muted-2">{fmtNum(d.papierConsomme)} f., pas de prévu</span>
                          )}
                        </td>
                        <td>
                          {!mesure ? (
                            <span className="chip chip-neutral text-sm">Pas encore mesurée</span>
                          ) : (
                            <span className={`chip text-sm ${over ? "chip-crit" : "chip-ok"}`}>
                              <span className="mono">{fmtPct(d.gache)}</span>
                              <span className="sr-only-lk">{over ? ", au-dessus de l'objectif" : ", dans l'objectif"}</span>
                            </span>
                          )}
                        </td>
                        <td className="num">{fmtFcfa(d.cout)}</td>
                        <td className="text-right">
                          {termines ? (
                            <ActionButton action={rouvrirDossier} fields={{ id: d.id }} className="btn btn-sm btn-outline">
                              Rouvrir
                            </ActionButton>
                          ) : (
                            <ActionButton action={terminerDossier} fields={{ id: d.id }} className="btn btn-sm btn-outline" confirm={`Terminer le dossier ${d.numero} ? Il ne sera plus proposé sur les tablettes.`}>
                              Terminer
                            </ActionButton>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="flex flex-wrap gap-x-6 gap-y-1 px-3 pb-2 pt-2.5 text-[12.5px] text-muted">
              <span className="chip chip-ok !text-[12.5px] !text-muted">
                Gâche dans l&apos;objectif de <span className="mono">{fmtPct(objectif)}</span>
              </span>
              <span className="chip chip-crit !text-[12.5px] !text-muted">Au-dessus de l&apos;objectif</span>
            </p>
          </>
        )}
      </section>
    </>
  );
}
