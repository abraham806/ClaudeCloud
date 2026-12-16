import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { requireUser } from "@/lib/auth/session";
import { logout } from "../connexion/actions";

export const metadata: Metadata = { title: "Atelier", manifest: "/manifest.webmanifest" };
export const viewport: Viewport = { themeColor: "#e7e8ec" };

export default function AtelierLayout({ children }: LayoutProps<"/atelier">) {
  return (
    <div className="flex min-h-screen flex-col gap-3.5 bg-paper-2 p-3.5 text-ink">
      <header className="card mx-auto flex w-full max-w-[1240px] flex-wrap items-center justify-between gap-x-5 gap-y-3 py-3 pl-[18px] pr-3.5">
        <Suspense
          fallback={
            <span className="flex items-center gap-3">
              <LogoMark />
            </span>
          }
        >
          <Poste />
        </Suspense>
      </header>
      <main className="mx-auto w-full max-w-[1240px] flex-1">{children}</main>
    </div>
  );
}

async function Poste() {
  const user = await requireUser(["conducteur"]);
  return (
    <>
      <span className="flex items-center gap-3">
        <LogoMark />
        <span className="flex flex-col gap-px">
          <span className="text-[12.5px] text-muted">Poste, {user.name}</span>
          <span className="text-lg font-medium leading-tight">{user.posteName ?? "Poste non attribué"}</span>
        </span>
      </span>
      <form action={logout}>
        <button type="submit" className="btn !min-h-12 text-[15px]">
          <Icon name="logout" size={18} />
          Fermer mon poste
        </button>
      </form>
    </>
  );
}
