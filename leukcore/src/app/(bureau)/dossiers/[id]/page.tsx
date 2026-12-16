import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LoadingBlock, PageHeader } from "@/components/page-header";
import { articles, db, dossiers, mouvements, postes, users } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { dossierStats } from "@/lib/data/dossiers";
import { getOrg } from "@/lib/data/org";
import { fmtDate, fmtFcfa, fmtNum, fmtPct, fmtQtyText, fmtTime } from "@/lib/format";

export const metadata: Metadata = { title: "Dossier" };

const MOTIF: Record<string, string> = { production: "Production", calage: "Calage", gache: "Gâche", maintenance: "Maintenance" };

export default function DossierPage({ params }: PageProps<"/dossiers/[id]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Dossier params={params} />
    </Suspense>
  );
}

async function Dossier({ params }: { params: PageProps<"/dossiers/[id]">["params"] }) {
  const user = await requireUser(["responsable"]);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [d] = await db.select({ statut: dossiers.statut }).from(dossiers).where(and(eq(dossiers.id, id), eq(dossiers.orgId, user.orgId))).limit(1);
  if (!d) notFound();
  const [org, stats, mvts] = await Promise.all([
    getOrg(user.orgId),
    dossierStats(user.orgId, { statut: d.statut as "en_cours" | "termine", sinceDays: 3650 }),
    db
      .select({
        id: mouvements.id,
        quantite: mouvements.quantite,
        motif: mouvements.motif,
        createdAt: mouvements.createdAt,
        coutUnitaire: mouvements.coutUnitaire,
        article: articles.name,
        unite: articles.unite,
        feuillesParRame: articles.feuillesParRame,
        poste: postes.name,
        par: users.name,
      })
      .from(mouvements)
      .innerJoin(articles, eq(articles.id, mouvements.articleId))
      .leftJoin(postes, eq(postes.id, mouvements.posteId))
      .leftJoin(users, eq(users.id, mouvements.userId))
      .where(and(eq(mouvements.dossierId, id), eq(mouvements.orgId, user.orgId), eq(mouvements.type, "sortie")))
      .orderBy(desc(mouvements.createdAt)),
  ]);
  const s = stats.find((x) => x.id === id);
  if (!s) notFound();
  const tz = org.timezone;
  return (
    <>
      <PageHeader
        title={`${s.numero}, ${s.titre}`}
        sub={`${fmtNum(s.quantite)} exemplaires sur ${s.poste ?? "machine non renseignée"}, ${s.statut === "termine" ? "terminé" : "en cours"}`}
        actions={
          <Link href="/dossiers" className="btn btn-outline">
            Tous les dossiers
          </Link>
        }
      />
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(200px,1fr))]">
        {[
          ["Papier prévu", s.feuillesPrevues ? `${fmtNum(s.feuillesPrevues)} f.` : "Non renseigné"],
          ["Papier consommé", `${fmtNum(s.papierConsomme)} f.`],
          ["Gâche", s.feuillesPrevues ? fmtPct(s.gache) : "—"],
          ["Coût matière", fmtFcfa(s.cout)],
        ].map(([l, v]) => (
          <div key={l} className="card flex flex-col gap-2 p-5">
            <span className="text-sm text-muted">{l}</span>
            <span className="mono text-[26px]">{v}</span>
          </div>
        ))}
      </div>
      <section aria-labelledby="s-titre" className="card px-2.5 pb-2 pt-5">
        <h2 id="s-titre" className="px-3 pb-2.5 text-[19px] font-medium">Sorties sur ce dossier</h2>
        {mvts.length === 0 ? (
          <p className="px-3 pb-3 text-muted">Aucune sortie pour l&apos;instant.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table-lk min-w-[720px]">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Article</th>
                  <th scope="col">Motif</th>
                  <th scope="col" className="!text-right">Quantité</th>
                  <th scope="col" className="!text-right">Coût</th>
                </tr>
              </thead>
              <tbody>
                {mvts.map((m) => (
                  <tr key={m.id}>
                    <td className="mono text-sm">
                      {fmtDate(m.createdAt, tz)} {fmtTime(m.createdAt, tz)}
                    </td>
                    <th scope="row">
                      {m.article}
                      <span className="sub">{[m.poste, m.par].filter(Boolean).join(", ")}</span>
                    </th>
                    <td>{m.motif ? MOTIF[m.motif] : "—"}</td>
                    <td className="num">{fmtQtyText(m, -m.quantite)}</td>
                    <td className="num">{fmtFcfa(-m.quantite * m.coutUnitaire)}</td>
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
