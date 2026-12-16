import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingBlock } from "@/components/page-header";
import { PrintButton } from "@/components/print-button";
import { requireUser } from "@/lib/auth/session";
import { getOrg } from "@/lib/data/org";
import { buildReport, fmtCell, isReportType, REPORTS } from "@/lib/reports";

export const metadata: Metadata = { title: "Rapport à imprimer" };

export default function ImprimerPage({ searchParams }: PageProps<"/rapports/imprimer">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Imprimer searchParams={searchParams} />
    </Suspense>
  );
}

async function Imprimer({ searchParams }: { searchParams: PageProps<"/rapports/imprimer">["searchParams"] }) {
  const user = await requireUser(["responsable", "lecture"]);
  const sp = await searchParams;
  const type = sp.type;
  const du = typeof sp.du === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.du) ? sp.du : null;
  const au = typeof sp.au === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.au) ? sp.au : null;
  if (!isReportType(type) || !du || !au || !(REPORTS[type].roles as string[]).includes(user.role)) {
    return <p className="card p-6">Rapport introuvable. Revenez à la page Rapports.</p>;
  }
  const org = await getOrg(user.orgId);
  const r = await buildReport(type, user.orgId, du, au);
  const right = (t: string) => t !== "text" && t !== "date" && t !== "datetime";
  return (
    <>
      <div className="no-print flex justify-end">
        <PrintButton label="Imprimer ou enregistrer en PDF" />
      </div>
      <article className="card flex flex-col gap-4 p-8 print:border-0 print:p-0">
        <header className="flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="text-2xl font-extrabold">{r.title}</h1>
          <span className="text-muted-2">
            {org.name}, du {du.split("-").reverse().join("/")} au {au.split("-").reverse().join("/")}
          </span>
        </header>
        {r.rows.length === 0 ? (
          <p className="text-muted">Aucune donnée sur cette période.</p>
        ) : (
          <table className="table-lk text-sm">
            <thead>
              <tr>
                {r.columns.map((c) => (
                  <th key={c.key} scope="col" className={right(c.type) ? "!text-right" : ""}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {r.rows.map((row, i) => (
                <tr key={i}>
                  {r.columns.map((c) => (
                    <td key={c.key} className={`${right(c.type) ? "num" : ""} !whitespace-normal`}>
                      {c.type === "money" && typeof row[c.key] === "number"
                        ? new Intl.NumberFormat("fr-FR").format(row[c.key] as number)
                        : fmtCell(row[c.key], c.type, org.timezone)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <footer className="text-xs text-muted">Édité avec LeukCore, {r.rows.length} ligne{r.rows.length > 1 ? "s" : ""}.</footer>
      </article>
    </>
  );
}
