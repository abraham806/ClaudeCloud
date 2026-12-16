import Link from "next/link";
import { CmykStrip, LogoMark } from "@/components/logo";
import { OFFRES, contactEmail, type Offre } from "@/lib/offres";

const FONCTIONS = [
  {
    titre: "Chaque feuille rattachée à son dossier",
    texte: "Les sorties sont liées à l'ordre de fabrication. Vous voyez le coût matière et la gâche de chaque travail.",
  },
  {
    titre: "Commandez avant la rupture",
    texte: "LeukCore tient compte du délai de chaque fournisseur et vous dit jusqu'à quand commander.",
  },
  {
    titre: "Scanné, pas saisi",
    texte: "Des étiquettes QR pour les rames, les bobines, les encres et les rayons.",
  },
  {
    titre: "L'atelier continue sans réseau",
    texte: "La tablette garde les sorties et les envoie dès que la connexion revient.",
  },
];

const ROLES = [
  { titre: "Responsable de production", texte: "Suit la gâche, le coût par dossier et les commandes à passer." },
  { titre: "Magasinier", texte: "Prépare les demandes, réceptionne les livraisons et compte un rayon par jour." },
  { titre: "Conducteur de machine", texte: "Demande son papier et ses encres depuis la presse, en scannant." },
];

function prix(o: Offre) {
  if (o.prixMensuel === null) return <span className="text-[28px] font-bold leading-none">Prix sur demande</span>;
  return (
    <span>
      <span className="mono text-[30px]">{new Intl.NumberFormat("fr-FR").format(o.prixMensuel)}</span>
      <span className="text-base"> FCFA par mois</span>
    </span>
  );
}

function Repere({ className }: { className: string }) {
  return <span aria-hidden="true" className={`absolute h-[22px] w-[22px] border-ink ${className}`} />;
}

export default function Accueil() {
  const email = contactEmail();
  const offres = [OFFRES.atelier, OFFRES.imprimerie, OFFRES.groupe];

  return (
    <div className="bg-paper text-ink">
      <header className="bg-cmyk">
        <nav
          aria-label="Navigation principale"
          className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-5 px-5 py-5 sm:px-8"
        >
          <Link href="/" className="flex items-center gap-2.5 rounded-lg">
            <span className="[&_rect]:fill-ink [&_path]:stroke-cmyk">
              <LogoMark size={30} />
            </span>
            <span className="text-[23px] font-extrabold tracking-[-0.025em]">LeukCore</span>
          </Link>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-base font-medium">
            <a href="#fonctions" className="hidden rounded hover:underline md:inline">
              Fonctionnalités
            </a>
            <a href="#roles" className="hidden rounded hover:underline md:inline">
              Rôles
            </a>
            <a href="#tarifs" className="hidden rounded hover:underline md:inline">
              Tarifs
            </a>
            <Link href="/connexion" className="rounded hover:underline">
              Se connecter
            </Link>
            <Link href="/inscription" className="btn btn-ink hidden sm:inline-flex">
              Créer mon espace
            </Link>
          </div>
        </nav>

        <section className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-16 px-5 pt-8 pb-24 sm:px-8 lg:pt-12 lg:pb-28">
          <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-7">
            <h1 className="m-0 text-[clamp(46px,5.6vw,84px)] leading-[0.96] font-extrabold tracking-[-0.035em] [overflow-wrap:break-word]">
              Le stock de votre imprimerie, maîtrisé.
            </h1>
            <p className="m-0 max-w-[34ch] text-xl leading-[1.45] text-ink-2">
              Papier, encres et plaques suivis de la réception jusqu&apos;à la presse.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/inscription" className="btn btn-ink min-h-14 rounded-[14px] px-6 text-[17px]">
                Créer mon espace
              </Link>
              <a href="#tarifs" className="btn min-h-14 rounded-[14px] border-2 border-ink px-6 text-[17px]">
                Voir les tarifs
              </a>
            </div>
          </div>

          <figure className="relative m-0 min-w-0 flex-[1_1_500px] p-[18px]">
            <Repere className="top-0 left-0 border-t-[1.5px] border-l-[1.5px]" />
            <Repere className="top-0 right-0 border-t-[1.5px] border-r-[1.5px]" />
            <Repere className="bottom-0 left-0 border-b-[1.5px] border-l-[1.5px]" />
            <Repere className="right-0 bottom-0 border-r-[1.5px] border-b-[1.5px]" />
            <div className="on-dark rounded-[20px] bg-ink px-7 pt-6 pb-7 text-paper shadow-[0_30px_60px_-30px_rgba(18,18,18,.55)]">
              <CmykStrip className="mb-5 [&>span]:h-2.5 [&>span]:w-[18px] [&>span]:rounded-none" />
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="mono text-sm text-cmyk">OF-2418</span>
                  <span className="text-[19px] font-bold">Brochures A4, 5 000 ex.</span>
                </div>
                <span className="rounded-lg border border-[#6b6b65] px-2.5 py-1 text-[13px] font-semibold">
                  Presse offset 4 couleurs
                </span>
              </div>
              <table className="mt-3.5 w-full border-collapse text-[15px]">
                <thead>
                  <tr className="text-[13px] text-[#a9a9a2]">
                    <th scope="col" className="w-[52%] border-b border-ink-2 py-2.5 text-left font-medium">
                      Matière
                    </th>
                    <th scope="col" className="w-[24%] border-b border-ink-2 py-2.5 text-right font-medium">
                      Prévu
                    </th>
                    <th scope="col" className="w-[24%] border-b border-ink-2 py-2.5 text-right font-medium">
                      Consommé
                    </th>
                  </tr>
                </thead>
                <tbody className="[&_td]:border-b [&_td]:border-ink-2 [&_td]:py-2.5 [&_tr:last-child_td]:border-0">
                  <tr>
                    <td>Couché brillant 135 g, 70×100</td>
                    <td className="mono pl-3 text-right whitespace-nowrap text-on-dark">2 750 f.</td>
                    <td className="mono pl-3 text-right whitespace-nowrap">2 912 f.</td>
                  </tr>
                  <tr>
                    <td>Plaques CTP</td>
                    <td className="mono pl-3 text-right whitespace-nowrap text-on-dark">8</td>
                    <td className="mono pl-3 text-right whitespace-nowrap">8</td>
                  </tr>
                  <tr>
                    <td>Encres quadri</td>
                    <td className="mono pl-3 text-right whitespace-nowrap text-on-dark">6,4 kg</td>
                    <td className="mono pl-3 text-right whitespace-nowrap">6,1 kg</td>
                  </tr>
                </tbody>
              </table>
              <div className="mt-4 flex flex-col gap-2.5 border-t-2 border-cmyk pt-[18px]">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <span className="text-base font-semibold">Gâche papier sur ce dossier</span>
                  <span className="mono text-2xl text-cmyk">5,9 %</span>
                </div>
                <div className="relative h-2.5 rounded-[5px] bg-ink-2">
                  <div className="h-2.5 w-[59%] rounded-[5px] bg-cmyk" />
                  <div className="absolute top-[-5px] left-1/2 h-5 w-0.5 bg-paper" />
                </div>
                <span className="text-sm text-on-dark">Objectif de l&apos;atelier : 5 %. 162 feuilles de plus que prévu.</span>
              </div>
            </div>
            <figcaption className="sr-only-lk">Exemple de dossier suivi dans LeukCore</figcaption>
          </figure>
        </section>
      </header>

      <main>
        <section id="fonctions" className="mx-auto max-w-[1240px] scroll-mt-4 px-5 pt-28 pb-20 sm:px-8">
          <h2 className="m-0 mb-14 text-[clamp(36px,4.2vw,60px)] leading-none font-extrabold tracking-[-0.03em]">
            Pensé pour l&apos;imprimerie.
          </h2>
          <div className="flex flex-wrap gap-x-14">
            {FONCTIONS.map((f) => (
              <div key={f.titre} className="flex min-w-0 flex-[1_1_420px] flex-col gap-3 border-t-2 border-ink pt-7 pb-11">
                <h3 className="m-0 text-[26px] font-bold tracking-[-0.015em]">{f.titre}</h3>
                <p className="m-0 max-w-[44ch] text-[17px] leading-normal text-muted-2">{f.texte}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="roles" className="on-dark scroll-mt-4 bg-ink text-paper">
          <div className="mx-auto max-w-[1240px] px-5 py-28 sm:px-8">
            <h2 className="m-0 mb-14 text-[clamp(36px,4.2vw,60px)] leading-none font-extrabold tracking-[-0.03em]">
              Un écran pour chaque poste.
            </h2>
            <div className="flex flex-wrap gap-10">
              {ROLES.map((r) => (
                <div key={r.titre} className="flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 border-t-2 border-cmyk pt-7">
                  <h3 className="m-0 text-2xl font-bold">{r.titre}</h3>
                  <p className="m-0 max-w-[32ch] text-[17px] leading-normal text-on-dark">{r.texte}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="tarifs" className="mx-auto max-w-[1240px] scroll-mt-4 px-5 pt-28 pb-28 sm:px-8">
          <h2 className="m-0 mb-4 text-[clamp(36px,4.2vw,60px)] leading-none font-extrabold tracking-[-0.03em]">
            Des tarifs à la taille de votre atelier.
          </h2>
          <p className="m-0 mb-12 text-lg text-muted-2">Sans engagement, installation et formation comprises.</p>
          <div className="flex flex-wrap items-stretch gap-5">
            {offres.map((o) => {
              const fort = o.conseillee;
              const contact = o.id === "groupe" && email;
              return (
                <div
                  key={o.id}
                  className={`flex min-w-0 flex-[1_1_300px] flex-col gap-[18px] rounded-[22px] p-[30px] ${
                    fort ? "bg-cmyk" : "border border-line bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="m-0 text-2xl font-bold">{o.nom}</h3>
                    {fort && <span className="chip chip-ink">Conseillé</span>}
                  </div>
                  {prix(o)}
                  <ul className={`m-0 list-disc pl-[18px] text-base leading-[1.7] ${fort ? "" : "text-muted-2"}`}>
                    {o.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  {contact ? (
                    <a href={`mailto:${email}`} className="btn btn-outline mt-auto min-h-12 border-2">
                      Nous écrire
                    </a>
                  ) : (
                    <Link
                      href="/inscription"
                      className={`btn mt-auto min-h-12 ${fort ? "btn-ink" : "btn-outline border-2"}`}
                    >
                      {o.id === "groupe" ? "Créer mon espace" : `Choisir ${o.nom}`}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section id="demarrer" className="bg-cmyk">
          <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-8 px-5 py-24 sm:px-8">
            <h2 className="m-0 min-w-0 flex-[1_1_520px] text-[clamp(36px,4.4vw,64px)] leading-none font-extrabold tracking-[-0.035em]">
              Essayez LeukCore dans votre imprimerie.
            </h2>
            <div className="flex flex-wrap gap-3">
              <Link href="/inscription" className="btn btn-ink min-h-14 rounded-[14px] px-6 text-[17px]">
                Créer mon espace
              </Link>
              <Link href="/connexion" className="btn min-h-14 rounded-[14px] border-2 border-ink px-6 text-[17px]">
                Se connecter
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-6 px-5 pt-12 pb-14 sm:px-8">
        <span className="text-xl font-extrabold tracking-[-0.02em]">LeukCore</span>
        <nav aria-label="Pied de page" className="flex flex-wrap gap-6 text-[15px]">
          <a href="#fonctions" className="rounded hover:underline">
            Fonctionnalités
          </a>
          <a href="#tarifs" className="rounded hover:underline">
            Tarifs
          </a>
          <Link href="/connexion" className="rounded hover:underline">
            Connexion
          </Link>
          {email && (
            <a href={`mailto:${email}`} className="rounded hover:underline">
              Contact
            </a>
          )}
        </nav>
        <span className="text-[15px] text-muted">© 2026 LeukCore</span>
      </footer>
    </div>
  );
}
