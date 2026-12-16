import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { OFFRE_INSCRIPTION, OFFRES } from "@/lib/offres";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Créer votre espace" };

const ETAPES = ["Vous créez l'espace de l'imprimerie", "Vous invitez le magasin et les postes de l'atelier", "Vous imprimez les étiquettes et c'est parti"];

export default function InscriptionPage() {
  const offre = OFFRES[OFFRE_INSCRIPTION];
  return (
    <div className="flex min-h-screen flex-wrap items-stretch gap-3.5 bg-paper-2 p-3.5">
      <section aria-labelledby="i-titre" className="flex min-w-0 flex-[1_1_420px] flex-col justify-between gap-10 rounded-[6px] bg-cmyk px-8 py-9 md:px-12 md:py-10">
        <Link href="/" className="self-start no-underline">
          <Logo />
        </Link>
        <div className="flex flex-col gap-4">
          <h1 id="i-titre" className="min-w-0 max-w-[12ch] text-[clamp(40px,4.4vw,64px)] font-medium leading-[0.98] tracking-[-0.045em] [overflow-wrap:break-word]">
            Votre imprimerie, en ligne en 2 minutes.
          </h1>
          <p className="max-w-[32ch] text-lg leading-snug">Vous créez l&apos;espace, puis vous invitez le magasin et l&apos;atelier.</p>
        </div>
        <ol className="flex flex-col border-t border-ink/20">
          {ETAPES.map((e, i) => (
            <li key={e} className="flex items-center gap-3.5 border-b border-ink/20 py-3 text-[15px]">
              <span className="mono w-[22px] text-[13px]">{String(i + 1).padStart(2, "0")}</span>
              {e}
            </li>
          ))}
        </ol>
      </section>
      <section aria-label="Créer votre espace" className="card flex min-w-0 flex-[1_1_420px] items-center justify-center px-6 py-10">
        <div className="w-full max-w-[420px]">
          <SignupForm offre={`Offre ${offre.nom}, jusqu'à ${offre.maxUsers} utilisateurs.`} />
          <p className="mt-6 border-t border-line-2 pt-4 text-[13.5px] text-muted-2">
            Déjà un espace ?{" "}
            <Link href="/connexion" className="font-medium text-ink underline">
              Se connecter
            </Link>
          </p>
        </div>
      </section>
    </div>
  );
}
