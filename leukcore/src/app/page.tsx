import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { OFFRES, contactEmail, type Offre } from "@/lib/offres";

const FONCTIONS: { titre: string; texte: string; exemple: ReactNode }[] = [
  {
    titre: "Chaque feuille rattachée à son dossier",
    texte: "Les sorties sont liées à l'ordre de fabrication. Vous voyez le coût matière et la gâche de chaque travail.",
    exemple: (
      <>
        <span className="mono rounded-[3px] bg-cmyk-soft px-1.5 py-0.5 text-[11.5px]">OF-2418</span>
        <span className="flex-1">Couché 135 g</span>
        <span className="mono">2 912 f.</span>
      </>
    ),
  },
  {
    titre: "Commandez avant la rupture",
    texte: "LeukCore tient compte du délai de chaque fournisseur et vous dit jusqu'à quand commander.",
    exemple: (
      <>
        <span className="chip chip-warn flex-1 !text-[13px]">Plaques CTP</span>
        <span className="text-muted">avant le</span>
        <span className="mono">19 déc.</span>
      </>
    ),
  },
  {
    titre: "Scanné, pas saisi",
    texte: "Des étiquettes QR pour les rames, les bobines, les encres et les rayons.",
    exemple: (
      <>
        <Icon name="qr" size={22} />
        <span className="flex flex-1 flex-col">
          <span className="mono text-[11.5px] text-muted">PAP-135-70100</span>
          <span>Allée A, palette 03</span>
        </span>
      </>
    ),
  },
  {
    titre: "L'atelier continue sans réseau",
    texte: "La tablette garde les sorties et les envoie dès que la connexion revient.",
    exemple: (
      <>
        <Icon name="offline" size={18} />
        <span className="flex-1">
          <span className="mono">2</span> sorties gardées
        </span>
        <span className="text-muted">envoi au retour</span>
      </>
    ),
  },
];

const ROLES = [
  { code: "RP", tone: "bg-cmyk", titre: "Responsable de production", texte: "Suit la gâche, le coût par dossier et les commandes à passer." },
  { code: "MG", tone: "bg-cyan-soft", titre: "Magasinier", texte: "Prépare les demandes, réceptionne les livraisons et compte un rayon par jour." },
  { code: "4C", tone: "bg-magenta-soft", titre: "Conducteur de machine", texte: "Demande son papier et ses encres depuis la presse, en scannant." },
];

const H2 = "m-0 min-w-0 text-[clamp(30px,3.2vw,44px)] leading-[1.05] font-medium tracking-[-0.03em] [overflow-wrap:break-word]";

function prix(o: Offre) {
  if (o.prixMensuel === null) return <span className="text-[26px] leading-tight font-medium tracking-[-0.02em]">Prix sur demande</span>;
  return (
    <span>
      <span className="mono text-[28px]">{new Intl.NumberFormat("fr-FR").format(o.prixMensuel)}</span>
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
    <div className="flex min-h-screen flex-col gap-3.5 bg-paper-2 p-3.5 text-ink">
      <header className="flex flex-col gap-3.5">
        <nav aria-label="Navigation principale" className="card flex items-center gap-2 py-2.5 pr-2.5 pl-4">
          <Link href="/" className="mr-auto flex items-center gap-2.5 rounded-[4px] no-underline">
            <LogoMark />
            <span className="text-[17px] font-medium tracking-[-0.01em]">LeukCore</span>
          </Link>
          <span className="hidden items-center gap-0.5 md:flex">
            <a href="#fonctions" className="btn !min-h-10 !font-normal">
              Fonctionnalités
            </a>
            <a href="#roles" className="btn !min-h-10 !font-normal">
              Rôles
            </a>
            <a href="#tarifs" className="btn !min-h-10 !font-normal">
              Tarifs
            </a>
            <span aria-hidden="true" className="mx-1.5 h-6 w-px bg-line" />
          </span>
          <Link href="/connexion" className="btn !min-h-10 !font-normal">
            Se connecter
          </Link>
          <Link href="/inscription" className="btn btn-ink !min-h-10 hidden sm:inline-flex">
            Créer mon espace
          </Link>
        </nav>

        <div className="flex flex-wrap items-stretch gap-3.5">
          <section aria-labelledby="hero-titre" className="card flex min-w-0 flex-[1_1_520px] flex-col gap-[26px] px-7 pt-12 pb-9 sm:px-12 sm:pt-14">
            <h1
              id="hero-titre"
              className="m-0 max-w-[11ch] min-w-0 text-[clamp(44px,5.2vw,76px)] leading-[0.98] font-medium tracking-[-0.045em] [overflow-wrap:break-word]"
            >
              Le stock de votre imprimerie, maîtrisé.
            </h1>
            <p className="m-0 max-w-[32ch] text-[19px] leading-[1.45] text-muted-2">
              Papier, encres et plaques suivis de la réception jusqu&apos;à la presse.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link href="/inscription" className="btn btn-pill btn-primary !min-h-[52px] gap-3.5 pl-[22px] text-base">
                Créer mon espace
                <span className="pill-arrow !h-10 !w-10">
                  <Icon name="arrow" size={17} stroke={1.9} />
                </span>
              </Link>
              <a href="#tarifs" className="btn !min-h-[52px] rounded-full px-[18px] text-base !font-normal">
                Voir les tarifs
              </a>
            </div>
            <span className="flex-1" />
            <div className="flex items-center gap-3 border-t border-line-2 pt-[18px]">
              <span aria-hidden="true" className="flex">
                {ROLES.map((r, i) => (
                  <span key={r.code} className={`av !h-[30px] !w-[30px] !text-[10.5px] ${r.tone} ${i ? "-ml-1 shadow-[0_0_0_2px_var(--color-paper)]" : ""}`}>
                    {r.code}
                  </span>
                ))}
              </span>
              <span className="text-sm text-muted-2">Un écran pour le responsable, le magasinier et le conducteur.</span>
            </div>
          </section>

          <figure className="m-0 flex min-w-0 flex-[1_1_520px] flex-col items-center justify-center gap-4 rounded-[6px] bg-cmyk px-3 py-10 sm:px-12 sm:py-14">
            <div className="relative w-full max-w-[520px] p-3.5 sm:p-[22px]">
              <Repere className="top-0 left-0 border-t-[1.5px] border-l-[1.5px]" />
              <Repere className="top-0 right-0 border-t-[1.5px] border-r-[1.5px]" />
              <Repere className="bottom-0 left-0 border-b-[1.5px] border-l-[1.5px]" />
              <Repere className="right-0 bottom-0 border-r-[1.5px] border-b-[1.5px]" />
              <div className="flex flex-col gap-4 rounded-[6px] bg-paper px-4 py-[22px] sm:px-6 shadow-[0_1px_2px_rgba(22,23,26,.08),0_18px_40px_rgba(22,23,26,.14)]">
                <div className="flex items-center gap-3">
                  <span aria-hidden="true" className="av !h-10 !w-10 !text-xs bg-cmyk-soft">
                    4C
                  </span>
                  <span className="flex flex-1 flex-col gap-0.5">
                    <span className="mono text-[12.5px] text-muted">OF-2418</span>
                    <span className="text-lg font-medium">Brochures A4, 5&nbsp;000&nbsp;ex.</span>
                  </span>
                  <span aria-hidden="true" className="flex gap-[3px]">
                    <span className="size-2.5 rounded-[2px] bg-cyan" />
                    <span className="size-2.5 rounded-[2px] bg-magenta" />
                    <span className="size-2.5 rounded-[2px] bg-cmyk shadow-[inset_0_0_0_1px_var(--color-cmyk-ring)]" />
                    <span className="size-2.5 rounded-[2px] bg-ink" />
                  </span>
                </div>
                <table className="table-lk max-sm:[&_td]:!px-1.5 max-sm:[&_td]:!text-[13px] max-sm:[&_th]:!px-1.5 max-sm:[&_th]:!text-[13px]">
                  <caption className="sr-only-lk">Matière prévue et consommée sur le dossier OF-2418</caption>
                  <thead>
                    <tr>
                      <th scope="col" className="w-[56%] !pl-0">
                        Matière
                      </th>
                      <th scope="col" className="w-[22%] !text-right">
                        Prévu
                      </th>
                      <th scope="col" className="w-[22%] !pr-0 !text-right">
                        Consommé
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ["Couché brillant 135 g, 70×100", "2 750 f.", "2 912 f."],
                      ["Plaques CTP", "8", "8"],
                      ["Encres quadri", "6,4 kg", "6,1 kg"],
                    ].map(([m, p, c]) => (
                      <tr key={m}>
                        <th scope="row" className="!pl-0 !font-normal !whitespace-normal">
                          {m}
                        </th>
                        <td className="num">{p}</td>
                        <td className="num !pr-0">{c}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div className="flex flex-col gap-2 border-t border-line-2 pt-3.5">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-sm">Gâche papier sur ce dossier</span>
                    <span className="mono text-[28px]">5,9 %</span>
                  </span>
                  <span aria-hidden="true" className="bar !h-2">
                    <span className="bar-fill w-[59%] bg-magenta" />
                    <span className="bar-tick left-1/2 !h-4" />
                  </span>
                  <span className="text-[13px] text-muted">
                    Objectif de l&apos;atelier : <span className="mono">5 %</span>. <span className="mono">162</span> feuilles de plus que prévu.
                  </span>
                </div>
              </div>
            </div>
            <figcaption className="text-[13px]">Exemple de dossier suivi dans LeukCore</figcaption>
          </figure>
        </div>
      </header>

      <main className="flex flex-col gap-3.5">
        <section id="fonctions" aria-labelledby="f-titre" className="card flex scroll-mt-4 flex-col gap-8 px-7 py-10 sm:p-12">
          <h2 id="f-titre" className={H2}>
            Pensé pour l&apos;imprimerie.
          </h2>
          <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(250px,1fr))]">
            {FONCTIONS.map((f) => (
              <div key={f.titre} className="flex flex-col gap-2.5 rounded-[6px] border border-line bg-white p-5">
                <h3 className="m-0 text-[17px] font-medium">{f.titre}</h3>
                <p className="m-0 text-[14.5px] leading-normal text-muted-2">{f.texte}</p>
                <span className="flex-1" />
                <span aria-hidden="true" className="flex min-h-[42px] items-center gap-2.5 rounded-[4px] bg-paper-3 px-3 py-2 text-[13px]">
                  {f.exemple}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section id="roles" aria-labelledby="r-titre" className="flex scroll-mt-4 flex-wrap items-stretch gap-3.5">
          <div className="flex min-w-0 flex-[1_1_300px] flex-col justify-between gap-6 rounded-[6px] bg-ink px-7 py-10 text-paper sm:p-12">
            <h2 id="r-titre" className={H2}>
              Un écran pour chaque poste.
            </h2>
            <p className="m-0 max-w-[30ch] text-[15px] leading-normal text-on-dark">Chaque personne arrive directement sur l&apos;écran de son poste.</p>
          </div>
          {ROLES.map((r) => (
            <div key={r.titre} className="card flex min-w-0 flex-[1_1_260px] flex-col gap-3 p-7">
              <span aria-hidden="true" className={`av !h-11 !w-11 !text-[13px] ${r.tone}`}>
                {r.code}
              </span>
              <h3 className="m-0 mt-2 text-[19px] font-medium">{r.titre}</h3>
              <p className="m-0 text-[14.5px] leading-normal text-muted-2">{r.texte}</p>
            </div>
          ))}
        </section>

        <section id="tarifs" aria-labelledby="t-titre" className="card flex scroll-mt-4 flex-col gap-8 px-7 py-10 sm:p-12">
          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
            <h2 id="t-titre" className={H2}>
              Des tarifs à la taille de votre atelier.
            </h2>
            <p className="m-0 text-[15px] text-muted-2">Sans engagement, installation et formation comprises.</p>
          </div>
          <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fit,minmax(260px,1fr))]">
            {offres.map((o) => {
              const fort = o.conseillee;
              const contact = o.id === "groupe" && email;
              return (
                <div key={o.id} className={`flex flex-col gap-[18px] rounded-[6px] border p-7 ${fort ? "border-cmyk bg-cmyk" : "border-line bg-white"}`}>
                  <div className="flex min-h-[26px] items-center justify-between gap-2.5">
                    <h3 className="m-0 text-[19px] font-medium">{o.nom}</h3>
                    {fort ? <span className="tag">Conseillée</span> : null}
                  </div>
                  {prix(o)}
                  <ul className="m-0 flex list-none flex-col p-0 text-[14.5px]">
                    {o.points.map((p) => (
                      <li key={p} className={`flex items-center gap-2.5 border-t py-[9px] ${fort ? "border-ink/15" : "border-line-2"}`}>
                        <Icon name="check" size={16} stroke={2} />
                        {p}
                      </li>
                    ))}
                  </ul>
                  <span className="flex-1" />
                  {contact ? (
                    <a href={`mailto:${email}`} className="btn btn-outline !min-h-[46px]">
                      Nous écrire
                    </a>
                  ) : (
                    <Link href="/inscription" className={`btn !min-h-[46px] ${fort ? "btn-ink" : "btn-outline"}`}>
                      {o.id === "groupe" ? "Créer mon espace" : `Choisir ${o.nom}`}
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        <section
          id="demarrer"
          aria-labelledby="d-titre"
          className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6 rounded-[6px] bg-ink px-7 py-12 text-paper sm:px-12 sm:py-14"
        >
          <h2 id="d-titre" className={`${H2} max-w-[16ch]`}>
            Essayez LeukCore dans votre imprimerie.
          </h2>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/inscription" className="btn btn-pill btn-primary !min-h-[52px] gap-3.5 pl-[22px] text-base">
              Créer mon espace
              <span className="pill-arrow !h-10 !w-10">
                <Icon name="arrow" size={17} stroke={1.9} />
              </span>
            </Link>
            <Link href="/connexion" className="btn !min-h-[52px] rounded-full border border-ink-3 px-5 text-base !font-normal text-paper hover:!bg-ink-2">
              Se connecter
            </Link>
          </div>
        </section>
      </main>

      <footer className="flex flex-wrap items-center gap-x-6 gap-y-3 px-[18px] pt-3.5 pb-1.5 text-[13.5px] text-muted-2">
        <span className="flex items-center gap-2 font-medium text-ink">
          <LogoMark size={22} />
          LeukCore
        </span>
        <nav aria-label="Pied de page" className="mr-auto flex flex-wrap gap-x-[18px] gap-y-1">
          <a href="#fonctions" className="text-muted-2">
            Fonctionnalités
          </a>
          <a href="#tarifs" className="text-muted-2">
            Tarifs
          </a>
          <Link href="/connexion" className="text-muted-2">
            Connexion
          </Link>
          {email ? (
            <a href={`mailto:${email}`} className="text-muted-2">
              Contact
            </a>
          ) : null}
        </nav>
        <span className="mono text-[12.5px]">© 2026 LeukCore</span>
      </footer>
    </div>
  );
}
