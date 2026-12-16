import type { Metadata } from "next";
import { Suspense } from "react";
import { requireUser } from "@/lib/auth/session";
import { mesDemandes } from "@/lib/data/atelier";
import { dossierStats } from "@/lib/data/dossiers";
import { getOrg } from "@/lib/data/org";
import { listArticles } from "@/lib/data/stock";
import { fmtQtyText, fmtTime } from "@/lib/format";
import { AtelierApp, type AtelierData } from "./atelier-app";

export const metadata: Metadata = { title: "Atelier" };

export default function AtelierPage() {
  return (
    <Suspense fallback={<div role="status" className="card p-10 text-center text-muted">Ouverture du poste…</div>}>
      <Atelier />
    </Suspense>
  );
}

async function Atelier() {
  const user = await requireUser(["conducteur"]);
  const now = new Date();
  const [org, dossiers, articles, demandes] = await Promise.all([
    getOrg(user.orgId),
    dossierStats(user.orgId, { statut: "en_cours" }),
    listArticles(user.orgId),
    mesDemandes(user.orgId, user.userId, new Date(now.getTime() - 18 * 3600000)),
  ]);
  const data: AtelierData = {
    userId: user.userId,
    posteId: user.posteId,
    gacheObjectif: org.gacheObjectif,
    dossiers: dossiers
      .map((d) => ({
        id: d.id,
        numero: d.numero,
        titre: d.titre,
        quantite: d.quantite,
        posteId: d.posteId,
        feuillesPrevues: d.feuillesPrevues,
        papierConsomme: d.papierConsomme,
        gache: d.gache,
      }))
      .sort((a, b) => Number(b.posteId === user.posteId) - Number(a.posteId === user.posteId)),
    articles: articles.map((a) => ({
      id: a.id,
      ref: a.ref,
      name: a.name,
      famille: a.famille,
      unite: a.unite,
      feuillesParRame: a.unite === "feuille" ? a.feuillesParRame : null,
      emplacement: a.emplacement,
      stockText: fmtQtyText(a, a.stock),
    })),
    demandes: demandes.map((d) => ({
      id: d.id,
      clientId: d.clientId,
      statut: d.statut,
      validationAuto: d.validationAuto,
      time: fmtTime(d.demandeeAt, org.timezone),
      article: d.article,
      qty: fmtQtyText(d, d.quantite),
    })),
  };
  return <AtelierApp data={data} />;
}
