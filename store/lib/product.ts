export type ColorId = "emeraude" | "rose" | "violet" | "rouge" | "bleu"
export type MakerId = "kairo" | "volt" | "nexa"

export type Color = {
  id: ColorId
  name: string
  /** knit body colour, for the swatch */
  body: string
  /** elastic rim colour, used as the page accent */
  rim: string
}

export type Maker = {
  id: MakerId
  brand: string
  model: string
  code: string
  fiber: string
  needles: number
  thickness: string
  feel: string
  /** price per pair, in cents */
  price: number
}

export type Pack = { pairs: number; discount: number }

export type View = {
  id: string
  name: string
  src: string
  /** product cut out on white: show the whole image */
  contain: boolean
  /** crop of the original photo, used until generated views exist */
  crop?: { zoom: number; x: number; y: number }
}

export const PRODUCT = {
  name: "Finger sleeves gaming",
  brand: "Kairo",
  tagline: "Des pouces au sec, une visée sans accroche.",
  lengthMm: 38,
  diameterMm: 19,
} as const

export const COLORS: Color[] = [
  { id: "emeraude", name: "Émeraude", body: "#16171a", rim: "#22c55e" },
  { id: "rose", name: "Rose quartz", body: "#c7a0b1", rim: "#e4569a" },
  { id: "violet", name: "Violet néon", body: "#16171a", rim: "#8b3dff" },
  { id: "rouge", name: "Rouge arcade", body: "#16171a", rim: "#ff2b2b" },
  { id: "bleu", name: "Bleu glacier", body: "#16171a", rim: "#1f6bff" },
]

export const MAKERS: Maker[] = [
  {
    id: "kairo",
    brand: "Kairo Labs",
    model: "Pro 24",
    code: "KL24",
    fiber: "Fibre argentée",
    needles: 24,
    thickness: "0,30 mm",
    feel: "Ultra fine, glisse rapide",
    price: 990,
  },
  {
    id: "volt",
    brand: "Volt",
    model: "Carbon X",
    code: "VCX",
    fiber: "Fibre de carbone",
    needles: 18,
    thickness: "0,45 mm",
    feel: "Équilibrée, très résistante",
    price: 790,
  },
  {
    id: "nexa",
    brand: "Nexa",
    model: "Copper Elite",
    code: "NCE",
    fiber: "Fibre de cuivre",
    needles: 22,
    thickness: "0,35 mm",
    feel: "Fine, reste fraîche",
    price: 1290,
  },
]

export const PACKS: Pack[] = [
  { pairs: 1, discount: 0 },
  { pairs: 3, discount: 0.15 },
  { pairs: 5, discount: 0.25 },
]

/** colours that already have generated views on a white background */
const GENERATED: ColorId[] = ["emeraude"]

const GENERATED_VIEWS = [
  { id: "face", name: "Face", contain: true },
  { id: "dos", name: "Dos", contain: true },
  { id: "profil", name: "Profil", contain: true },
  { id: "paire", name: "La paire", contain: true },
  { id: "maille", name: "Maille", contain: false },
  { id: "porte", name: "Porté", contain: false },
]

const CROPPED_VIEWS = [
  { id: "paire", name: "La paire", crop: { zoom: 1, x: 50, y: 50 } },
  { id: "face", name: "Face", crop: { zoom: 2, x: 30, y: 62 } },
  { id: "maille", name: "Maille", crop: { zoom: 3.4, x: 32, y: 38 } },
  { id: "bord", name: "Bord anti-glisse", crop: { zoom: 2.6, x: 32, y: 88 } },
  { id: "pointe", name: "Pointe", crop: { zoom: 2.4, x: 70, y: 28 } },
]

/** small product picture for the cart and sharing: the white pair shot when it exists */
export function thumbnailFor(color: ColorId) {
  return hasGeneratedViews(color) ? `/images/sleeves/views/${color}-paire.webp` : `/images/sleeves/${color}.webp`
}

export function hasGeneratedViews(color: ColorId) {
  return GENERATED.includes(color)
}

export function viewsFor(color: ColorId): View[] {
  if (hasGeneratedViews(color)) {
    return GENERATED_VIEWS.map((v) => ({
      ...v,
      src: `/images/sleeves/views/${color}-${v.id}.webp`,
    }))
  }
  return CROPPED_VIEWS.map((v) => ({
    ...v,
    contain: false,
    src: `/images/sleeves/${color}.webp`,
  }))
}

export const getColor = (id: string) => COLORS.find((c) => c.id === id) ?? COLORS[0]
export const getMaker = (id: string) => MAKERS.find((m) => m.id === id) ?? MAKERS[0]

export function packTotal(maker: Maker, pack: Pack) {
  return Math.round(maker.price * pack.pairs * (1 - pack.discount))
}

export function sku(maker: Maker, color: Color, pack: Pack) {
  return `${maker.code}-${color.id.slice(0, 3).toUpperCase()}-${String(pack.pairs).padStart(2, "0")}`
}

const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" })
export const formatPrice = (cents: number) => euros.format(cents / 100)

/** what a step of the scroll story says about a view */
export function storyFor(viewId: string, maker: Maker, color: Color): [string, string] {
  const rim = color.name.toLowerCase()
  const text: Record<string, [string, string]> = {
    paire: [
      "Deux manchons, un pour chaque pouce.",
      "Enfile, joue : rien à installer, rien à recharger. Ils se lavent à la main et se rangent dans leur boîte.",
    ],
    face: [
      "Ajusté au pouce.",
      `Longueur ${PRODUCT.lengthMm} mm, diamètre ${PRODUCT.diameterMm} mm : ils couvrent la zone qui touche l'écran sans gêner l'articulation.`,
    ],
    dos: [
      "Sans couture côté ongle.",
      "Le dos est tricoté d'une seule pièce : rien ne frotte ni ne marque l'ongle pendant les longues parties.",
    ],
    profil: [
      "Pointe arrondie, sensible jusqu'au bout.",
      "La pointe garde le même contact que ton doigt, pour viser et swiper sans décalage.",
    ],
    maille: [
      `${maker.fiber}, ${maker.needles} aiguilles.`,
      `Une maille de ${maker.thickness} qui glisse sur la vitre et laisse passer le tactile. Le bord élastique ${rim} tient le manchon en place.`,
    ],
    porte: [
      "Prêt à jouer.",
      `Pouces au sec, glisse régulière : ${maker.feel.toLowerCase()}, même après une heure de jeu.`,
    ],
    bord: [
      "Le liseré coloré tient en place.",
      `Le bord élastique ${rim} évite que le manchon tourne pendant les longues sessions.`,
    ],
    pointe: [
      "Sensible jusqu'au bout.",
      "La pointe arrondie garde le même contact que ton doigt, pour viser et swiper sans décalage.",
    ],
  }
  return text[viewId] ?? ["", ""]
}

export type StorefrontInitial = { color: ColorId; maker: MakerId; pack: number }

/** reads ?coloris=rose&fabricant=volt&pack=3, ignoring unknown values */
export function parseInitial(q: Record<string, string | string[] | undefined>): StorefrontInitial {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)
  const pack = PACKS.findIndex((p) => String(p.pairs) === one(q.pack))
  const color = one(q.coloris)
  const maker = one(q.fabricant)
  return {
    color: COLORS.some((c) => c.id === color) ? (color as ColorId) : "emeraude",
    maker: MAKERS.some((m) => m.id === maker) ? (maker as MakerId) : "kairo",
    pack: pack >= 0 ? pack : 0,
  }
}
