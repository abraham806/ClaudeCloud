import type { Metadata } from "next";
import { Suspense } from "react";
import { DossierForm } from "@/components/dossier-form";
import { LoadingBlock, PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { listPostes } from "@/lib/data/magasin";
import { listArticles } from "@/lib/data/stock";
import { fmtQtyText } from "@/lib/format";
import { nextDossierNumero } from "@/lib/numbering";
import { creerDossier } from "../actions";

export const metadata: Metadata = { title: "Nouveau dossier" };

export default function NouveauDossierPage() {
  return (
    <>
      <PageHeader title="Nouveau dossier de fabrication" sub="Les conducteurs choisiront ce dossier sur la tablette pour chaque sortie." />
      <Suspense fallback={<LoadingBlock />}>
        <Form />
      </Suspense>
    </>
  );
}

async function Form() {
  const user = await requireUser(["responsable"]);
  const [postes, papiers, numero] = await Promise.all([listPostes(user.orgId), listArticles(user.orgId, { famille: ["papier"] }), nextDossierNumero(user.orgId)]);
  return (
    <DossierForm
      action={creerDossier}
      postes={postes}
      papiers={papiers.map((p) => ({ id: p.id, name: p.name, feuillesParRame: p.unite === "feuille" ? p.feuillesParRame : null, stockText: fmtQtyText(p, p.stock) }))}
      numeroSuggere={numero}
    />
  );
}
