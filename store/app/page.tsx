import { Suspense } from "react"

import { CartProvider } from "@/components/cart-provider"
import { CartSheet } from "@/components/cart-sheet"
import { SiteHeader } from "@/components/site-header"
import { Storefront } from "@/components/storefront"
import { Skeleton } from "@/components/ui/skeleton"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { COLORS, MAKERS, parseInitial, PRODUCT, thumbnailFor } from "@/lib/product"

const FEATURES = [
  { title: "Zéro transpiration", body: "La maille absorbe l'humidité : ton pouce glisse pareil à la première et à la centième minute." },
  { title: "Tactile précis", body: "Les fibres conductrices transmettent chaque appui, sans latence ni zone morte." },
  { title: "Ajustement ferme", body: "Le bord élastique tient sans serrer, pour les petits comme les grands pouces." },
]

const FAQ = [
  {
    q: "Quelle taille choisir ?",
    a: `Une seule taille élastique : ${PRODUCT.lengthMm} mm de long pour ${PRODUCT.diameterMm} mm de diamètre au repos. Elle convient à la plupart des pouces et index d'adulte.`,
  },
  { q: "Ça marche avec mon téléphone ou ma tablette ?", a: "Oui, avec tous les écrans tactiles capacitifs : iPhone, Android, iPad, Switch en mode portable." },
  { q: "Comment les laver ?", a: "À la main, à l'eau tiède avec un peu de savon. Laisse sécher à plat, sans sèche-linge." },
  { q: "Quelle différence entre les fabricants ?", a: "La fibre et la finesse de la maille : plus il y a d'aiguilles, plus le manchon est fin et la glisse rapide. Le tableau comparatif détaille chaque modèle." },
  { q: "Combien de temps durent-ils ?", a: "Plusieurs mois en usage quotidien. Les packs de 3 et 5 paires permettent d'alterner et de les laver plus souvent." },
]

function productJsonLd() {
  const prices = MAKERS.map((m) => m.price / 100)
  return {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    name: PRODUCT.name,
    description: PRODUCT.tagline,
    brand: { "@type": "Brand", name: PRODUCT.brand },
    variesBy: ["https://schema.org/color", "https://schema.org/manufacturer"],
    hasVariant: COLORS.flatMap((c) =>
      MAKERS.map((m) => ({
        "@type": "Product",
        name: `${PRODUCT.name} ${m.brand} ${m.model} ${c.name}`,
        sku: `${m.code}-${c.id.slice(0, 3).toUpperCase()}-01`,
        color: c.name,
        manufacturer: { "@type": "Organization", name: m.brand },
        material: m.fiber,
        image: thumbnailFor(c.id),
        offers: {
          "@type": "Offer",
          price: (m.price / 100).toFixed(2),
          priceCurrency: "EUR",
          availability: "https://schema.org/InStock",
        },
      }))
    ),
    offers: {
      "@type": "AggregateOffer",
      lowPrice: Math.min(...prices).toFixed(2),
      highPrice: Math.max(...prices).toFixed(2),
      priceCurrency: "EUR",
    },
  }
}

function faqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  }
}

async function StorefrontFromUrl({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  return <Storefront initial={parseInitial(await searchParams)} />
}

function StorefrontFallback() {
  return (
    <div aria-busy className="mx-auto grid w-full max-w-6xl gap-8 px-4 pt-6 pb-16 sm:px-6 md:pt-10 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Skeleton className="aspect-square rounded-3xl sm:aspect-[5/4]" />
      <Skeleton className="h-96 rounded-3xl" />
    </div>
  )
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <CartProvider>
      <a
        href="#produit"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2"
      >
        Aller au produit
      </a>
      <SiteHeader />
      <main className="flex-1">
        <Suspense fallback={<StorefrontFallback />}>
          <StorefrontFromUrl searchParams={searchParams} />
        </Suspense>

        <section aria-labelledby="titre-pourquoi" className="border-y bg-muted/40">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
            <h2 id="titre-pourquoi" className="mb-8 font-heading text-3xl font-bold tracking-tight">
              Pourquoi les joueurs les gardent
            </h2>
            <ul className="grid gap-6 md:grid-cols-3">
              {FEATURES.map((f) => (
                <li key={f.title} className="flex flex-col gap-2 rounded-2xl border bg-background p-6">
                  <span aria-hidden className="h-1 w-10 rounded-full bg-[var(--accent-product)]" />
                  <h3 className="font-heading text-xl font-semibold">{f.title}</h3>
                  <p className="text-muted-foreground">{f.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="faq" aria-labelledby="titre-faq" className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6">
          <h2 id="titre-faq" className="mb-6 font-heading text-3xl font-bold tracking-tight">
            Questions fréquentes
          </h2>
          <Accordion>
            {FAQ.map((f) => (
              <AccordionItem key={f.q} value={f.q}>
                <AccordionTrigger>{f.q}</AccordionTrigger>
                <AccordionContent>{f.a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted-foreground sm:flex-row sm:justify-between sm:px-6">
          <p>© Kairo — maquette de boutique.</p>
          <p>Marques, prix et caractéristiques sont des exemples.</p>
        </div>
      </footer>

      <CartSheet />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([productJsonLd(), faqJsonLd()]).replace(/</g, "\\u003c") }}
      />
    </CartProvider>
  )
}
