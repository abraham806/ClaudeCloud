import type { Metadata } from "next";
import { Suspense } from "react";
import { MouvementForm } from "@/components/mouvement-form";
import { LoadingBlock, PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { toArticleOptions } from "@/lib/data/options";
import { listArticles } from "@/lib/data/stock";
import { enregistrerReception } from "../actions";

export const metadata: Metadata = { title: "Nouvelle réception" };

export default function ReceptionPage({ searchParams }: PageProps<"/stock/reception">) {
  return (
    <>
      <PageHeader title="Nouvelle réception" sub="Une entrée hors commande. Pour une commande envoyée, réceptionnez-la depuis Commandes." />
      <Suspense fallback={<LoadingBlock />}>
        <Form searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/stock/reception">["searchParams"] }) {
  const user = await requireUser(["responsable", "magasinier"]);
  const sp = await searchParams;
  const rows = await listArticles(user.orgId);
  return <MouvementForm kind="reception" action={enregistrerReception} articles={toArticleOptions(rows)} defaultArticleId={typeof sp.article === "string" ? sp.article : undefined} />;
}
