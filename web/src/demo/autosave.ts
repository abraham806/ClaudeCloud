import { useEffect } from 'react';
import { api } from '../api';
import { autoSave, configured, pushRemote } from './github.js';

let saving: Promise<string> | null = null;

// Envoie toute la base sur GitHub (une seule sauvegarde à la fois).
export async function saveToGithub() {
  saving ??= (async () => {
    try {
      const backup = await api.backupDemo();
      if (!backup.tables.companies?.length) throw new Error('Rien à sauvegarder.');
      const savedAt = await pushRemote(backup);
      await api.markSynced(savedAt);
      window.dispatchEvent(new CustomEvent('leukflow:synced'));
      return savedAt;
    } finally {
      saving = null;
    }
  })();
  return saving;
}

// Sauvegarde automatique : quelques secondes après la dernière modification, et à la fermeture de l'onglet.
export function useGithubAutosave() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      clearTimeout(timer);
      if (autoSave.get() && configured()) saveToGithub().catch((e) => console.warn('Sauvegarde GitHub :', e.message));
    };
    const onChange = () => { clearTimeout(timer); timer = setTimeout(run, 8000); };
    const onHide = () => { if (document.visibilityState === 'hidden' && timer) run(); };
    window.addEventListener('leukflow:changed', onChange);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('leukflow:changed', onChange);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, []);
}
