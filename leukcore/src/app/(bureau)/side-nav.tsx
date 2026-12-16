import { and, count, eq, inArray } from "drizzle-orm";
import { db, demandes } from "@/db";
import { logout } from "@/app/connexion/actions";
import { requireUser } from "@/lib/auth/session";
import { ROLE_LABEL } from "@/lib/roles";
import { NavLinks, type NavItem } from "./nav-links";

export async function SideNav() {
  const user = await requireUser(["responsable", "magasinier", "lecture"]);
  const [pending] = await db
    .select({ n: count() })
    .from(demandes)
    .where(and(eq(demandes.orgId, user.orgId), inArray(demandes.statut, ["demandee", "en_preparation", "prete"])));

  const all: (NavItem & { roles: string[] })[] = [
    { href: "/tableau-de-bord", label: "Tableau de bord", roles: ["responsable", "lecture"] },
    { href: "/stock", label: "Stock", badge: pending?.n || undefined, roles: ["responsable", "magasinier"] },
    { href: "/dossiers", label: "Dossiers de fabrication", roles: ["responsable"] },
    { href: "/commandes", label: "Commandes fournisseurs", roles: ["responsable", "magasinier"] },
    { href: "/etiquettes", label: "Étiquettes", roles: ["responsable", "magasinier"] },
    { href: "/rapports", label: "Rapports et sauvegarde", roles: ["responsable", "lecture"] },
    { href: "/administration", label: "Administration", roles: ["responsable"] },
  ];
  const items = all.filter((i) => i.roles.includes(user.role)).map(({ roles: _r, ...i }) => i);
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <>
      <NavLinks items={items} />
      <div className="mt-auto flex flex-col gap-3 border-t border-ink-2 px-2 pt-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-ink-2 text-sm font-bold">{initials}</span>
          <span className="flex min-w-0 flex-col text-sm">
            <span className="truncate font-semibold">{user.name}</span>
            <span className="truncate text-on-dark">
              {ROLE_LABEL[user.role]}, {user.orgName}
            </span>
          </span>
        </div>
        <form action={logout}>
          <button type="submit" className="btn btn-sm w-full border border-ink-3 bg-transparent text-paper">
            Se déconnecter
          </button>
        </form>
      </div>
    </>
  );
}
