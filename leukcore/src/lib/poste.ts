/** Code court d'une machine (« 4C », « NU »…), pour son carré pastel. */
export function posteCode(name: string | null | undefined): string {
  if (!name) return "—";
  const n = name.match(/(\d+)\s*couleur/i);
  if (n) return `${n[1]}C`;
  if (/num[ée]rique/i.test(name)) return "NU";
  const words = name.split(/\s+/).filter((w) => w.length > 2 && !/^(de|des|la|le|les|du|et)$/i.test(w));
  const w = words[words.length - 1] ?? name;
  return w.slice(0, 2).toUpperCase();
}

const TONES = ["bg-cmyk-soft", "bg-cyan-soft", "bg-magenta-soft", "bg-grey-soft"];

/** Couleur pastel stable pour une machine, tirée de son nom. */
export function posteTone(name: string | null | undefined): string {
  if (!name) return "bg-grey-soft";
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}
