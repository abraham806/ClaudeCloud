import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { LigneForm } from "@/components/ligne-form";
import { EmptyState, LoadingBlock, PageHeader } from "@/components/page-header";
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
        sub="Les bons se préparent depuis « À commander » du tableau de bord, avec la quantité conseillée."
        actions={
          user.role === "responsable" ? (
            <Link href="/tableau-de-bord" className="btn btn-outline">
              Voir ce qui est à commander
            </Link>
          ) : null
        }
      />

      <section aria-labelledby="p-titre" className="flex flex-col gap-3">
        <h2 id="p-titre" className="text-[19px] font-bold">
          À envoyer ({preparees.length})
        </h2>
        {preparees.length === 0 ? (
          <EmptyState title="Aucun bon à envoyer" />
        ) : (
          preparees.map((c) => (
            <Bon key={c.id} c={c} tz={tz}>
              <span className="text-sm text-muted-2">
                Préparé le {fmtDate(c.createdAt, tz)}
                {c.creePar ? ` par ${c.creePar}` : ""}. Arrivée prévue {c.delai ?? 7} jours après l&apos;envoi.
              </span>
              <div className="flex flex-wrap gap-2">
                <Link href={`/commandes/${c.id}`} className="btn btn-sm btn-outline">
                  Imprimer le bon
                </Link>
                <ActionButton action={marquerEnvoyee} fields={{ id: c.id }} className="btn btn-sm btn-primary">
                  Marquer envoyé
                </ActionButton>
                <ActionButton action={annulerCommande} fields={{ id: c.id }} className="btn btn-sm btn-outline" confirm={`Annuler le bon ${c.numero} ?`}>
                  Annuler
                </ActionButton>
              </div>
            </Bon>
          ))
        )}
      </section>

      <section aria-labelledby="e-titre" className="flex flex-col gap-3">
        <h2 id="e-titre" className="text-[19px] font-bold">
          En attente de livraison ({envoyees.length})
        </h2>
        {envoyees.length === 0 ? (
          <EmptyState title="Aucune livraison attendue" />
        ) : (
          envoyees.map((c) => {
            const late = !!c.attenduLe && c.attenduLe < today;
            return (
              <Bon key={c.id} c={c} tz={tz}>
                <span className={`text-sm ${late ? "font-semibold text-crit" : "text-muted-2"}`}>
                  {c.attenduLe ? `${late ? "En retard : attendue le" : "Attendue le"} ${fmtDayShort(new Date(`${c.attenduLe}T12:00:00Z`), tz)}` : "Date d'arrivée inconnue"}
                </span>
                <ReceptionForm id={c.id} />
              </Bon>
            );
          })
        )}
      </section>

      {closes.length ? (
        <section aria-labelledby="c-titre" className="card px-2.5 pb-2 pt-5">
          <h2 id="c-titre" className="px-3 pb-2.5 text-[19px] font-bold">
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
                    <th scope="row" className="mono">
                      <Link href={`/commandes/${c.id}`}>{c.numero}</Link>
                    </th>
                    <td>{c.fournisseur ?? "Non renseigné"}</td>
                    <td className="!whitespace-normal">{c.lignes.map((l) => l.article).join(", ")}</td>
                    <td>
                      {c.statut === "recue" ? (
                        <span className="chip chip-ok">Reçue le {c.recueAt ? fmtDate(c.recueAt, tz) : ""}</span>
                      ) : (
                        <span className="chip chip-neutral">Annulée</span>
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
    <article className="card flex flex-col gap-3 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-lg font-bold">
          <span className="mono">{c.numero}</span>, {c.fournisseur ?? "fournisseur non renseigné"}
        </h3>
        <span className="mono text-sm text-muted">environ {fmtFcfa(total)}</span>
      </div>
      <ul className="flex flex-col">
        {c.lignes.map((l) => {
          const q = fmtQty(l, l.quantite);
          return (
            <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line-2 py-2.5">
              <span>
                {l.article} <span className="mono text-sm text-muted">{l.ref}</span>
              </span>
              <span className="flex flex-wrap items-center gap-3">
                <span className="mono">
                  {q.main}
                  {q.sub ? <span className="text-sm text-muted"> ({q.sub})</span> : null}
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
      <ActionButton action={annulerCommande} fields={{ id }} className="btn btn-sm btn-outline" confirm="Annuler cette commande ?">
        Annuler
      </ActionButton>
    </div>
  );
}
