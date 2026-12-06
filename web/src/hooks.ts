import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './auth';
import { money } from './format';

// Chargement de données : une réponse arrivée en retard (après un nouveau filtre) est ignorée,
// et `data` reste null tant que rien n'est chargé (on affiche alors un squelette, pas un état vide).
export function useAsync<T>(load: () => Promise<T>, deps: DependencyList, { delay = 0 } = {}) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [nonce, setNonce] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;

  useEffect(() => {
    let stale = false;
    setLoading(true);
    const t = setTimeout(() => {
      loadRef.current().then(
        (d) => { if (!stale) { setData(d); setError(''); setLoading(false); } },
        (e: Error) => { if (!stale) { setError(e.message); setLoading(false); } },
      );
    }, delay);
    return () => { stale = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce, delay]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data, error, loading, reload, setData };
}

// Droits de l'utilisateur connecté.
export function usePermissions() {
  const { user } = useAuth();
  return { isOwner: user?.role === 'owner', canWrite: !!user && user.role !== 'accountant' };
}

// Montant dans la devise de l'entreprise.
export function useMoney() {
  const { company } = useAuth();
  const cur = company?.currency || 'XOF';
  return useCallback((v: number) => money(v, cur), [cur]);
}

// Retour : page précédente de l'application, ou page de repli si l'on est arrivé directement (lien, nouvel onglet).
export function useBack(fallback: string) {
  const navigate = useNavigate();
  const { key } = useLocation();
  return useCallback(() => (key === 'default' ? navigate(fallback) : navigate(-1)), [key, navigate, fallback]);
}
