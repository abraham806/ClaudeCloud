"use client"

import Image from "next/image"
import { MinusIcon, PlusIcon, ShoppingBagIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { lineKey, lineSku, lineTotal, useCart } from "@/components/cart-provider"
import { formatPrice, getColor, getMaker, thumbnailFor, hasGeneratedViews } from "@/lib/product"

const FREE_SHIPPING = 2500

export function CartSheet() {
  const { lines, total, open, setOpen, setQty } = useCart()
  const left = FREE_SHIPPING - total

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetContent className="w-full sm:max-w-md">
        <SheetHeader>
          <SheetTitle>Ton panier</SheetTitle>
          <SheetDescription>
            {lines.length === 0
              ? "Ton panier est vide."
              : left > 0
                ? `Plus que ${formatPrice(left)} pour la livraison offerte.`
                : "La livraison est offerte."}
          </SheetDescription>
        </SheetHeader>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-muted-foreground">
            <ShoppingBagIcon aria-hidden />
            <p>Choisis un coloris et un fabricant, puis ajoute ta paire.</p>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Continuer mes achats
            </Button>
          </div>
        ) : (
          <ul className="flex flex-1 flex-col gap-4 overflow-y-auto px-4" aria-label="Articles">
            {lines.map((l) => {
              const color = getColor(l.color)
              const maker = getMaker(l.maker)
              const key = lineKey(l)
              return (
                <li key={key} className="flex gap-3">
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-lg border bg-white">
                    <Image
                      src={thumbnailFor(color.id)}
                      alt=""
                      fill
                      sizes="80px"
                      className={hasGeneratedViews(color.id) ? "object-contain" : "object-cover"}
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <p className="truncate font-medium">
                      {maker.brand} {maker.model}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {color.name} · {l.pairs} paire{l.pairs > 1 ? "s" : ""}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground">{lineSku(l)}</p>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="outline"
                          size="icon-sm"
                          aria-label={`Retirer un ${maker.model} ${color.name}`}
                          onClick={() => setQty(key, l.qty - 1)}
                        >
                          <MinusIcon />
                        </Button>
                        <span className="w-8 text-center tabular-nums" aria-live="polite">
                          {l.qty}
                        </span>
                        <Button
                          variant="outline"
                          size="icon-sm"
                          aria-label={`Ajouter un ${maker.model} ${color.name}`}
                          onClick={() => setQty(key, l.qty + 1)}
                        >
                          <PlusIcon />
                        </Button>
                      </div>
                      <span className="font-medium tabular-nums">{formatPrice(lineTotal(l))}</span>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}

        {lines.length > 0 && (
          <SheetFooter>
            <Separator />
            <div className="flex items-center justify-between text-base font-medium">
              <span>Total</span>
              <span className="tabular-nums">{formatPrice(total)}</span>
            </div>
            <Button size="lg" disabled>
              Paiement bientôt disponible
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Le paiement en ligne n&apos;est pas encore branché.
            </p>
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}
