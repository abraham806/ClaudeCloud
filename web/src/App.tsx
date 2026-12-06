import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { useRevealObserver, useSpotlight } from './motion';
import { lazy, Suspense } from 'react';
import Layout from './Layout';
import AuthPage from './pages/AuthPage';
import { PageFallback } from './components';

// Chaque page est téléchargée à la première visite : premier affichage plus rapide.
const Landing = lazy(() => import('./pages/Landing'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Documents = lazy(() => import('./pages/Documents'));
const DocumentForm = lazy(() => import('./pages/DocumentForm'));
const DocumentView = lazy(() => import('./pages/DocumentView'));
const Attachments = lazy(() => import('./pages/Attachments'));
const Parties = lazy(() => import('./pages/Parties'));
const ExportPage = lazy(() => import('./pages/ExportPage'));
const Settings = lazy(() => import('./pages/Settings'));
const Variables = lazy(() => import('./pages/Variables'));
const InvoiceBeta = lazy(() => import('./pages/InvoiceBeta'));

export default function App() {
  const { user, loading } = useAuth();
  useRevealObserver();
  useSpotlight();

  if (loading) return <div className="center-screen"><PageFallback /></div>;

  return (
    <Suspense fallback={<div className="center-screen"><PageFallback /></div>}>
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/connexion" element={user ? <Navigate to="/app" replace /> : <AuthPage mode="login" />} />
      <Route path="/inscription" element={user ? <Navigate to="/app" replace /> : <AuthPage mode="register" />} />
      <Route path="/app" element={user ? <Layout /> : <Navigate to="/connexion" replace />}>
        <Route index element={<Dashboard />} />
        <Route path="achats" element={<Documents key="purchase" kind="purchase" />} />
        <Route path="ventes" element={<Documents key="sale" kind="sale" />} />
        <Route path="pieces" element={<Documents key="all" />} />
        <Route path="pieces/nouvelle" element={<DocumentForm />} />
        <Route path="pieces/:id" element={<DocumentView />} />
        <Route path="pieces/:id/modifier" element={<DocumentForm />} />
        <Route path="justificatifs" element={<Attachments />} />
        <Route path="tiers" element={<Parties />} />
        <Route path="export" element={<ExportPage />} />
        <Route path="variables" element={<Variables />} />
        <Route path="facture-beta" element={<InvoiceBeta />} />
        <Route path="parametres" element={<Settings />} />
        <Route path="*" element={<Navigate to="/app" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}
