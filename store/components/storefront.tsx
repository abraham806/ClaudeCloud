"use client"

import * as React from "react"
import { ShoppingBagIcon, TruckIcon, RotateCcwIcon, ShieldCheckIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useCart } from "@/components/cart-provider"
import { ProductViewer } from "@/components/product-viewer"
import { ScrollStory } from "@/components/scroll-story"
import {
  COLORS,
  MAKERS,
  PACKS,
  PRODUCT,
  formatPrice,
  getColor,
  getMaker,
  hasGeneratedViews,
  packTotal,
  sku,
  viewsFor,
  type ColorId,
  type MakerId,
  type StorefrontInitial,
} from "@/lib/product"

function useAccent(rim: string) {
  React.useEffect(() => {
    document.documentElement.style.setProperty("--accent-product", rim)
  }, [rim])
}

export function Storefront({ initial }: { initial: StorefrontInitial }) {
  const [colorId, setColorId] = React.useState<ColorId>(initial.color)
  const [makerId, setMakerId] = React.useState<MakerId>(initial.maker)
  const [packIndex, setPackIndex] = React.useState(initial.pack)
  const [viewIndex, setViewIndex] = React.useState(0)
  const { add } = useCart()

  React.useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    q.set("coloris", colorId)
    q.set("fabricant", makerId)
    q.set("pack", String(PACKS[packIndex].pairs))
    window.history.replaceState(null, "", `?${q.toString()}${window.location.hash}`)
  }, [colorId, makerId, packIndex])

  const color = getColor(colorId)
  const maker = getMaker(makerId)
  const pack = PACKS[packIndex]
  const views = React.useMemo(() => viewsFor(colorId), [colorId])
  const total = packTotal(maker, pack)
  useAccent(color.rim)

  const pickColor = (id: ColorId) => {
    const apply = () => {
      setColorId(id)
      setViewIndex(0)
    }
    const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    if (doc.startViewTransition && !reduced) doc.startViewTransition(apply)
    else apply()
  }

  return (
    <>
      <section id="produit" aria-labelledby="titre-produit" className="mx-auto w-full max-w-6xl px-4 pt-6 pb-16 sm:px-6 md:pt-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:gap-10">
          <div className="[view-transition-name:product-viewer]">
            <ProductViewer views={views} color={color} index={viewIndex} onIndexChange={setViewIndex} />
          </div>

          <div className="flex flex-col gap-6 lg:sticky lg:top-20 lg:self-start">
            <div className="flex flex-col gap-2">
              <Badge variant="secondary">Nouveau · {COLORS.length} coloris</Badge>
              <h1 id="titre-produit" className="font-heading text-4xl font-bold tracking-tight text-balance sm:text-5xl">
                {PRODUCT.name}
              </h1>
              <p className="text-muted-foreground">{PRODUCT.tagline}</p>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-heading text-3xl font-bold tabular-nums">{formatPrice(total)}</span>
                <span className="text-sm text-muted-foreground">
                  {pack.pairs === 1
                    ? "1 paire"
                    : `${pack.pairs} paires · ${formatPrice(Math.round(total / pack.pairs))} la paire`}
                </span>
              </div>
              <p className="font-mono text-xs text-muted-foreground">Réf. {sku(maker, color, pack)}</p>
            </div>

            <Separator />

            <fieldset className="flex flex-col gap-3">
              <legend className="mb-3 flex w-full justify-between text-sm">
                <span className="font-medium">Coloris</span>
                <span className="text-muted-foreground">{color.name}</span>
              </legend>
              <ToggleGroup
                aria-label="Coloris"
                value={[colorId]}
                onValueChange={(v: string[]) => v[0] && pickColor(v[0] as ColorId)}
                spacing={2}
                className="flex-wrap"
              >
                {COLORS.map((c) => (
                  <ToggleGroupItem
                    key={c.id}
                    value={c.id}
                    aria-label={c.name}
                    className="size-11 rounded-full p-1 data-pressed:ring-2 data-pressed:ring-foreground data-pressed:ring-offset-2"
                  >
                    <span
                      aria-hidden
                      className="size-full rounded-full shadow-[inset_0_0_0_1px_rgba(0,0,0,.15)]"
                      style={{ background: `linear-gradient(135deg, ${c.body} 0 55%, ${c.rim} 55%)` }}
                    />
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
              {!hasGeneratedViews(colorId) && (
                <p className="text-xs text-muted-foreground">Photos détaillées de ce coloris bientôt disponibles.</p>
              )}
            </fieldset>

            <fieldset className="flex flex-col">
              <legend className="mb-3 flex w-full justify-between text-sm">
                <span className="font-medium">Fabricant</span>
                <span className="text-muted-foreground">prix par paire</span>
              </legend>
              <ToggleGroup
                aria-label="Fabricant"
                orientation="vertical"
                variant="outline"
                spacing={2}
                value={[makerId]}
                onValueChange={(v: string[]) => v[0] && setMakerId(v[0] as MakerId)}
                className="w-full"
              >
                {MAKERS.map((m) => (
                  <ToggleGroupItem
                    key={m.id}
                    value={m.id}
                    className="h-auto w-full justify-between gap-3 rounded-xl px-4 py-3 text-left data-pressed:border-foreground data-pressed:bg-transparent data-pressed:ring-1 data-pressed:ring-foreground"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span className="font-medium">
                        {m.brand} {m.model}
                      </span>
                      <span className="truncate text-xs font-normal text-muted-foreground">
                        {m.fiber} · {m.needles} aiguilles
                      </span>
                    </span>
                    <span className="font-heading font-semibold tabular-nums">{formatPrice(m.price)}</span>
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </fieldset>

            <fieldset className="flex flex-col">
              <legend className="mb-3 flex w-full justify-between text-sm">
                <span className="font-medium">Pack</span>
                <span className="text-muted-foreground">
                  {pack.discount ? `tu économises ${formatPrice(maker.price * pack.pairs - total)}` : ""}
                </span>
              </legend>
              <ToggleGroup
                aria-label="Pack"
                variant="outline"
                spacing={2}
                value={[String(packIndex)]}
                onValueChange={(v: string[]) => v[0] && setPackIndex(Number(v[0]))}
                className="grid w-full grid-cols-3"
              >
                {PACKS.map((p, i) => (
                  <ToggleGroupItem
                    key={p.pairs}
                    value={String(i)}
                    className="h-auto flex-col gap-0 rounded-xl py-2 data-pressed:border-foreground data-pressed:ring-1 data-pressed:ring-foreground"
                  >
                    <span className="font-medium">
                      {p.pairs} paire{p.pairs > 1 ? "s" : ""}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {p.discount ? `−${p.discount * 100} %` : "à l'unité"}
                    </span>
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </fieldset>

            <Button
              size="lg"
              className="h-12 text-base"
              onClick={() => add({ color: colorId, maker: makerId, pairs: pack.pairs })}
            >
              <ShoppingBagIcon data-icon="inline-start" />
              Ajouter au panier · {formatPrice(total)}
            </Button>

            <ul className="grid gap-2 text-sm text-muted-foreground">
              <li className="flex items-center gap-2">
                <TruckIcon aria-hidden className="size-4" /> Livraison offerte dès 25 €
              </li>
              <li className="flex items-center gap-2">
                <RotateCcwIcon aria-hidden className="size-4" /> 30 jours pour changer d&apos;avis
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheckIcon aria-hidden className="size-4" /> Compatible avec tous les écrans tactiles
              </li>
            </ul>
          </div>
        </div>
      </section>

      <ScrollStory views={views} color={color} maker={maker} />

      <section id="fabricants" aria-labelledby="titre-fabricants" className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6">
        <h2 id="titre-fabricants" className="mb-6 font-heading text-3xl font-bold tracking-tight">
          Comparer les fabricants
        </h2>
        <div className="overflow-x-auto rounded-2xl border">
          <table className="w-full min-w-[560px] text-sm">
            <caption className="sr-only">Caractéristiques des trois fabricants</caption>
            <thead>
              <tr className="border-b bg-muted/50 text-left">
                <th scope="col" className="p-3 font-medium text-muted-foreground">
                  <span className="sr-only">Caractéristique</span>
                </th>
                {MAKERS.map((m) => (
                  <th key={m.id} scope="col" className="p-3 font-heading font-semibold" aria-current={m.id === makerId || undefined}>
                    <button type="button" className="text-left underline-offset-4 hover:underline" onClick={() => setMakerId(m.id)}>
                      {m.brand} {m.model}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(
                [
                  ["Matière", (m) => m.fiber],
                  ["Finesse", (m) => `${m.needles} aiguilles`],
                  ["Épaisseur", (m) => m.thickness],
                  ["Sensation", (m) => m.feel],
                  ["Prix / paire", (m) => formatPrice(m.price)],
                ] as const satisfies readonly (readonly [string, (m: (typeof MAKERS)[number]) => string])[]
              ).map(([label, get]) => (
                <tr key={label} className="border-b last:border-0">
                  <th scope="row" className="p-3 text-left font-normal text-muted-foreground">
                    {label}
                  </th>
                  {MAKERS.map((m) => (
                    <td
                      key={m.id}
                      className={m.id === makerId ? "bg-[color-mix(in_oklab,var(--accent-product)_10%,transparent)] p-3" : "p-3"}
                    >
                      {get(m)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
