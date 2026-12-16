import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ComptageForm } from "@/components/comptage-form";
import { LoadingBlock, PageHeader } from "@/components/page-header";
import { emplacements as emplacementsTable, db } from "@/db";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { ensureComptagesDuJour, listComptages } from "@/lib/data/magasin";
import { getOrg } from "@/lib/data/org";
import { fmtQtyText, isoDay } from "@/lib/format";
import { enregistrerComptage } from "../actions";

export const metadata: Metadata = { title: "Inventaire tournant" };

const UNIT_PLURAL: Record<string, string> = { feuille: "feuilles", kg: "kg", l: "litres", piece: "pièces", m: "mètres" };

export default function ComptagePage() {
  return (
    <>
      <PageHeader
        title="Inventaire tournant"
        sub="Comptez ce qui est physiquement à l'emplacement. La quantité attendue reste cachée pour ne pas influencer le comptage."
        actions={
          <Link href="/stock#tournant" className="btn btn-outline">
            Retour au stock
          </Link>
        }
      />
      <Suspense fallback={<LoadingBlock />}>
        <Liste />
      </Suspense>
    </>
  );
}

async function Liste() {
  const user = await requireUser(["responsable", "magasinier"]);
  const org = await getOrg(user.orgId);
  const jour = isoDay(new Date(), org.timezone);
  await ensureComptagesDuJour(user.orgId, jour);
  const [items, emps] = await Promise.all([
    listComptages(user.orgId, jour),
    db.select({ id: emplacementsTable.id, label: emplacementsTable.label }).from(emplacementsTable).where(eq(emplacementsTable.orgId, user.orgId)),
  ]);
  const empById = new Map(emps.map((e) => [e.id, e.label]));
  const todo = items.filter((c) => !c.compteAt);
  const done = items.filter((c) => c.compteAt);
  return (
    <>
      <section aria-labelledby="todo-titre" className="card px-6 pb-2 pt-5">
        <h2 id="todo-titre" className="text-[19px] font-medium">
          À compter ({todo.length})
        </h2>
        {todo.length === 0 ? (
          <p className="py-4 text-muted">Tout est compté pour aujourd&apos;hui. Une nouvelle liste sera prête demain.</p>
        ) : (
          todo.map((c) => (
            <ComptageForm
              key={c.id}
              action={enregistrerComptage}
              id={c.id}
              name={c.name}
              emplacement={c.emplacementId ? (empById.get(c.emplacementId) ?? null) : null}
              feuillesParRame={c.unite === "feuille" ? c.feuillesParRame : null}
              unitLabel={UNIT_PLURAL[c.unite]}
            />
          ))
        )}
      </section>
      {done.length ? (
        <section aria-labelledby="done-titre" className="card px-6 pb-2 pt-5">
          <h2 id="done-titre" className="text-[19px] font-medium">Déjà comptés</h2>
          {done.map((c) => (
            <div key={c.id} className="flex flex-wrap justify-between gap-3 border-t border-line-2 py-3">
              <span>{c.name}</span>
              <span className="flex items-center gap-3">
                <span className="mono text-sm text-muted">{fmtQtyText(c, c.compte ?? 0)} comptés</span>
                {c.ecart ? (
                  <span className="chip chip-neutral">
                    Écart {c.ecart > 0 ? "+" : "−"}
                    {fmtQtyText(c, Math.abs(c.ecart))}, stock ajusté
                  </span>
                ) : (
                  <span className="chip chip-ok">Juste</span>
                )}
              </span>
            </div>
          ))}
        </section>
      ) : null}
    </>
  );
}
