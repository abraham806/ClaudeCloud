import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { LigneForm } from "@/components/ligne-form";
import { FamilleTile } from "@/components/famille";
import { Icon } from "@/components/icons";
import { EmptyState, LoadingBlock, PageHeader, SectionTitle } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { listCommandes, type CommandeRow } from "@/lib/data/commandes";
import { getOrg } from "@/lib/data/org";
import { fmtDate, fmtDayShort, fmtFcfa, fmtQty, isoDay } from "@/lib/format";
import { annulerCommande, marquerEnvoyee, modifierLigne, receptionnerCommande } from "./actions";

export const metadata: Metadata = { title: "Commandes fournisseurs" };

const UNIT_PLURAL: Record<string, string> = { feuille: "feuilles", kg: "kg", l: "litres", piece: "pièces", m: "mètres" };

export default function CommandesPage() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Commandes />
    </Suspense>
  );
}

async function Commandes() {
  const user = await requireUser(["responsable", "magasinier"]);
  const org = await getOrg(user.orgId);
  const tz = org.timezone;
  const now = new Date();
  const all = await listCommandes(user.orgId, new Date(now.getTime() - 45 * 86400000));
  const preparees = all.filter((c) => c.statut === "preparee");
  const envoyees = all.filter((c) => c.statut === "envoyee").sort((a, b) => (a.attenduLe ?? "").localeCompare(b.attenduLe ?? ""));
  const closes = all.filter((c) => c.statut === "recue" || c.statut === "annulee");
  const today = isoDay(now, tz);

  return (
    <>
      <PageHeader
        title="Commandes fournisseurs"
        sub="Ce qu'il faut commander, et ce qui est en route."
        actions={
          user.role === "responsable" ? (
            <Link href="/tableau-de-bord" className="btn">
              <Icon name="dashboard" size={18} />
              Voir ce qui est à commander
            </Link>
          ) : null
        }
      />

      <div className="flex flex-wrap items-start gap-3.5">
        <section aria-labelledby="p-titre" className="card flex min-w-0 flex-[1_1_520px] flex-col px-[22px] pb-4 pt-[18px]">
          <SectionTitle id="p-titre" aside={preparees.length ? `${preparees.length} à envoyer` : undefined}>
            Bons prêts à relire
          </SectionTitle>
          <p className="pb-2 pt-1 text-[13px] text-muted">Préparés d&apos;après votre consommation et le délai de chaque fournisseur.</p>
          {preparees.length === 0 ? (
            <EmptyState title="Aucun bon à envoyer">Les bons se préparent depuis « À commander » du tableau de bord.</EmptyState>
          ) : (
            preparees.map((c) => (
              <Bon key={c.id} c={c} tz={tz}>
                <span className="text-[12.5px] text-muted">
                  Préparé le {fmtDate(c.createdAt, tz)}
                  {c.creePar ? ` par ${c.creePar}` : ""}. Arrivée prévue {c.delai ?? 7} jours après l&apos;envoi.
                </span>
                <div className="flex flex-wrap gap-2">
                  <ActionButton action={marquerEnvoyee} fields={{ id: c.id }} className="btn btn-sm btn-primary">
                    Marquer envoyé
                  </ActionButton>
                  <Link href={`/commandes/${c.id}`} className="btn btn-sm btn-outline">
                    <Icon name="printer" size={16} />
                    Imprimer le bon
                  </Link>
                  <ActionButton action={annulerCommande} fields={{ id: c.id }} className="btn btn-sm" confirm={`Annuler le bon ${c.numero} ?`}>
                    Annuler
                  </ActionButton>
                </div>
              </Bon>
            ))
          )}
        </section>

        <section aria-labelledby="e-titre" className="card flex min-w-0 flex-[1_1_520px] flex-col px-[22px] pb-4 pt-[18px]">
          <SectionTitle id="e-titre" aside={envoyees.length ? `${envoyees.length} en route` : undefined}>
            En route
          </SectionTitle>
          <p className="pb-2 pt-1 text-[13px] text-muted">Commandes envoyées, pas encore reçues. Le magasinier les voit aussi.</p>
          {envoyees.length === 0 ? (
            <EmptyState title="Aucune livraison attendue" />
          ) : (
            envoyees.map((c) => {
              const late = !!c.attenduLe && c.attenduLe < today;
              return (
                <Bon key={c.id} c={c} tz={tz}>
                  <span className={`chip text-[13px] ${!c.attenduLe ? "chip-neutral" : late ? "chip-crit" : "chip-ok"}`}>
                    {c.attenduLe ? `${late ? "En retard, attendue le" : "Dans les temps, attendue le"} ${fmtDayShort(new Date(`${c.attenduLe}T12:00:00Z`), tz)}` : "Date d'arrivée inconnue"}
                  </span>
                  <ReceptionForm id={c.id} />
                </Bon>
              );
            })
          )}
        </section>
      </div>

      {closes.length ? (
        <section aria-labelledby="c-titre" className="card px-2.5 pb-2 pt-[18px]">
          <h2 id="c-titre" className="px-3 pb-2.5 text-[19px] font-medium tracking-[-0.01em]">
            Historique, 45 derniers jours
          </h2>
          <div className="overflow-x-auto">
            <table className="table-lk min-w-[640px]">
              <thead>
                <tr>
                  <th scope="col">Bon</th>
                  <th scope="col">Fournisseur</th>
                  <th scope="col">Articles</th>
                  <th scope="col">État</th>
                </tr>
              </thead>
              <tbody>
                {closes.map((c) => (
                  <tr key={c.id}>
                    <th scope="row" className="mono !font-normal">
                      <Link href={`/commandes/${c.id}`}>{c.numero}</Link>
                    </th>
                    <td>{c.fournisseur ?? "Non renseigné"}</td>
                    <td className="!whitespace-normal">{c.lignes.map((l) => l.article).join(", ")}</td>
                    <td>
                      {c.statut === "recue" ? (
                        <span className="chip chip-ok text-sm">Reçue le {c.recueAt ? fmtDate(c.recueAt, tz) : ""}</span>
                      ) : (
                        <span className="chip chip-neutral text-sm">Annulée</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}

function Bon({ c, tz, children }: { c: CommandeRow; tz: string; children: React.ReactNode }) {
  const total = c.lignes.reduce((s, l) => s + l.quantite * l.cout, 0);
  return (
    <article className="flex flex-col gap-3 border-t border-line-2 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-[15px] font-medium">
          <Link href={`/commandes/${c.id}`} className="mono font-normal">
            {c.numero}
          </Link>
          , {c.fournisseur ?? "fournisseur non renseigné"}
        </h3>
        <span className="mono text-[13px] text-muted">environ {fmtFcfa(total)}</span>
      </div>
      <ul className="flex flex-col gap-2.5">
        {c.lignes.map((l) => {
          const q = fmtQty(l, l.quantite);
          return (
            <li key={l.id} className="flex flex-wrap items-center gap-3">
              <FamilleTile famille={l.famille} size={32} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="text-sm">{l.article}</span>
                <span className="mono text-xs text-muted">{l.ref}</span>
              </span>
              <span className="flex flex-wrap items-center gap-3">
                <span className="mono text-sm">
                  {q.main}
                  {q.sub ? <span className="text-xs text-muted"> ({q.sub})</span> : null}
                </span>
                {c.statut === "preparee" ? (
                  <LigneForm action={modifierLigne} id={l.id} quantite={l.quantite} feuillesParRame={l.unite === "feuille" ? l.feuillesParRame : null} unitLabel={UNIT_PLURAL[l.unite]} label={l.article} />
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
      {children}
      <span className="sr-only-lk">Créé le {fmtDate(c.createdAt, tz)}</span>
    </article>
  );
}

function ReceptionForm({ id }: { id: string }) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <ActionButton action={receptionnerCommande} fields={{ id }} className="btn btn-sm btn-primary" pendingLabel="Entrée en stock…">
        Tout réceptionner
      </ActionButton>
      <Link href={`/commandes/${id}`} className="btn btn-sm btn-outline">
        Voir le bon
      </Link>
      <ActionButton action={annulerCommande} fields={{ id }} className="btn btn-sm" confirm="Annuler cette commande ?">
        Annuler
      </ActionButton>
    </div>
  );
}
