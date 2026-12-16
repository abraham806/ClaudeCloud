import Link from "next/link";
import { and, count, eq, inArray } from "drizzle-orm";
import { db, demandes } from "@/db";
import { logout } from "@/app/connexion/actions";
import { requireUser } from "@/lib/auth/session";
import { ROLE_LABEL } from "@/lib/roles";
import { Icon } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { NavLinks, type NavItem } from "./nav-links";

export async function SideNav() {
  const user = await requireUser(["responsable", "magasinier", "lecture"]);
  const [pending] = await db
    .select({ n: count() })
    .from(demandes)
    .where(and(eq(demandes.orgId, user.orgId), inArray(demandes.statut, ["demandee", "en_preparation", "prete"])));

  const all: (NavItem & { roles: string[] })[] = [
    { href: "/tableau-de-bord", label: "Tableau de bord", icon: "dashboard", roles: ["responsable", "lecture"] },
    { href: "/stock", label: "Stock", icon: "stock", badge: pending?.n || undefined, badgeLabel: "demandes en cours", roles: ["responsable", "magasinier"] },
    { href: "/dossiers", label: "Dossiers de fabrication", icon: "dossiers", roles: ["responsable"] },
    { href: "/commandes", label: "Commandes fournisseurs", icon: "truck", roles: ["responsable", "magasinier"] },
    { href: "/etiquettes", label: "Étiquettes QR", icon: "qr", roles: ["responsable", "magasinier"] },
    { href: "/rapports", label: "Rapports et sauvegardes", icon: "report", sep: true, roles: ["responsable", "lecture"] },
    { href: "/administration", label: "Administration", icon: "users", roles: ["responsable"] },
  ];
  const items = all.filter((i) => i.roles.includes(user.role)).map(({ roles: _r, ...i }) => i);
  const initials = user.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  const who = `${user.name}, ${ROLE_LABEL[user.role]}, ${user.orgName}`;

  return (
    <aside className="card no-print flex flex-[1_1_100%] items-center gap-1.5 overflow-x-auto px-3 py-2 md:sticky md:top-3.5 md:h-[calc(100vh-28px)] md:flex-[0_0_64px] md:flex-col md:overflow-visible md:px-0 md:py-4">
      <Link href="/" className="rail-link flex size-10 flex-none items-center justify-center rounded-[4px] no-underline md:mb-3.5" data-tip="LeukCore" aria-label="LeukCore, accueil">
        <LogoMark />
      </Link>
      <NavLinks items={items} />
      <span className="flex-1" />
      <span
        className="rail-link mono flex size-10 flex-none items-center justify-center rounded-[4px] bg-cmyk text-[13px] font-medium"
        data-tip={who}
        title={who}
        tabIndex={0}
        aria-label={who}
      >
        {initials}
      </span>
      <form action={logout} className="flex-none">
        <button type="submit" className="rail-link flex size-10 cursor-pointer items-center justify-center rounded-[4px] text-ink hover:bg-paper-3" data-tip="Se déconnecter" aria-label="Se déconnecter">
          <Icon name="logout" />
        </button>
      </form>
    </aside>
  );
}
