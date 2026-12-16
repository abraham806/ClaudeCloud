import type { Metadata } from "next";
import { Suspense } from "react";
import { ArticleForm } from "@/components/article-form";
import { LoadingBlock, PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { listEmplacements, listFournisseurs } from "@/lib/data/referentiel";
import { enregistrerArticle } from "../../actions";

export const metadata: Metadata = { title: "Nouvel article" };

export default function NouvelArticlePage() {
  return (
    <>
      <PageHeader title="Nouvel article" sub="Le stock de départ s'enregistre ensuite par une réception." />
      <Suspense fallback={<LoadingBlock />}>
        <Form />
      </Suspense>
    </>
  );
}

async function Form() {
  const user = await requireUser(["responsable", "magasinier"]);
  const [emplacements, fournisseurs] = await Promise.all([listEmplacements(user.orgId), listFournisseurs(user.orgId)]);
  return <ArticleForm action={enregistrerArticle} initial={{}} emplacements={emplacements} fournisseurs={fournisseurs} submitLabel="Créer l'article" />;
}
