"use client"

import * as React from "react"
import Image from "next/image"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import type { Color, View } from "@/lib/product"

const STEP_PX = 70
const MAX_TURN = 22

export function ViewImage({
  view,
  alt,
  sizes,
  preload,
  className,
  style,
}: {
  view: View
  alt: string
  sizes: string
  preload?: boolean
  className?: string
  style?: React.CSSProperties
}) {
  return (
    <Image
      src={view.src}
      alt={alt}
      fill
      sizes={sizes}
      preload={preload}
      draggable={false}
      className={cn(view.contain ? "object-contain" : "object-cover", "select-none", className)}
      style={
        view.crop
          ? {
              transform: `scale(${view.crop.zoom})`,
              transformOrigin: `${view.crop.x}% ${view.crop.y}%`,
              ...style,
            }
          : style
      }
    />
  )
}

export function ProductViewer({
  views,
  color,
  index,
  onIndexChange,
}: {
  views: View[]
  color: Color
  index: number
  onIndexChange: (i: number) => void
}) {
  const tiltRef = React.useRef<HTMLDivElement>(null)
  const drag = React.useRef<{ x: number; acc: number } | null>(null)
  const [live, setLive] = React.useState(false)
  const [dragging, setDragging] = React.useState(false)

  const go = React.useCallback(
    (i: number) => onIndexChange((i + views.length) % views.length),
    [onIndexChange, views.length]
  )

  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

  const setTilt = (rx: number, ry: number, gx: number, gy: number) => {
    const el = tiltRef.current
    if (!el || reduced()) return
    el.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`
    el.style.setProperty("--gx", `${gx}%`)
    el.style.setProperty("--gy", `${gy}%`)
  }

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button")) return
    drag.current = { x: e.clientX, acc: 0 }
    setDragging(true)
    setLive(true)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect()
    const nx = (e.clientX - r.left) / r.width
    const ny = (e.clientY - r.top) / r.height
    const d = drag.current
    if (d) {
      d.acc += e.clientX - d.x
      d.x = e.clientX
      setTilt(0, Math.max(-MAX_TURN, Math.min(MAX_TURN, d.acc * 0.25)), nx * 100, ny * 100)
      if (Math.abs(d.acc) > STEP_PX) {
        go(index + (d.acc < 0 ? 1 : -1))
        d.acc = 0
      }
    } else if (e.pointerType === "mouse") {
      setLive(true)
      setTilt((0.5 - ny) * 12, (nx - 0.5) * 16, nx * 100, ny * 100)
    }
  }

  const end = () => {
    drag.current = null
    setDragging(false)
    setLive(false)
    setTilt(0, 0, 30, 20)
  }

  const view = views[index]

  return (
    <div className="flex flex-col gap-3">
      <div
        role="group"
        aria-roledescription="carrousel"
        aria-label={`Vues du produit, ${view.name} (${index + 1} sur ${views.length})`}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") go(index + 1)
          if (e.key === "ArrowLeft") go(index - 1)
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={end}
        onPointerCancel={end}
        onPointerLeave={() => !drag.current && end()}
        className={cn(
          "relative aspect-square touch-pan-y overflow-hidden rounded-3xl border bg-white select-none [perspective:1100px] focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none sm:aspect-[5/4]",
          dragging ? "cursor-grabbing" : "cursor-grab"
        )}
      >
        <div className="pointer-events-none absolute inset-x-4 top-4 z-10 flex items-center justify-between">
          <span className="font-heading text-lg font-semibold">{view.name}</span>
          <span className="flex gap-1.5" aria-hidden>
            {views.map((v, i) => (
              <i
                key={v.id}
                className={cn(
                  "h-1.5 rounded-full transition-all duration-300",
                  i === index ? "w-6 bg-[var(--accent-product)]" : "w-1.5 bg-foreground/20"
                )}
              />
            ))}
          </span>
        </div>

        <div
          ref={tiltRef}
          className={cn(
            "absolute inset-x-[6%] top-16 bottom-20 [transform-style:preserve-3d] sm:inset-x-[8%]",
            live ? "transition-transform duration-100 ease-linear" : "transition-transform duration-500 ease-out"
          )}
        >
          <div className="absolute inset-0 overflow-hidden rounded-2xl">
            {views.map((v, i) => (
              <div
                key={`${color.id}-${v.id}`}
                aria-hidden={i !== index}
                className={cn(
                  "absolute inset-0 transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none",
                  i === index ? "scale-100 opacity-100" : "scale-[1.04] opacity-0"
                )}
              >
                <ViewImage
                  view={v}
                  alt={`Finger sleeves ${color.name}, vue ${v.name}`}
                  sizes="(min-width: 1024px) 640px, 92vw"
                  preload={i === 0}
                />
              </div>
            ))}
          </div>
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-0 rounded-2xl mix-blend-soft-light transition-opacity duration-300",
              "bg-[radial-gradient(60%_50%_at_var(--gx,30%)_var(--gy,20%),rgba(255,255,255,.45),transparent_60%)]",
              live ? "opacity-100" : "opacity-0"
            )}
          />
        </div>

        <div className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-2">
          <Button variant="outline" size="icon-lg" className="rounded-full" aria-label="Vue précédente" onClick={() => go(index - 1)}>
            <ChevronLeftIcon />
          </Button>
          <span className="text-sm text-muted-foreground">Glisse pour tourner</span>
          <Button variant="outline" size="icon-lg" className="rounded-full" aria-label="Vue suivante" onClick={() => go(index + 1)}>
            <ChevronRightIcon />
          </Button>
        </div>
      </div>

      <div
        className="grid gap-2"
        style={{ gridTemplateColumns: `repeat(${views.length}, minmax(0, 1fr))` }}
      >
        {views.map((v, i) => (
          <button
            key={`${color.id}-${v.id}`}
            type="button"
            aria-pressed={i === index}
            aria-label={`Voir : ${v.name}`}
            onClick={() => go(i)}
            className="group flex flex-col gap-1 text-left text-xs sm:text-sm"
          >
            <span
              className={cn(
                "relative block aspect-square overflow-hidden rounded-xl border bg-white outline-2 outline-offset-2 transition",
                i === index ? "outline-foreground" : "outline-transparent group-hover:outline-border"
              )}
            >
              <ViewImage view={v} alt="" sizes="120px" />
            </span>
            <span className="truncate">{v.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
