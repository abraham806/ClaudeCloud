export const DEFAULT_ALERTS = [
  { type: "stock_critique", label: "Stock critique ou rupture", defaults: { whatsapp: true, sms: true, email: true } },
  { type: "commande", label: "Commande à passer", defaults: { whatsapp: true, sms: false, email: true } },
  { type: "gache", label: "Gâche au-dessus de l'objectif", defaults: { whatsapp: true, sms: false, email: true } },
  { type: "ecart", label: "Écart d'inventaire", defaults: { whatsapp: false, sms: false, email: true } },
  { type: "retard", label: "Demande en attente depuis 30 min", defaults: { whatsapp: true, sms: false, email: false } },
  { type: "sauvegarde", label: "Sauvegarde échouée", defaults: { whatsapp: false, sms: true, email: true } },
] as const;
