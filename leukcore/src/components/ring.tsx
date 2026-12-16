/** Anneau de progression, pour une part (0 à 100). Décoratif : la valeur est toujours écrite à côté. */
export function Ring({ pct, size = 22 }: { pct: number; size?: number }) {
  const r = 8.5;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, pct));
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true" className="flex-none">
      <circle cx="11" cy="11" r={r} fill="none" stroke="var(--color-track)" strokeWidth="3" />
      <circle
        cx="11"
        cy="11"
        r={r}
        fill="none"
        stroke="var(--color-cyan)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={`${(v / 100) * c} ${c}`}
        transform="rotate(-90 11 11)"
      />
    </svg>
  );
}
