import type { Metadata } from "next";
import { Suspense } from "react";
import { MouvementForm } from "@/components/mouvement-form";
import { LoadingBlock, PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { listDossiersOuverts, listPostes } from "@/lib/data/magasin";
import { toArticleOptions } from "@/lib/data/options";
import { listArticles } from "@/lib/data/stock";
import { enregistrerSortie } from "../actions";

export const metadata: Metadata = { title: "Sortie manuelle" };

export default function SortiePage() {
  return (
    <>
      <PageHeader title="Sortie manuelle" sub="Rattachez la sortie à un dossier pour qu'elle compte dans la gâche." />
      <Suspense fallback={<LoadingBlock />}>
        <Form />
      </Suspense>
    </>
  );
}

async function Form() {
  const user = await requireUser(["responsable", "magasinier"]);
  const [rows, dossiers, postes] = await Promise.all([listArticles(user.orgId), listDossiersOuverts(user.orgId), listPostes(user.orgId)]);
  return (
    <MouvementForm
      kind="sortie"
      action={enregistrerSortie}
      articles={toArticleOptions(rows)}
      dossiers={dossiers.map((d) => ({ id: d.id, label: `${d.numero}, ${d.titre}`, posteId: d.posteId }))}
      postes={postes}
    />
  );
}
