import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/page-header";
import { PrintButton } from "@/components/print-button";
import { commandes, db } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { listCommandes } from "@/lib/data/commandes";
import { getOrg } from "@/lib/data/org";
import { fmtDate, fmtFcfa, fmtNum, fmtQty } from "@/lib/format";

export const metadata: Metadata = { title: "Bon de commande" };

export default function BonPage({ params }: PageProps<"/commandes/[id]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Bon params={params} />
    </Suspense>
  );
}

async function Bon({ params }: { params: PageProps<"/commandes/[id]">["params"] }) {
  const user = await requireUser(["responsable", "magasinier"]);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [own] = await db.select({ createdAt: commandes.createdAt }).from(commandes).where(and(eq(commandes.id, id), eq(commandes.orgId, user.orgId))).limit(1);
  if (!own) notFound();
  const org = await getOrg(user.orgId);
  const c = (await listCommandes(user.orgId, own.createdAt)).find((x) => x.id === id);
  if (!c) notFound();
  const total = c.lignes.reduce((s, l) => s + l.quantite * l.cout, 0);
  return (
    <>
      <div className="no-print flex justify-end">
        <PrintButton label="Imprimer ou enregistrer en PDF" />
      </div>
      <article className="card mx-auto flex w-full max-w-[800px] flex-col gap-6 p-10 print:border-0 print:p-0">
        <header className="flex flex-wrap justify-between gap-6">
          <div className="flex flex-col gap-1">
            <span className="text-2xl font-extrabold">{org.name}</span>
            {org.whatsapp ? <span className="text-sm text-muted-2">WhatsApp {org.whatsapp}</span> : null}
          </div>
          <div className="flex flex-col items-end gap-1 text-right">
            <span className="text-2xl font-bold">Bon de commande</span>
            <span className="mono text-lg">{c.numero}</span>
            <span className="text-sm text-muted-2">du {fmtDate(c.envoyeeAt ?? c.createdAt, org.timezone)}</span>
          </div>
        </header>
        <div className="flex flex-col gap-1 rounded-xl bg-paper-2 p-4 print:border print:border-line">
          <span className="text-sm text-muted">Fournisseur</span>
          <span className="font-semibold">{c.fournisseur ?? "À compléter"}</span>
          {c.contact ? <span className="text-sm">{c.contact}</span> : null}
        </div>
        <table className="table-lk">
          <thead>
            <tr>
              <th scope="col">Référence</th>
              <th scope="col">Désignation</th>
              <th scope="col" className="!text-right">Quantité</th>
              <th scope="col" className="!text-right">Prix indicatif</th>
            </tr>
          </thead>
          <tbody>
            {c.lignes.map((l) => {
              const q = fmtQty(l, l.quantite);
              return (
                <tr key={l.id}>
                  <td className="mono">{l.ref}</td>
                  <th scope="row">{l.article}</th>
                  <td className="num">
                    {q.main}
                    {q.sub ? <span className="sub">{q.sub}</span> : null}
                  </td>
                  <td className="num">{fmtFcfa(l.quantite * l.cout)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="flex justify-end gap-6 border-t border-line pt-4">
          <span className="text-muted-2">Total indicatif</span>
          <span className="mono font-semibold">{fmtFcfa(total)}</span>
        </div>
        <footer className="text-sm text-muted-2">
          Livraison souhaitée sous {fmtNum(c.delai ?? 7)} jours. Merci de rappeler le numéro {c.numero} sur le bon de livraison.
        </footer>
      </article>
    </>
  );
}
