"use client"

import { ShoppingBagIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useCart } from "@/components/cart-provider"

export function SiteHeader() {
  const { count, setOpen } = useCart()

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <a href="#" className="flex items-center gap-2 font-heading text-lg font-semibold">
          <span aria-hidden className="size-5 rounded-md bg-[var(--accent-product)]" />
          Kairo
        </a>
        <nav aria-label="Sections" className="hidden items-center gap-6 text-sm text-muted-foreground md:flex">
          <a className="hover:text-foreground" href="#produit">Produit</a>
          <a className="hover:text-foreground" href="#details">Détails</a>
          <a className="hover:text-foreground" href="#fabricants">Fabricants</a>
          <a className="hover:text-foreground" href="#faq">FAQ</a>
        </nav>
        <Button variant="outline" onClick={() => setOpen(true)} aria-label={`Panier, ${count} article${count > 1 ? "s" : ""}`}>
          <ShoppingBagIcon data-icon="inline-start" />
          <span className="tabular-nums">{count}</span>
        </Button>
      </div>
    </header>
  )
}
