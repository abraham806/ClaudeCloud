import type { Metadata } from "next";
import Link from "next/link";
import { CmykStrip, Logo } from "@/components/logo";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Créer votre espace" };

export default function InscriptionPage() {
  return (
    <div className="grid min-h-screen bg-paper md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="flex flex-col justify-between gap-10 bg-cmyk p-8 md:p-10">
        <Link href="/" className="self-start no-underline">
          <Logo />
        </Link>
        <div className="flex flex-col gap-4">
          <h1 className="max-w-[13ch] text-5xl font-extrabold leading-[1.02] tracking-[-0.035em] md:text-6xl">
            Votre imprimerie, en ligne en 2 minutes.
          </h1>
          <p className="max-w-[38ch] text-lg">Vous créez l&apos;espace, puis vous invitez le magasin et l&apos;atelier.</p>
        </div>
        <CmykStrip />
      </section>
      <section className="flex items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-[440px]">
          <SignupForm />
          <p className="mt-8 border-t border-line pt-5 text-sm text-muted-2">
            Déjà un espace ?{" "}
            <Link href="/connexion" className="font-semibold text-ink underline">
              Se connecter
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
