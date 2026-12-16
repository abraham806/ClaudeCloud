import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticleForm } from "@/components/article-form";
import { LoadingBlock, PageHeader } from "@/components/page-header";
import { articles, db, dossiers, mouvements, users } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { getOrg } from "@/lib/data/org";
import { listEmplacements, listFournisseurs } from "@/lib/data/referentiel";
import { fmtDate, fmtQtyText, fmtTime } from "@/lib/format";
import { enregistrerArticle } from "../../actions";

export const metadata: Metadata = { title: "Article" };

export default function ArticlePage({ params }: PageProps<"/stock/articles/[id]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Article params={params} />
    </Suspense>
  );
}

const TYPE_LABEL: Record<string, string> = { entree: "Entrée", sortie: "Sortie", ajustement: "Ajustement" };

async function Article({ params }: { params: PageProps<"/stock/articles/[id]">["params"] }) {
  const user = await requireUser(["responsable", "magasinier"]);
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [a] = await db
    .select()
    .from(articles)
    .where(and(eq(articles.id, id), eq(articles.orgId, user.orgId)))
    .limit(1);
  if (!a) notFound();
  const [org, emplacements, fournisseurs, recents] = await Promise.all([
    getOrg(user.orgId),
    listEmplacements(user.orgId),
    listFournisseurs(user.orgId),
    db
      .select({ id: mouvements.id, type: mouvements.type, quantite: mouvements.quantite, createdAt: mouvements.createdAt, note: mouvements.note, dossier: dossiers.numero, par: users.name })
      .from(mouvements)
      .leftJoin(dossiers, eq(dossiers.id, mouvements.dossierId))
      .leftJoin(users, eq(users.id, mouvements.userId))
      .where(and(eq(mouvements.articleId, a.id), eq(mouvements.orgId, user.orgId)))
      .orderBy(desc(mouvements.createdAt))
      .limit(12),
  ]);
  const tz = org.timezone;
  return (
    <>
      <PageHeader
        title={a.name}
        sub={a.statut === "propose" ? "Proposé par l'atelier : complétez la fiche puis enregistrez pour l'ajouter au stock." : `Référence ${a.ref}, en stock : ${fmtQtyText(a, a.stock)}`}
        actions={
          a.statut === "actif" ? (
            <>
              <Link href={`/stock/reception?article=${a.id}`} className="btn btn-primary">
                Entrée
              </Link>
              <Link href={`/etiquettes?articles=${a.id}`} className="btn btn-outline">
                Étiquette
              </Link>
            </>
          ) : null
        }
      />
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-[2_1_560px]">
          <ArticleForm
            action={enregistrerArticle}
            initial={{ ...a, coutUnitaire: a.coutUnitaire, seuil: a.seuil }}
            emplacements={emplacements}
            fournisseurs={fournisseurs}
            submitLabel={a.statut === "propose" ? "Ajouter au stock" : "Enregistrer"}
          />
        </div>
        <section aria-labelledby="m-titre" className="card min-w-0 flex-[1_1_300px] p-5">
          <h2 id="m-titre" className="mb-1 text-[19px] font-bold">Derniers mouvements</h2>
          {recents.length === 0 ? (
            <p className="py-3 text-sm text-muted">Aucun mouvement pour l&apos;instant.</p>
          ) : (
            recents.map((m) => (
              <div key={m.id} className="flex justify-between gap-3 border-t border-line-2 py-3 first-of-type:border-t-0">
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">
                    {TYPE_LABEL[m.type]}
                    {m.dossier ? <span className="mono font-normal text-muted"> {m.dossier}</span> : null}
                  </span>
                  <span className="text-sm text-muted">
                    {fmtDate(m.createdAt, tz)} à {fmtTime(m.createdAt, tz)}
                    {m.par ? `, ${m.par}` : ""}
                  </span>
                </span>
                <span className={`mono whitespace-nowrap ${m.quantite < 0 ? "" : "font-semibold"}`}>
                  {m.quantite > 0 ? "+" : "−"}
                  {fmtQtyText(a, Math.abs(m.quantite))}
                </span>
              </div>
            ))
          )}
        </section>
      </div>
    </>
  );
}
