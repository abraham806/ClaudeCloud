import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { LogoMark } from "@/components/logo";
import { requireUser } from "@/lib/auth/session";
import { logout } from "../connexion/actions";

export const metadata: Metadata = { title: "Atelier", manifest: "/manifest.webmanifest" };
export const viewport: Viewport = { themeColor: "#121212" };

export default function AtelierLayout({ children }: LayoutProps<"/atelier">) {
  return (
    <div className="flex min-h-screen flex-col bg-paper-2 text-ink">
      <header className="on-dark bg-ink text-paper">
        <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-4 px-5 py-3.5">
          <span className="flex items-center gap-2.5">
            <LogoMark />
            <span className="text-[21px] font-extrabold tracking-[-0.025em]">LeukCore</span>
          </span>
          <Suspense fallback={null}>
            <Poste />
          </Suspense>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1180px] flex-1 px-5 py-6">{children}</main>
    </div>
  );
}

async function Poste() {
  const user = await requireUser(["conducteur"]);
  return (
    <div className="flex items-center gap-4">
      <span className="hidden flex-col text-right text-sm sm:flex">
        <span>
          Poste <strong>{user.posteName ?? "non attribué"}</strong>
        </span>
        <span className="text-on-dark">{user.name}</span>
      </span>
      <form action={logout}>
        <button type="submit" className="btn border border-ink-3 bg-ink-2 text-paper">
          Fermer mon poste
        </button>
      </form>
    </div>
  );
}
