"use client"

import * as React from "react"

import {
  getColor,
  getMaker,
  PACKS,
  packTotal,
  sku,
  type ColorId,
  type MakerId,
} from "@/lib/product"

export type CartLine = {
  color: ColorId
  maker: MakerId
  pairs: number
  qty: number
}

type CartContextValue = {
  lines: CartLine[]
  count: number
  total: number
  open: boolean
  setOpen: (open: boolean) => void
  add: (line: Omit<CartLine, "qty">) => void
  setQty: (key: string, qty: number) => void
}

const STORAGE_KEY = "kairo-cart-v1"
const CartContext = React.createContext<CartContextValue | null>(null)

export const lineKey = (l: Pick<CartLine, "color" | "maker" | "pairs">) =>
  `${l.maker}-${l.color}-${l.pairs}`

export function lineTotal(l: CartLine) {
  const pack = PACKS.find((p) => p.pairs === l.pairs) ?? PACKS[0]
  return packTotal(getMaker(l.maker), pack) * l.qty
}

export function lineSku(l: CartLine) {
  const pack = PACKS.find((p) => p.pairs === l.pairs) ?? PACKS[0]
  return sku(getMaker(l.maker), getColor(l.color), pack)
}

/* The cart lives in localStorage; components read it through useSyncExternalStore. */
const EMPTY: CartLine[] = []
const listeners = new Set<() => void>()
let cache: { raw: string | null; lines: CartLine[] } = { raw: null, lines: EMPTY }

function readStored(): CartLine[] {
  let raw: string | null = null
  try {
    raw = window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return cache.lines
  }
  if (raw === cache.raw) return cache.lines
  let lines = EMPTY
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (Array.isArray(parsed)) lines = parsed as CartLine[]
  } catch {
    lines = EMPTY
  }
  cache = { raw, lines }
  return lines
}

function writeStored(lines: CartLine[]) {
  const raw = JSON.stringify(lines)
  cache = { raw, lines }
  try {
    window.localStorage.setItem(STORAGE_KEY, raw)
  } catch {
    // storage can be unavailable (private mode); the cart still works for this visit
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && listener()
  window.addEventListener("storage", onStorage)
  return () => {
    listeners.delete(listener)
    window.removeEventListener("storage", onStorage)
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const lines = React.useSyncExternalStore(subscribe, readStored, () => EMPTY)
  const [open, setOpen] = React.useState(false)

  const add = React.useCallback((line: Omit<CartLine, "qty">) => {
    const prev = readStored()
    const key = lineKey(line)
    writeStored(
      prev.some((l) => lineKey(l) === key)
        ? prev.map((l) => (lineKey(l) === key ? { ...l, qty: l.qty + 1 } : l))
        : [...prev, { ...line, qty: 1 }]
    )
    setOpen(true)
  }, [])

  const setQty = React.useCallback((key: string, qty: number) => {
    const prev = readStored()
    writeStored(
      qty <= 0
        ? prev.filter((l) => lineKey(l) !== key)
        : prev.map((l) => (lineKey(l) === key ? { ...l, qty } : l))
    )
  }, [])

  const value = React.useMemo<CartContextValue>(
    () => ({
      lines,
      count: lines.reduce((n, l) => n + l.qty, 0),
      total: lines.reduce((n, l) => n + lineTotal(l), 0),
      open,
      setOpen,
      add,
      setQty,
    }),
    [lines, open, add, setQty]
  )

  return <CartContext value={value}>{children}</CartContext>
}

export function useCart() {
  const ctx = React.use(CartContext)
  if (!ctx) throw new Error("useCart must be used inside CartProvider")
  return ctx
}
