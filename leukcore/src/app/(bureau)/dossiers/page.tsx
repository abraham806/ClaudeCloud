import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { EmptyState, LoadingBlock, PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { dossierStats } from "@/lib/data/dossiers";
import { getOrg } from "@/lib/data/org";
import { fmtDate, fmtFcfa, fmtNum, fmtPct } from "@/lib/format";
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

  return (
    <>
      <PageHeader
        title="Dossiers de fabrication"
        sub="Chaque sortie de papier rattachée à un dossier compte dans sa gâche."
        actions={
          <Link href="/dossiers/nouveau" className="btn btn-primary">
            Nouveau dossier
          </Link>
        }
      />
      <div role="group" aria-label="Vue" className="flex gap-1.5">
        {[
          ["en_cours", "En cours", "/dossiers"],
          ["termines", "Terminés, 90 jours", "/dossiers?vue=termines"],
        ].map(([k, l, href]) => {
          const active = (k === "termines") === termines;
          return (
            <Link key={k} href={href} aria-current={active ? "true" : undefined} className={`rounded-[9px] px-3 py-2 text-sm no-underline ${active ? "bg-ink font-semibold text-paper" : "bg-white text-ink"}`}>
              {l}
            </Link>
          );
        })}
      </div>
      <section aria-label="Dossiers" className="card px-2.5 pb-2 pt-3">
        {list.length === 0 ? (
          <div className="p-3">
            <EmptyState title={termines ? "Aucun dossier terminé récemment" : "Aucun dossier en cours"}>
              {termines ? null : <Link href="/dossiers/nouveau">Ouvrir un dossier</Link>}
            </EmptyState>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-lk min-w-[860px]">
              <thead>
                <tr>
                  <th scope="col" className="w-[28%]">Dossier</th>
                  <th scope="col" className="w-[17%]">Machine</th>
                  <th scope="col" className="w-[11%] !text-right">Prévu</th>
                  <th scope="col" className="w-[11%] !text-right">Consommé</th>
                  <th scope="col" className="w-[9%] !text-right">Gâche</th>
                  <th scope="col" className="w-[12%] !text-right">Coût matière</th>
                  <th scope="col" className="w-[12%] !text-right"><span className="sr-only-lk">Action</span></th>
                </tr>
              </thead>
              <tbody>
                {list.map((d) => (
                  <tr key={d.id}>
                    <th scope="row">
                      <Link href={`/dossiers/${d.id}`} className="mono block text-[13px] font-medium text-muted no-underline hover:underline">
                        {d.numero}
                      </Link>
                      <Link href={`/dossiers/${d.id}`} className="no-underline hover:underline">
                        {d.titre}
                      </Link>
                      <span className="sub">
                        {fmtNum(d.quantite)} ex., {termines && d.termineAt ? `terminé le ${fmtDate(d.termineAt, org.timezone)}` : `ouvert le ${fmtDate(d.createdAt, org.timezone)}`}
                      </span>
                    </th>
                    <td>{d.poste ?? "Non renseignée"}</td>
                    <td className="num">{d.feuillesPrevues ? `${fmtNum(d.feuillesPrevues)} f.` : "—"}</td>
                    <td className="num">{fmtNum(d.papierConsomme)} f.</td>
                    <td className="num">{!d.feuillesPrevues ? "—" : d.gache > org.gacheObjectif ? <span className="chip chip-crit mono">{fmtPct(d.gache)}</span> : fmtPct(d.gache)}</td>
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
