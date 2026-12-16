export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="4" fill="var(--color-ink)" />
      <path d="M10 8v14h11" stroke="var(--color-cmyk)" strokeWidth="3.2" fill="none" />
    </svg>
  );
}

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className={`flex items-center gap-2.5 ${dark ? "text-paper" : "text-ink"}`}>
      <LogoMark />
      <span className="text-[17px] font-medium tracking-[-0.01em]">LeukCore</span>
    </span>
  );
}

/** Bande de contrôle CMJN, comme au bord d'une feuille imprimée. */
export function CmykStrip({ className = "", light = false }: { className?: string; light?: boolean }) {
  const swatches = ["var(--color-cyan)", "var(--color-magenta)", light ? "var(--color-paper)" : "var(--color-cmyk)", "var(--color-ink)"];
  return (
    <span aria-hidden="true" className={`flex gap-1 ${className}`}>
      {swatches.map((c, i) => (
        <span key={i} className="h-2 w-[22px] rounded-[2px]" style={{ background: c }} />
      ))}
    </span>
  );
}
