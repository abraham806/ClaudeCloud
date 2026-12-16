import type { Role } from "@/db/schema";

export const ROLE_LABEL: Record<Role, string> = {
  responsable: "Responsable",
  magasinier: "Magasinier",
  conducteur: "Conducteur",
  lecture: "Lecture seule",
};

/** Page d'arrivée de chaque rôle après connexion. */
export function homeFor(role: Role): string {
  switch (role) {
    case "conducteur":
      return "/atelier";
    case "magasinier":
      return "/stock";
    default:
      return "/tableau-de-bord";
  }
}

export const BUREAU_ROLES: Role[] = ["responsable", "magasinier", "lecture"];
