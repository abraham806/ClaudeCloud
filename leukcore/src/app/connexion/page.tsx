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
    <div className="grid min-h-screen bg-paper md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <section className="flex flex-col justify-between gap-10 bg-cmyk p-8 md:p-10">
        <Link href="/" className="self-start no-underline">
          <Logo />
        </Link>
        <div className="flex flex-col gap-4">
          <h1 className="max-w-[12ch] text-5xl font-extrabold leading-[1.02] tracking-[-0.035em] md:text-6xl">
            Bon retour à l&apos;atelier.
          </h1>
          <p className="max-w-[36ch] text-lg">Chaque personne arrive directement sur l&apos;écran de son poste.</p>
        </div>
        <CmykStrip />
      </section>
      <section className="flex items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-[420px]">
          <LoginPanel />
          <p className="mt-8 border-t border-line pt-5 text-sm text-muted-2">
            Pas encore d&apos;espace ?{" "}
            <Link href="/inscription" className="font-semibold text-ink underline">
              Créer celui de votre imprimerie
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
