"use client"

import * as React from "react"

import { ViewImage } from "@/components/product-viewer"
import { cn } from "@/lib/utils"
import { storyFor, type Color, type Maker, type View } from "@/lib/product"

/** Sticky section: scrolling moves through the views, each with its own text. */
export function ScrollStory({ views, color, maker }: { views: View[]; color: Color; maker: Maker }) {
  const sectionRef = React.useRef<HTMLElement>(null)
  const imgWrapRef = React.useRef<HTMLDivElement>(null)
  const barRef = React.useRef<HTMLSpanElement>(null)
  const [step, setStep] = React.useState(0)

  React.useEffect(() => {
    const section = sectionRef.current
    if (!section) return
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let frame = 0

    const update = () => {
      frame = 0
      const r = section.getBoundingClientRect()
      const span = section.offsetHeight - window.innerHeight
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, span)))
      const f = p * (views.length - 1)
      const i = Math.round(f)
      setStep(i)
      if (barRef.current) barRef.current.style.width = `${p * 100}%`
      const wrap = imgWrapRef.current
      if (wrap && !reduced) {
        // slow push-in and slight turn while the step is on screen
        const d = f - i
        wrap.style.transform = `scale(${1.04 + d * 0.08}) rotate(${d * 3}deg) translateY(${-d * 12}px)`
      }
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
    }
  }, [views.length])

  return (
    <section
      id="details"
      ref={sectionRef}
      aria-label="Le produit en détail"
      style={{ height: `${views.length * 85 + 20}svh` }}
      className="relative"
    >
      <div className="sticky top-0 mx-auto grid h-svh max-w-6xl content-center items-center gap-6 px-4 sm:px-6 md:grid-cols-[1.1fr_1fr] md:gap-14">
        <div className="relative h-[52svh] overflow-hidden rounded-3xl border bg-white md:h-[min(76svh,640px)]">
          <div ref={imgWrapRef} className="absolute inset-0 will-change-transform">
            {views.map((v, i) => (
              <div
                key={`${color.id}-${v.id}`}
                aria-hidden={i !== step}
                className={cn(
                  "absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none",
                  i === step ? "opacity-100" : "opacity-0"
                )}
              >
                <ViewImage view={v} alt={`Finger sleeves ${color.name}, ${v.name}`} sizes="(min-width: 768px) 600px, 92vw" />
              </div>
            ))}
          </div>
          <span aria-hidden className="absolute inset-x-4 bottom-4 h-1 overflow-hidden rounded-full bg-foreground/10">
            <span ref={barRef} className="block h-full w-0 rounded-full bg-[var(--accent-product)]" />
          </span>
        </div>

        <div className="grid">
          {views.map((v, i) => {
            const [title, body] = storyFor(v.id, maker, color)
            return (
              <div
                key={v.id}
                aria-hidden={i !== step}
                className={cn(
                  "col-start-1 row-start-1 transition-[opacity,translate] duration-500 motion-reduce:transition-none",
                  i === step ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0"
                )}
              >
                <p className="font-heading text-sm font-semibold text-muted-foreground">
                  {i + 1} / {views.length} · {v.name}
                </p>
                <h3 className="mt-2 mb-3 font-heading text-3xl font-bold tracking-tight text-balance md:text-5xl">
                  {title}
                </h3>
                <p className="max-w-md text-base text-pretty text-muted-foreground md:text-lg">{body}</p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
