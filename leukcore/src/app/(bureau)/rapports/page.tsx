import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { LoadingBlock, PageHeader } from "@/components/page-header";
import { RestoreForm } from "@/components/restore-form";
import { db, sauvegardes, users } from "@/db";
import { requireUser } from "@/lib/auth/session";
import { getOrg } from "@/lib/data/org";
import { fmtDate, fmtTime, isoDay } from "@/lib/format";
import { REPORTS } from "@/lib/reports";
import { basculerRapport, restaurer, sauvegarderMaintenant } from "./actions";

export const metadata: Metadata = { title: "Rapports et sauvegarde" };

const TYPE_LABEL: Record<string, string> = { auto: "Automatique", manuelle: "Manuelle", avant_restauration: "Avant restauration" };

function fmtSize(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(".", ",")} Mo`;
  return `${Math.max(1, Math.round(n / 1000))} ko`;
}

export default function RapportsPage() {
  return (
    <>
      <PageHeader title="Rapports et sauvegardes" sub="Vos chiffres en Excel ou PDF, et une copie de tout, chaque nuit." />
      <Suspense fallback={<LoadingBlock />}>
        <Rapports />
      </Suspense>
    </>
  );
}

async function Rapports() {
  const user = await requireUser(["responsable", "lecture"]);
  const org = await getOrg(user.orgId);
  const tz = org.timezone;
  const now = new Date();
  const au = isoDay(now, tz);
  const du = isoDay(new Date(now.getTime() - 29 * 86400000), tz);
  const reports = Object.entries(REPORTS).filter(([, r]) => (r.roles as string[]).includes(user.role));
  const isResp = user.role === "responsable";
  const backups = isResp
    ? await db
        .select({ id: sauvegardes.id, type: sauvegardes.type, taille: sauvegardes.taille, createdAt: sauvegardes.createdAt, par: users.name })
        .from(sauvegardes)
        .leftJoin(users, eq(users.id, sauvegardes.creeParId))
        .where(and(eq(sauvegardes.orgId, user.orgId)))
        .orderBy(desc(sauvegardes.createdAt))
        .limit(30)
    : [];
  const last = backups.find((b) => b.type !== "avant_restauration");
  return (
    <>
      <div className="flex flex-wrap items-start gap-4">
        <section aria-labelledby="e-titre" className="card min-w-0 flex-[2_1_560px] p-6">
          <h2 id="e-titre" className="mb-4 text-[19px] font-bold">Nouvel export</h2>
          <form method="get" action="/api/export" className="flex flex-col gap-5">
            <fieldset>
              <legend className="label mb-2">Rapport</legend>
              <div className="grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
                {reports.map(([k, r], i) => (
                  <label key={k} className="flex cursor-pointer flex-col gap-0.5 rounded-xl border border-line p-3.5 has-[:checked]:border-ink has-[:checked]:bg-cmyk-tint">
                    <input type="radio" name="type" value={k} defaultChecked={i === 0} className="sr-only-lk" />
                    <span className="font-semibold">{r.label}</span>
                    <span className="text-sm text-muted">{r.desc}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="flex flex-wrap gap-4">
              <label className="label">
                Du
                <input type="date" name="du" defaultValue={du} max={au} required className="field font-normal" />
              </label>
              <label className="label">
                Au
                <input type="date" name="au" defaultValue={au} max={au} required className="field font-normal" />
              </label>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <button type="submit" name="format" value="xlsx" className="btn btn-primary">
                Télécharger en Excel
              </button>
              <button type="submit" name="format" value="csv" className="btn btn-outline">
                CSV
              </button>
              <button type="submit" formAction="/rapports/imprimer" formTarget="_blank" className="btn btn-outline">
                PDF à imprimer
              </button>
            </div>
          </form>
        </section>

        {isResp ? (
          <section aria-labelledby="s-titre" className="card-dark on-dark flex min-w-0 flex-[1_1_300px] flex-col gap-3 p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 id="s-titre" className="text-[19px] font-bold">Sauvegarde automatique</h2>
              <span className="chip chip-ink !bg-cmyk !text-ink">Activée</span>
            </div>
            <div className="flex justify-between border-t border-ink-2 pt-3">
              <span className="text-on-dark">Fréquence</span>
              <span>Chaque nuit à 23:00 (UTC)</span>
            </div>
            <div className="flex justify-between">
              <span className="text-on-dark">Conservation</span>
              <span>90 jours</span>
            </div>
            <div className="flex justify-between">
              <span className="text-on-dark">Dernière</span>
              <span>{last ? `${fmtDate(last.createdAt, tz)} à ${fmtTime(last.createdAt, tz)}` : "Aucune pour l'instant"}</span>
            </div>
            <ActionButton action={sauvegarderMaintenant} className="btn btn-primary mt-1 w-full" pendingLabel="Sauvegarde…">
              Sauvegarder maintenant
            </ActionButton>
            <div className="mt-2 flex flex-col gap-1 border-t border-ink-2 pt-3">
              <span className="font-semibold">Rapport de la semaine</span>
              <span className="text-sm text-on-dark">Gâche, commandes à passer et écarts, le lundi matin.</span>
            </div>
            {(
              [
                ["email", "Par e-mail", org.rapportEmail],
                ["whatsapp", "Par WhatsApp", org.rapportWhatsapp],
              ] as const
            ).map(([canal, label, on]) => (
              <div key={canal} className="flex items-center justify-between">
                <span>{label}</span>
                <ActionButton action={basculerRapport} fields={{ canal }} className={`btn btn-sm ${on ? "btn-primary" : "border border-ink-3 bg-ink-2 text-paper"}`}>
                  {on ? "Activé" : "Désactivé"}
                </ActionButton>
              </div>
            ))}
            <span className="text-sm text-on-dark">Vos choix sont enregistrés. L&apos;envoi automatique démarrera une fois le service d&apos;envoi branché.</span>
          </section>
        ) : null}
      </div>

      {isResp ? (
        <section aria-labelledby="h-titre" className="card px-2.5 pb-2 pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-3 pb-2.5">
            <h2 id="h-titre" className="text-[19px] font-bold">Historique des sauvegardes</h2>
            <span className="text-sm text-muted">Seul le responsable de production peut restaurer</span>
          </div>
          {backups.length === 0 ? (
            <p className="px-3 pb-4 text-muted">Aucune sauvegarde pour l&apos;instant. La première sera faite cette nuit, ou maintenant avec le bouton.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="table-lk min-w-[640px]">
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Type</th>
                    <th scope="col" className="!text-right">Taille</th>
                    <th scope="col" className="!text-right"><span className="sr-only-lk">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {backups.map((b) => {
                    const date = `${fmtDate(b.createdAt, tz)} ${fmtTime(b.createdAt, tz)}`;
                    return (
                      <tr key={b.id}>
                        <td className="mono">{date}</td>
                        <td>
                          {TYPE_LABEL[b.type] ?? b.type}
                          {b.par ? `, ${b.par}` : ""}
                        </td>
                        <td className="num">{fmtSize(b.taille)}</td>
                        <td>
                          <span className="flex items-start justify-end gap-3">
                            <a href={`/api/sauvegardes/${b.id}`} className="btn btn-sm">
                              Télécharger
                            </a>
                            <RestoreForm action={restaurer} id={b.id} date={date} />
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}
    </>
  );
}
