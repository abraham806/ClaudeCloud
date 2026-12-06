// Erreurs HTTP et contrôles de rôle, partagés par le serveur et la démo (aucune dépendance Node).

export function httpError(status, message, details) {
  return Object.assign(new Error(message), { status, ...(details && { details }) });
}

export function assertOwner(user) {
  if (user?.role !== 'owner') throw httpError(403, 'Réservé au propriétaire');
}

// Le rôle « accountant » (comptable) est en lecture seule : il consulte et exporte.
export function assertWriter(user) {
  if (!user || user.role === 'accountant') throw httpError(403, 'Accès en lecture seule');
}

// Violation de contrainte d'unicité Postgres (ex. email déjà utilisé).
export const isUniqueViolation = (e) => e?.code === '23505';
