import { Icon } from "./icons";

/** Couleur et pictogramme de chaque famille d'articles (pastels CMJN). */
const FAMILLE_LOOK: Record<string, { bg: string; icon: string; label: string }> = {
  papier: { bg: "bg-cmyk-soft", icon: "sheet", label: "Papier" },
  bobine: { bg: "bg-cmyk-soft", icon: "sheet", label: "Bobine" },
  encre: { bg: "bg-cyan-soft", icon: "drop", label: "Encre" },
  vernis: { bg: "bg-cyan-soft", icon: "drop", label: "Vernis" },
  plaque: { bg: "bg-magenta-soft", icon: "plate", label: "Plaque" },
  consommable: { bg: "bg-grey-soft", icon: "box", label: "Consommable" },
  autre: { bg: "bg-grey-soft", icon: "box", label: "Autre" },
};

export function familleLook(famille: string | null | undefined) {
  return FAMILLE_LOOK[famille ?? "autre"] ?? FAMILLE_LOOK.autre;
}

/** Carré pastel avec le pictogramme de la famille. Décoratif : le nom de l'article suit toujours. */
export function FamilleTile({ famille, size = 42 }: { famille: string | null | undefined; size?: number }) {
  const look = familleLook(famille);
  return (
    <span
      aria-hidden="true"
      className={`flex flex-none items-center justify-center rounded-[3px] text-ink ${look.bg}`}
      style={{ width: size, height: size }}
    >
      <Icon name={look.icon} size={Math.round(size * 0.46)} />
    </span>
  );
}
