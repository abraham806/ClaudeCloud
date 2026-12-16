/**
 * Les offres LeukCore. Les prix restent à fixer : tant qu'un prix vaut null,
 * la page d'accueil affiche « Prix sur demande ».
 */
export type OffreId = "atelier" | "imprimerie" | "groupe";

export type Offre = {
  id: OffreId;
  nom: string;
  /** Prix mensuel en FCFA, hors taxes. */
  prixMensuel: number | null;
  maxUsers: number;
  points: string[];
  conseillee?: boolean;
};

export const OFFRES: Record<OffreId, Offre> = {
  atelier: {
    id: "atelier",
    nom: "Atelier",
    prixMensuel: null,
    maxUsers: 10,
    points: ["Un magasin", "Jusqu'à 10 utilisateurs", "Exports Excel, CSV et PDF"],
  },
  imprimerie: {
    id: "imprimerie",
    nom: "Imprimerie",
    prixMensuel: null,
    maxUsers: 30,
    points: ["Tout Atelier, jusqu'à 30 utilisateurs", "Gâche et coût par dossier", "Dates de commande et alertes"],
    conseillee: true,
  },
  groupe: {
    id: "groupe",
    nom: "Groupe",
    prixMensuel: null,
    maxUsers: 500,
    points: ["Plusieurs sites et magasins", "Utilisateurs sans limite", "Accompagnement dédié"],
  },
};

/** Offre donnée à une imprimerie qui s'inscrit elle-même. */
export const OFFRE_INSCRIPTION: OffreId = "imprimerie";

export function contactEmail(): string | null {
  const v = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  return v ? v : null;
}
