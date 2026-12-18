import type { Metadata, Viewport } from "next"
import { Inter, Space_Grotesk } from "next/font/google"

import "./globals.css"

const sans = Inter({ variable: "--font-sans", subsets: ["latin"] })
const heading = Space_Grotesk({ variable: "--font-heading-face", subsets: ["latin"] })

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "Finger sleeves gaming · Kairo",
  description:
    "Finger sleeves pour le jeu mobile : 5 coloris, 3 fabricants, packs de 1 à 5 paires. Pouces au sec et visée sans accroche.",
  openGraph: {
    title: "Finger sleeves gaming · Kairo",
    description: "Pouces au sec, visée sans accroche. 5 coloris, 3 fabricants.",
    images: [{ url: "/images/sleeves/views/emeraude-paire.webp", width: 900, height: 900 }],
    locale: "fr_FR",
    type: "website",
  },
}

export const viewport: Viewport = {
  themeColor: "#ffffff",
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${sans.variable} ${heading.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  )
}
