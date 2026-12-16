import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CmykStrip, Logo } from "@/components/logo";
import { getSession } from "@/lib/auth/session";
import { homeFor } from "@/lib/roles";
import { LoginPanel } from "./login-panel";

export const metadata: Metadata = { title: "Connexion" };

async function RedirectIfSignedIn() {
  const user = await getSession();
  if (user) redirect(homeFor(user.role));
  return null;
}

export default function ConnexionPage() {
  return (
    <div className="flex min-h-screen flex-wrap items-stretch gap-3.5 bg-paper-2 p-3.5">
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <section className="flex min-w-0 flex-[1_1_420px] flex-col justify-between gap-10 rounded-[6px] bg-cmyk px-8 py-9 md:px-12 md:py-10">
        <Link href="/" className="self-start no-underline">
          <Logo />
        </Link>
        <div className="flex flex-col gap-4">
          <h1 className="min-w-0 max-w-[10ch] text-[clamp(40px,4.4vw,64px)] font-medium leading-[0.98] tracking-[-0.045em] [overflow-wrap:break-word]">
            Bon retour à l&apos;atelier.
          </h1>
          <p className="max-w-[30ch] text-lg leading-snug">Chaque personne arrive directement sur l&apos;écran de son poste.</p>
        </div>
        <CmykStrip light />
      </section>
      <section aria-label="Se connecter" className="card flex min-w-0 flex-[1_1_420px] items-center justify-center px-6 py-10">
        <div className="w-full max-w-[400px]">
          <LoginPanel />
          <p className="mt-7 border-t border-line-2 pt-5 text-[13.5px] text-muted-2">
            Pas encore d&apos;espace ?{" "}
            <Link href="/inscription" className="font-medium text-ink underline">
              Créer celui de votre imprimerie
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
