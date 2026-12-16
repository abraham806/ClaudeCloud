import type { Metadata } from "next";
import QRCode from "qrcode";
import { Suspense } from "react";
import { LoadingBlock, PageHeader } from "@/components/page-header";
import { requireUser } from "@/lib/auth/session";
import { listEmplacements } from "@/lib/data/referentiel";
import { listArticles } from "@/lib/data/stock";
import { LabelStudio, type LabelItem } from "./label-studio";

export const metadata: Metadata = { title: "Étiquettes" };

async function qr(text: string) {
  return QRCode.toString(text, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#121212", light: "#ffffff" } });
}

export default function EtiquettesPage({ searchParams }: PageProps<"/etiquettes">) {
  return (
    <>
      <div className="no-print">
        <PageHeader title="Étiquettes" sub="Collez, scannez : la tablette remplit la sortie toute seule." />
      </div>
      <Suspense fallback={<LoadingBlock />}>
        <Studio searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Studio({ searchParams }: { searchParams: PageProps<"/etiquettes">["searchParams"] }) {
  const user = await requireUser(["responsable", "magasinier"]);
  const sp = await searchParams;
  const [articles, emplacements] = await Promise.all([listArticles(user.orgId), listEmplacements(user.orgId)]);
  const articleItems: LabelItem[] = await Promise.all(
    articles.map(async (a) => ({
      id: a.id,
      name: a.name,
      code: a.ref,
      where: a.emplacement ?? "",
      svg: await qr(`LK:A:${a.ref}`),
    })),
  );
  const emplacementItems: LabelItem[] = await Promise.all(
    emplacements.map(async (e) => ({ id: e.id, name: e.label, code: e.code, where: "Emplacement", svg: await qr(`LK:E:${e.code}`) })),
  );
  const preselect = typeof sp.articles === "string" ? sp.articles.split(",") : [];
  return <LabelStudio articles={articleItems} emplacements={emplacementItems} preselect={preselect} />;
}
