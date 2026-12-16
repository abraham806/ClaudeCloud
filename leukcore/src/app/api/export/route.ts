import { userForApi } from "@/lib/auth/session";
import { getOrg } from "@/lib/data/org";
import { logAction } from "@/lib/journal";
import { buildReport, isReportType, REPORTS, toCsv, toXlsx } from "@/lib/reports";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(request: Request) {
  const user = await userForApi();
  if (!user) return new Response("Connexion requise.", { status: 401 });
  const url = new URL(request.url);
  const type = url.searchParams.get("type");
  const format = url.searchParams.get("format") === "csv" ? "csv" : "xlsx";
  const du = url.searchParams.get("du") ?? "";
  const au = url.searchParams.get("au") ?? "";
  if (!isReportType(type) || !DAY.test(du) || !DAY.test(au) || du > au) return new Response("Paramètres invalides.", { status: 400 });
  if (!(REPORTS[type].roles as string[]).includes(user.role)) return new Response("Accès refusé.", { status: 403 });

  const org = await getOrg(user.orgId);
  const report = await buildReport(type, user.orgId, du, au);
  const name = `leukcore-${type}-${du}-${au}.${format}`;
  await logAction(user, "sauvegarde", `Export ${REPORTS[type].label.toLowerCase()} (${format.toUpperCase()}), du ${du} au ${au}`);
  const headers = { "content-disposition": `attachment; filename="${name}"`, "cache-control": "no-store" };
  if (format === "csv") return new Response(toCsv(report, org.timezone), { headers: { ...headers, "content-type": "text/csv; charset=utf-8" } });
  const buf = await toXlsx(report, { org: org.name, du, au, tz: org.timezone });
  return new Response(new Uint8Array(buf), { headers: { ...headers, "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } });
}
