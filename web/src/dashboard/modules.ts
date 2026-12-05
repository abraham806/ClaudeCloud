import type { DashboardConfig } from '../api';
import type { IconName } from '../icons';

// Catalogue des modules du tableau de bord. L'ordre ici est l'ordre par défaut.
// size : full = toute la largeur, wide = deux tiers, narrow = un tiers (sur ordinateur).
export interface ModuleDef {
  id: string; label: string; description: string; icon: IconName;
  size: 'full' | 'wide' | 'narrow'; visible: boolean; isNew?: boolean;
}

export const MODULES: ModuleDef[] = [
  { id: 'kpis', label: 'Indicateurs clés', description: 'Ventes, dépenses, solde et TVA à reverser sur la période.', icon: 'chart', size: 'full', visible: true },
  { id: 'quick', label: 'Actions rapides', description: 'Scanner un reçu, saisir un achat, facturer, exporter.', icon: 'zap', size: 'full', visible: true },
  { id: 'goal', label: 'Objectif de ventes', description: 'Progression des ventes vers l’objectif que vous fixez.', icon: 'trending', size: 'full', visible: false, isNew: true },
  { id: 'chart', label: 'Ventes et dépenses (12 mois)', description: 'Graphique mois par mois.', icon: 'chart', size: 'wide', visible: true },
  { id: 'categories', label: 'Dépenses par catégorie', description: 'Où part l’argent sur la période.', icon: 'receipt', size: 'narrow', visible: true },
  { id: 'top_products', label: 'Meilleures ventes', description: 'Produits et services qui rapportent le plus.', icon: 'trending', size: 'narrow', visible: true, isNew: true },
  { id: 'trending', label: 'Produits en forte hausse', description: 'Ce qui décolle par rapport à la période précédente.', icon: 'zap', size: 'narrow', visible: true, isNew: true },
  { id: 'receivables', label: 'À encaisser', description: 'Factures clients non payées, les plus urgentes d’abord.', icon: 'clip', size: 'narrow', visible: true, isNew: true },
  { id: 'recent', label: 'Dernières pièces', description: 'Les 8 dernières ventes et achats.', icon: 'list', size: 'wide', visible: true },
  { id: 'todo', label: 'À traiter', description: 'Justificatifs manquants, retards, export du mois.', icon: 'check', size: 'narrow', visible: true },
  { id: 'top_clients', label: 'Meilleurs clients', description: 'Clients qui achètent le plus sur la période.', icon: 'users', size: 'narrow', visible: false, isNew: true },
  { id: 'top_suppliers', label: 'Principaux fournisseurs', description: 'Fournisseurs auprès de qui vous dépensez le plus.', icon: 'users', size: 'narrow', visible: false, isNew: true },
  { id: 'payments', label: 'Encaissements par mode de paiement', description: 'Wave, Orange Money, espèces…', icon: 'phone', size: 'narrow', visible: false, isNew: true },
  { id: 'activity', label: 'Activité commerciale', description: 'Nombre de ventes, panier moyen, clients différents.', icon: 'chart', size: 'narrow', visible: false, isNew: true },
  { id: 'by_field', label: 'Ventes par variable', description: 'Répartition des ventes selon une de vos variables (ex. type de client).', icon: 'sliders', size: 'narrow', visible: false, isNew: true },
  { id: 'dropzone', label: 'Dépôt de justificatif', description: 'Glissez un PDF ou une photo pour créer un achat (ordinateur).', icon: 'upload', size: 'narrow', visible: true },
];

// Config enregistrée + modules ajoutés depuis (placés à leur rang par défaut, avec leur visibilité par défaut).
export function resolveModules(config: DashboardConfig | null | undefined) {
  const saved = config?.modules || [];
  const known = new Map(MODULES.map((m) => [m.id, m]));
  const out = saved.filter((s) => known.has(s.id)).map((s) => ({ ...known.get(s.id)!, visible: s.visible }));
  MODULES.forEach((m, i) => {
    if (out.some((o) => o.id === m.id)) return;
    const before = MODULES.slice(0, i).map((x) => x.id);
    const at = out.reduce((pos, o, j) => (before.includes(o.id) ? j + 1 : pos), 0);
    out.splice(at, 0, { ...m });
  });
  return out;
}
