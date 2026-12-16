export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" aria-hidden="true">
      <rect width="30" height="30" rx="7" fill="var(--color-cmyk)" />
      <path d="M10 8v14h11" stroke="#121212" strokeWidth="3.2" fill="none" />
    </svg>
  );
}

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <span className={`flex items-center gap-2.5 ${dark ? "text-paper" : "text-ink"}`}>
      <LogoMark />
      <span className="text-[21px] font-extrabold tracking-[-0.025em]">LeukCore</span>
    </span>
  );
}

/** Bande de contrôle CMJN, comme au bord d'une feuille imprimée. */
export function CmykStrip({ className = "" }: { className?: string }) {
  const swatches = ["#00AEEF", "#7FD6F7", "#EC008C", "#F57FC5", "var(--color-cmyk)", "#FFF57F", "#121212", "#8A8A84"];
  return (
    <span aria-hidden="true" className={`flex gap-[3px] ${className}`}>
      {swatches.map((c, i) => (
        <span
          key={i}
          className="h-2 w-4 rounded-[2px]"
          style={{ background: c, boxShadow: c === "#121212" ? "inset 0 0 0 1px #8A8A84" : undefined }}
        />
      ))}
    </span>
  );
}
