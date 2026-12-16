import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { FamilleTile } from "@/components/famille";
import { Icon, PillArrow } from "@/components/icons";
import { Ring } from "@/components/ring";
import {
  EmptyState,
  LoadingBlock,
  PageHeader,
  SectionTitle,
} from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { listAlertes } from "@/lib/data/alerts";
import {
  dossierStats,
  gacheGlobale,
  gacheParMachine,
} from "@/lib/data/dossiers";
import { getOrg } from "@/lib/data/org";
import { reorderList, stockValue } from "@/lib/data/stock";
import {
  fmtCompact,
  fmtDayLong,
  fmtDayShort,
  fmtFcfa,
  fmtNum,
  fmtPct,
  fmtQty,
} from "@/lib/format";
import { prepareCommande, prepareToutesCommandes } from "../commandes/actions";

export const metadata: Metadata = { title: "Tableau de bord" };

const PERIODES = [7, 30, 90] as const;

export default function DashboardPage({
  searchParams,
}: PageProps<"/tableau-de-bord">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Dashboard searchParams={searchParams} />
    </Suspense>
  );
}

async function Dashboard({
  searchParams,
}: {
  searchParams: PageProps<"/tableau-de-bord">["searchParams"];
}) {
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
  const objectif = org.gacheObjectif;
  const enCours = stats.filter((d) => d.statut === "en_cours");
  const auDessus = enCours.filter((d) => d.gache > objectif).length;
  const termines = stats.filter(
    (d) =>
      d.statut === "termine" && d.feuillesPrevues > 0 && d.papierConsomme > 0,
  );
  const sousObjectif = termines.length
    ? (termines.filter((d) => d.gache <= objectif).length / termines.length) *
      100
    : null;
  const aPasser = reorder.filter((r) => !r.commandeEnCours);
  const fournisseursAPasser = new Set(aPasser.map((r) => r.fournisseurId ?? ""))
    .size;
  // Échelle des barres : l'objectif tombe au milieu, sauf si une machine dépasse le double.
  const maxScale = Math.max(objectif * 2, ...machines.map((m) => m.gache));
  const ecart = global.gache - objectif;
  const canAct = user.role === "responsable";
  const maxGroupe = Math.max(1, ...valeur.groupes.map((g) => g.valeur));

  return (
    <>
      <PageHeader
        title="Tableau de bord"
        sub={fmtDayLong(now, tz)}
        actions={
          <>
            <div role="group" aria-label="Période" className="flex gap-0.5">
              {PERIODES.map((p) => (
                <Link
                  key={p}
                  href={`/tableau-de-bord?p=${p}`}
                  aria-current={p === periode ? "true" : undefined}
                  className={`btn btn-sm mono !px-2.5 ${p === periode ? "!bg-grey-soft" : ""}`}
                >
                  {p} j
                </Link>
              ))}
            </div>
            <Link href="/rapports" className="btn">
              <Icon name="download" size={18} />
              Exporter
            </Link>
          </>
        }
      />

      {alertes.length > 0 ? (
        <section
          aria-label="Alertes"
          className="card flex flex-wrap items-center gap-x-7 gap-y-2.5 px-[18px] py-3 text-sm"
        >
          {alertes.slice(0, 4).map((a, i) => (
            <span
              key={i}
              className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5"
            >
              <span className={`chip chip-${a.tone} text-sm font-medium`}>
                {a.chip}
              </span>
              <span className="text-muted-2">
                {a.titre},{" "}
                {a.detail.charAt(0).toLowerCase() + a.detail.slice(1)}
              </span>
            </span>
          ))}
          {canAct ? (
            <Link
              href="/administration#alertes"
              className="ml-auto text-[13.5px] font-medium"
            >
              Régler les alertes
            </Link>
          ) : null}
        </section>
      ) : null}

      <div className="flex flex-wrap items-stretch gap-3.5">
        <section
          aria-labelledby="g-titre"
          className="card flex min-w-0 flex-[2_1_600px] flex-col gap-5 px-[22px] pb-[22px] pt-[18px]"
        >
          <SectionTitle id="g-titre" aside={`${periode} derniers jours`}>
            Gâche papier
          </SectionTitle>
          {machines.length === 0 ? (
            <EmptyState title="Pas encore de données">
              La gâche apparaît dès les premières sorties liées à un dossier.
            </EmptyState>
          ) : (
            <div className="flex flex-wrap items-start gap-x-10 gap-y-7">
              <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-5">
                <div className="flex flex-col gap-1.5">
                  <span className="text-[13px] text-muted">Gâche moyenne</span>
                  <div className="flex items-center gap-2.5">
                    <span className="mono text-[38px] leading-none tracking-[-0.02em]">
                      {fmtPct(global.gache)}
                    </span>
                    <span
                      className={`mono rounded-[3px] px-1.5 py-[3px] text-[12.5px] font-medium ${ecart > 0 ? "bg-magenta-soft" : "bg-cyan-soft"}`}
                    >
                      {ecart > 0 ? "+" : "−"}
                      {fmtNum(Math.abs(ecart))} pt
                    </span>
                  </div>
                  <span className="text-[13px] text-muted">
                    Objectif de l&apos;atelier : {fmtPct(objectif)}
                    {global.depassement > 0
                      ? `, ${fmtNum(global.depassement)} feuilles au-delà du prévu`
                      : ""}
                  </span>
                </div>
                {sousObjectif !== null ? (
                  <div className="flex items-center gap-2.5 border-t border-line-2 pt-3.5 text-sm text-muted-2">
                    <Ring pct={sousObjectif} />
                    <span>
                      <span className="mono text-ink">
                        {fmtNum(sousObjectif)} %
                      </span>{" "}
                      des dossiers terminés sous l&apos;objectif
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="flex min-w-0 flex-[1_1_300px] flex-col">
                <span className="pb-1 text-[13px] text-muted">
                  Par machine, trait noir : objectif
                </span>
                <ul
                  aria-label={`Gâche par machine sur ${periode} jours, objectif ${fmtPct(objectif)}`}
                  className="flex flex-col"
                >
                  {machines.map((m) => {
                    const over = m.gache > objectif;
                    return (
                      <li
                        key={m.poste}
                        className="flex items-center gap-3 border-b border-line-2 py-2.5 text-sm last:border-b-0"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {m.poste}
                        </span>
                        <span
                          aria-hidden="true"
                          className="bar w-24 flex-none !h-1"
                        >
                          <span
                            className={`bar-fill ${over ? "bg-magenta" : "bg-cyan"}`}
                            style={{
                              width: `${Math.min(100, (m.gache / maxScale) * 100)}%`,
                            }}
                          />
                          <span
                            className="bar-tick"
                            style={{ left: `${(objectif / maxScale) * 100}%` }}
                          />
                        </span>
                        <span className="mono w-14 text-right">
                          {fmtPct(m.gache)}
                        </span>
                        <span className="sr-only-lk">
                          {over
                            ? ", au-dessus de l'objectif"
                            : ", dans l'objectif"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </section>

        <section
          aria-labelledby="c-titre"
          className="card flex min-w-0 flex-[1_1_380px] flex-col px-[22px] pb-5 pt-[18px]"
        >
          <SectionTitle id="c-titre" aside="avec le délai fournisseur">
            À commander
          </SectionTitle>
          {reorder.length === 0 ? (
            <div className="pt-4">
              <EmptyState title="Rien à commander dans les 3 semaines">
                Le stock couvre la consommation et les délais.
              </EmptyState>
            </div>
          ) : (
            <ul className="mb-4 mt-2.5 flex flex-col">
              {reorder.slice(0, 6).map((r) => (
                <li
                  key={r.articleId}
                  className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 border-b border-line-2 py-3 last:border-b-0"
                >
                  <FamilleTile famille={r.famille} />
                  <span className="flex min-w-0 flex-[1_1_150px] flex-col gap-[3px]">
                    <span className="text-sm font-medium">{r.name}</span>
                    <span className="text-[12.5px] text-muted">
                      {r.joursRestants === null
                        ? `En stock : ${fmtQty(r, r.stock).main}`
                        : `Stock pour ${fmtNum(r.joursRestants)} j`}
                      , délai {r.delai} j
                    </span>
                  </span>
                  <span className="flex items-center gap-3.5 max-sm:w-full max-sm:justify-between max-sm:pl-[56px]">
                    <span className="flex flex-col items-end gap-1 max-sm:items-start">
                      <span
                        className={`chip text-xs text-muted ${r.urgence === "crit" ? "chip-crit" : r.urgence === "warn" ? "chip-warn" : "chip-neutral"}`}
                      >
                        avant le
                      </span>
                      {r.commanderAvant.getTime() <= now.getTime() ? (
                        <span className="text-[15px] font-medium leading-none">
                          aujourd&apos;hui
                        </span>
                      ) : (
                        <span className="mono text-[17px] leading-none">
                          {fmtDayShort(r.commanderAvant, tz)}
                        </span>
                      )}
                    </span>
                    <span className="flex w-[92px] flex-none justify-end">
                      {r.commandeEnCours ? (
                        <Link
                          href="/commandes"
                          className="text-right text-[13px] font-medium"
                        >
                          {r.commandeEnCours}
                          <span className="block text-xs font-normal text-muted">
                            en cours
                          </span>
                        </Link>
                      ) : canAct ? (
                        <ActionButton
                          action={prepareCommande}
                          fields={{ articleId: r.articleId }}
                          className="btn btn-sm btn-outline"
                          pendingLabel="…"
                        >
                          Préparer
                          <span className="sr-only-lk">
                            {" "}
                            la commande : {r.name}
                          </span>
                        </ActionButton>
                      ) : (
                        <span className="text-right text-xs text-muted">
                          {fmtQty(r, r.quantiteConseillee).main} conseillées
                        </span>
                      )}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto">
            {canAct && aPasser.length > 0 ? (
              <ActionButton
                action={prepareToutesCommandes}
                className="btn btn-pill w-full justify-between"
                pendingLabel="Préparation…"
                showOk
              >
                {fournisseursAPasser > 1
                  ? `Préparer les ${fournisseursAPasser} bons de commande`
                  : "Préparer le bon de commande"}
                <PillArrow />
              </ActionButton>
            ) : reorder.length > 0 ? (
              <Link
                href="/commandes"
                className="btn btn-pill w-full justify-between"
              >
                Relire les bons en cours
                <PillArrow />
              </Link>
            ) : null}
          </div>
        </section>
      </div>

      <div className="flex flex-wrap items-stretch gap-3.5">
        <section
          aria-labelledby="d-titre"
          className="card min-w-0 flex-[2_1_600px] px-2.5 pb-2 pt-[18px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 px-3 pb-2">
            <h2
              id="d-titre"
              className="text-[19px] font-medium tracking-[-0.01em]"
            >
              Consommation par dossier
            </h2>
            {canAct ? (
              <Link
                href="/dossiers"
                className="flex items-center gap-1.5 text-[13.5px] text-muted-2"
              >
                Tous les dossiers
                <Icon name="chevron" size={15} />
              </Link>
            ) : null}
          </div>
          {stats.length === 0 ? (
            <div className="px-3 pb-3">
              <EmptyState title="Aucun dossier sur la période">
                Créez un dossier de fabrication pour suivre son papier.
              </EmptyState>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-lk min-w-[660px]">
                <thead>
                  <tr>
                    <th scope="col" className="w-[38%]">
                      Dossier
                    </th>
                    <th scope="col" className="w-[22%]">
                      Gâche
                    </th>
                    <th scope="col" className="w-[10%] !text-right">
                      Taux
                    </th>
                    <th scope="col" className="w-[13%] !text-right">
                      Consommé
                    </th>
                    <th scope="col" className="w-[17%] !text-right">
                      Coût matière
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {stats.slice(0, 8).map((d) => {
                    const mesure =
                      d.feuillesPrevues > 0 && d.papierConsomme > 0;
                    return (
                      <tr key={d.id}>
                        <th scope="row">
                          <span className="flex flex-col gap-0.5">
                            <span>
                              {d.titre}, {fmtNum(d.quantite)} ex.
                            </span>
                            <span className="mono text-xs font-normal text-muted">
                              {d.numero}
                            </span>
                          </span>
                        </th>
                        <td>
                          {!mesure ? (
                            <span className="chip chip-neutral text-sm">
                              Pas encore mesurée
                            </span>
                          ) : d.gache > objectif ? (
                            <span className="chip chip-crit text-sm">
                              Au-dessus de l&apos;objectif
                            </span>
                          ) : (
                            <span className="chip chip-ok text-sm">
                              Dans l&apos;objectif
                            </span>
                          )}
                        </td>
                        <td className="num">
                          {mesure ? fmtPct(d.gache) : "—"}
                        </td>
                        <td className="num">{fmtNum(d.papierConsomme)} f.</td>
                        <td className="num">{fmtFcfa(d.cout)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section
          aria-labelledby="v-titre"
          className="card flex min-w-0 flex-[1_1_340px] flex-col gap-4 px-[22px] pb-5 pt-[18px]"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2
              id="v-titre"
              className="text-[19px] font-medium tracking-[-0.01em]"
            >
              Valeur du stock
            </h2>
            <span className="mono text-[17px]">
              {fmtCompact(valeur.total)} F
            </span>
          </div>
          <div className="flex flex-col gap-3">
            {valeur.groupes.map((g) => (
              <div key={g.label} className="flex items-center gap-3 text-sm">
                <span className="w-[132px] flex-none">{g.label}</span>
                <span aria-hidden="true" className="bar flex-1 !h-3">
                  <span
                    className="bar-fill bg-cmyk"
                    style={{ width: `${(g.valeur / maxGroupe) * 100}%` }}
                  />
                </span>
                <span className="mono w-16 text-right">
                  {fmtCompact(g.valeur)}
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-4 border-t border-line-2 pt-3.5 text-sm text-muted-2">
            <span>
              <span className="mono text-ink">{enCours.length}</span> dossier
              {enCours.length > 1 ? "s" : ""} en cours
            </span>
            <span aria-hidden="true" className="h-4 w-px bg-line" />
            <span>
              <span className="mono text-ink">{auDessus}</span> au-dessus de la
              gâche prévue
            </span>
          </div>
          <Link href="/stock" className="btn btn-pill mt-auto justify-between">
            Voir l&apos;inventaire
            <PillArrow />
          </Link>
        </section>
      </div>
    </>
  );
}
