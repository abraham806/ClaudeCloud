import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, tokenStore, type Company, type User } from './api';

interface AuthState {
  user: User | null;
  company: Company | null;
  loading: boolean;
  signIn: (token: string) => Promise<void>;
  signOut: () => void;
  setCompany: (c: Company) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [company, setCompany] = useState<Company | null>(null);
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()));

  // Session existante au chargement de la page.
  useEffect(() => {
    if (!tokenStore.get()) return;
    api.me().then(
      (me) => { setUser(me.user); setCompany(me.company); },
      () => tokenStore.set(null),
    ).finally(() => setLoading(false));
  }, []);

  // Connexion : si la session ne peut pas être ouverte, l'erreur remonte au formulaire.
  const signIn = useCallback(async (token: string) => {
    tokenStore.set(token);
    try {
      const me = await api.me();
      setUser(me.user);
      setCompany(me.company);
    } catch (e) {
      tokenStore.set(null);
      throw e;
    }
  }, []);

  const signOut = useCallback(() => {
    tokenStore.set(null);
    // Brouillons propres à ce compte : rien ne reste pour la personne suivante sur l'appareil.
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('leukflow.invoice-draft')).forEach((k) => localStorage.removeItem(k));
    } catch { /* stockage indisponible */ }
    setUser(null);
    setCompany(null);
  }, []);

  const value = useMemo(() => ({ user, company, loading, signIn, signOut, setCompany }), [user, company, loading, signIn, signOut]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

// oxlint-disable-next-line react/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth hors de AuthProvider');
  return ctx;
}
