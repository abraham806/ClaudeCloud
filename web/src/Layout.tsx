import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { api, DEMO } from './api';
import { useAuth } from './auth';
import { initials } from './format';
import { Icon, type IconName } from './icons';
import { ThemeSwitch, ThemeToggle } from './ThemeControls';
import { LogoFull, LogoMark } from './logo';
import { useGithubAutosave } from './demo/autosave';
import { PageFallback } from './components';

const NAV: { section?: string; to: string; label: string; icon: IconName; end?: boolean; badge?: 'missing' | 'beta' }[] = [
  { section: 'Général', to: '/app', label: 'Tableau de bord', icon: 'dashboard', end: true },
  { to: '/app/achats', label: 'Achats', icon: 'receipt' },
  { to: '/app/ventes', label: 'Ventes et devis', icon: 'trending' },
  { to: '/app/facture-beta', label: 'Création facture', icon: 'filePlus', badge: 'beta' },
  { to: '/app/justificatifs', label: 'Justificatifs', icon: 'clip', badge: 'missing' },
  { to: '/app/tiers', label: 'Clients & fournisseurs', icon: 'users' },
  { section: 'Comptabilité', to: '/app/export', label: 'Export comptable', icon: 'sheet' },
  { section: 'Configuration', to: '/app/variables', label: 'Variables', icon: 'sliders' },
  { to: '/app/parametres', label: 'Paramètres', icon: 'settings' },
];

export default function Layout() {
  const { user, company, signOut } = useAuth();
  const location = useLocation();
  const [missing, setMissing] = useState(0);
  // Feuille d'actions et tiroir : ouverts pour une adresse donnée, donc fermés dès qu'on navigue.
  const here = location.pathname + location.search;
  const [sheetAt, setSheetAt] = useState<string | null>(null);
  const [drawerAt, setDrawerAt] = useState<string | null>(null);
  const sheet = sheetAt === here;
  const drawer = drawerAt === here;
  const setSheet = (open: boolean) => setSheetAt(open ? here : null);
  const setDrawer = (open: boolean) => setDrawerAt(open ? here : null);
  const canWrite = user?.role !== 'accountant';

  // Achats sans justificatif : une requête légère (un compteur), pas tout le calcul des statistiques.
  useEffect(() => {
    let stale = false;
    api.listDocuments({ kind: 'purchase', missing: true, limit: 1 }).then((r) => { if (!stale) setMissing(r.total); }, () => {});
    return () => { stale = true; };
  }, [location.pathname]);

  // Échap ferme le tiroir et la feuille d'actions.
  useEffect(() => {
    if (!sheet && !drawer) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSheetAt(null); setDrawerAt(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet, drawer]);

  return (
    <div className="shell">
      <aside className={`sidebar ${drawer ? 'open' : ''}`} aria-label="Menu">
        <Link to="/app" className="brand side-brand" aria-label="LeukFlow — tableau de bord">
          <span className="hide-mobile"><LogoFull height={24} /></span>
          <span className="show-mobile"><LogoMark size={30} /></span>
          <span className="side-company">{company?.name}</span>
        </Link>
        <nav className="nav" aria-label="Navigation principale">
          {NAV.map((n) => (
            <div key={n.to} style={{ display: 'contents' }}>
              {n.section && <span className="eyebrow">{n.section}</span>}
              <NavLink to={n.to} end={n.end}>
                <Icon name={n.icon} />
                {n.label}
                {n.badge === 'missing' && missing > 0 && <span className="pill count">{missing}</span>}
                {n.badge === 'beta' && <span className="pill quote count beta">Bêta</span>}
              </NavLink>
            </div>
          ))}
        </nav>
        {missing > 0 && (
          <Link to="/app/justificatifs" className="closing">
            <strong className="small">Avant l'envoi au comptable</strong>
            <span className="xs muted">{missing} achat{missing > 1 ? 's' : ''} sans justificatif. Ajoutez la photo ou le PDF.</span>
          </Link>
        )}
        <div className="side-foot" style={missing > 0 ? undefined : { marginTop: 'auto' }}>
          <ThemeSwitch />
          <div className="user">
            <span className="avatar">{initials(user?.name || '')}</span>
            <span className="grow" style={{ display: 'flex', flexDirection: 'column' }}>
              <strong>{user?.name}</strong>
              <span className="xs muted">{{ owner: 'Propriétaire', member: 'Collaborateur', accountant: 'Comptable' }[user?.role || 'owner']}</span>
            </span>
            <button className="btn ghost icon" onClick={signOut} aria-label="Se déconnecter" title="Se déconnecter"><Icon name="logout" /></button>
          </div>
        </div>
      </aside>

      {drawer && <div className="drawer-backdrop" onClick={() => setDrawer(false)} />}

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <header className="mobile-top">
          <button className="btn ghost icon" onClick={() => setDrawer(true)} aria-label="Ouvrir le menu"><Icon name="menu" size={20} /></button>
          <Link to="/app" className="brand grow" style={{ padding: 0 }}>
            <LogoMark size={30} />
            <span className="brand-text"><strong>{company?.name}</strong></span>
          </Link>
          <ThemeToggle className="ghost" />
          <Link to="/app/parametres" className="avatar" aria-label="Compte" style={{ textDecoration: 'none' }}>
            {initials(user?.name || '')}
          </Link>
        </header>
        <main className="main">
          {DEMO && <DemoBanner />}
          {/* Transition douce à chaque changement de page. */}
          <div key={location.pathname} className="page-enter">
            <Suspense fallback={<PageFallback />}><Outlet /></Suspense>
          </div>
        </main>
      </div>

      <nav className="tabbar" aria-label="Navigation mobile">
        <NavLink to="/app" end><Icon name="home" size={22} />Accueil</NavLink>
        <NavLink to="/app/pieces"><Icon name="list" size={22} />Pièces</NavLink>
        {canWrite ? (
          <button className="fab" aria-label="Ajouter une pièce" onClick={() => setSheet(true)}><Icon name="plus" size={26} stroke={2.4} /></button>
        ) : <span style={{ width: 58 }} />}
        <NavLink to="/app/export"><Icon name="sheet" size={22} />Export</NavLink>
        <NavLink to="/app/parametres"><Icon name="user" size={22} />Compte</NavLink>
      </nav>

      {sheet && (
        <div className="sheet-backdrop" onClick={() => setSheet(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Nouvelle pièce">
            <div className="between" style={{ marginBottom: 4 }}>
              <h2>Nouvelle pièce</h2>
              <button className="btn ghost icon" onClick={() => setSheet(false)} aria-label="Fermer"><Icon name="x" /></button>
            </div>
            <Link className="primary" to="/app/pieces/nouvelle?kind=purchase&type=receipt&photo=1">
              <span className="ic"><Icon name="camera" size={20} /></span>
              <span className="stack-sm" style={{ gap: 0 }}>Photographier un reçu<span className="xs muted">Achat ou dépense avec justificatif</span></span>
            </Link>
            <Link to="/app/pieces/nouvelle?kind=purchase"><span className="ic"><Icon name="receipt" size={20} /></span>Saisir un achat</Link>
            <Link to="/app/pieces/nouvelle?kind=sale"><span className="ic"><Icon name="filePlus" size={20} /></span>Facturer un client</Link>
            <Link to="/app/pieces/nouvelle?kind=sale&type=receipt"><span className="ic"><Icon name="receipt" size={20} /></span>Faire un reçu de vente</Link>
            <Link to="/app/pieces/nouvelle?kind=sale&type=quote"><span className="ic"><Icon name="file" size={20} /></span>Faire un devis</Link>
          </div>
        </div>
      )}
    </div>
  );
}

// Bandeau de la version de démonstration (GitHub Pages).
function DemoBanner() {
  const { signOut, user } = useAuth();
  useGithubAutosave();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const seed = async () => {
    setBusy(true);
    setError('');
    try {
      await api.seedDemo();
      setBusy(false);
      navigate('/app/pieces', { state: { seeded: Date.now() } });
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  const reset = async () => {
    if (!confirm('Effacer toutes les données de démonstration de ce navigateur ?')) return;
    await api.resetDemo();
    signOut();
  };
  return (
    <div className="between demo-bar">
      <span className="small"><strong>Version de démonstration.</strong> <span className="muted">Vos données sont dans ce navigateur ;</span>{' '}
        <Link to="/app/parametres">sauvegardez-les sur GitHub</Link><span className="muted"> pour les retrouver partout.</span>
        {error && <span className="demo-error"> — {error}</span>}</span>
      {user?.role !== 'accountant' && (
        <span className="row">
          <button className="btn sm dark" disabled={busy} onClick={seed}>{busy ? 'Ajout…' : 'Ajouter des exemples'}</button>
          {user?.role === 'owner' && <button className="btn sm" onClick={reset}>Tout effacer</button>}
        </span>
      )}
    </div>
  );
}
