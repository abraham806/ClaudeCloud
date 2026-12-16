import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource/ibm-plex-mono/500.css";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "LeukCore, le stock de votre imprimerie",
    template: "%s · LeukCore",
  },
  description:
    "Papier, encres et plaques suivis de la réception jusqu'à la presse. Gâche par dossier, commandes à temps, étiquettes QR.",
  applicationName: "LeukCore",
};

export const viewport: Viewport = {
  themeColor: "#121212",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
