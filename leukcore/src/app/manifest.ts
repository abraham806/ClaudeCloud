import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "LeukCore Atelier",
    short_name: "LeukCore",
    description: "Sorties de stock et demandes au magasin depuis l'atelier.",
    start_url: "/atelier",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#f4f4ef",
    theme_color: "#121212",
    lang: "fr",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
