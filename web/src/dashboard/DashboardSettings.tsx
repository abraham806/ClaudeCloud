import { useEffect, useState } from 'react';
import { api, type DashboardConfig } from '../api';
import { useAuth } from '../auth';
import { useFields } from '../fields';
import { Icon } from '../icons';
import { MODULES, resolveModules } from './modules';

// Paramètres → Tableau de bord : modules affichés, ordre et réglages.
export function DashboardSettings() {
  const { company, setCompany, user } = useAuth();
  const isOwner = user?.role === 'owner';
  const selects = useFields().filter((f) => f.field_type === 'select' && f.applies_to !== 'purchase');
  const [mods, setMods] = useState(() => resolveModules(company?.dashboard));
  const [goal, setGoal] = useState(String(company?.dashboard?.options?.goal_amount || ''));
  const [fieldId, setFieldId] = useState<number | ''>(company?.dashboard?.options?.field_id || '');
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({});
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => { setMsg({}); }, [mods, goal, fieldId]);

  const change = (fn: () => void) => { fn(); setDirty(true); };
  const toggle = (id: string) => change(() => setMods((x) => x.map((m) => (m.id === id ? { ...m, visible: !m.visible } : m))));
  const move = (i: number, d: -1 | 1) => change(() => setMods((x) => {
    const n = [...x];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    return n;
  }));

  async function save() {
    setBusy(true);
    try {
      const config: DashboardConfig = {
        modules: mods.map((m) => ({ id: m.id, visible: m.visible })),
        options: { goal_amount: Number(goal.replace(/\s/g, '').replace(',', '.')) || null, field_id: fieldId || null },
      };
      setCompany(await api.saveDashboard(config));
      setDirty(false);
      setMsg({ ok: 'Tableau de bord enregistré.' });
    } catch (e) {
      setMsg({ err: (e as Error).message });
    }
    setBusy(false);
  }

  const visible = mods.filter((m) => m.visible).length;

  return (
    <section className="card stack" id="tableau-de-bord">
      <div className="between" style={{ alignItems: 'flex-start' }}>
        <div className="stack-sm" style={{ gap: 2 }}>
          <h2>Tableau de bord</h2>
          <span className="small muted">
            Choisissez les modules affichés sur l’accueil et leur ordre. {visible} module{visible > 1 ? 's' : ''} affiché{visible > 1 ? 's' : ''} sur {MODULES.length}.
          </span>
        </div>
        {isOwner && (
          <div className="row">
            <button className="btn" disabled={busy} onClick={() => change(() => { setMods(resolveModules(null)); setGoal(''); setFieldId(''); })}>Par défaut</button>
            <button className="btn dark" disabled={busy || !dirty} onClick={save}><Icon name="check" />{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
          </div>
        )}
      </div>
      {!isOwner && <p className="small note">Seul le propriétaire du compte peut modifier le tableau de bord.</p>}

      <div className="mod-list">
        {mods.map((m, i) => (
          <div key={m.id} className={`mod-item ${m.visible ? '' : 'off'}`}>
            <span className="mod-ic"><Icon name={m.icon} size={16} /></span>
            <span className="grow stack-sm mod-text" style={{ gap: 2 }}>
              <strong className="small">{m.label} {m.isNew && <span className="pill mint">Nouveau</span>}</strong>
              <span className="xs muted">{m.description}</span>
            </span>
            {isOwner && (
              <span className="row" style={{ gap: 2, flexWrap: 'nowrap' }}>
                <button className="btn ghost sm icon" aria-label={`Monter ${m.label}`} disabled={i === 0} onClick={() => move(i, -1)}><Icon name="arrowUp" /></button>
                <button className="btn ghost sm icon" aria-label={`Descendre ${m.label}`} disabled={i === mods.length - 1} onClick={() => move(i, 1)}><Icon name="arrowDown" /></button>
                <button type="button" role="switch" aria-checked={m.visible} aria-label={`Afficher ${m.label}`}
                  className={`switch ${m.visible ? 'on' : ''}`} onClick={() => toggle(m.id)} />
              </span>
            )}
          </div>
        ))}
      </div>

      {isOwner && (
        <div className="grid-form">
          <label className="field">Objectif de ventes (module « Objectif de ventes »)
            <input className="num" inputMode="decimal" placeholder="Ex. 2 000 000" value={goal} onChange={(e) => change(() => setGoal(e.target.value))} />
            <span className="xs muted" style={{ fontWeight: 400 }}>Montant TTC à atteindre sur la période choisie sur l’accueil (mois, trimestre ou année).</span>
          </label>
          <label className="field">Variable du module « Ventes par variable »
            <select value={fieldId} onChange={(e) => change(() => setFieldId(e.target.value ? Number(e.target.value) : ''))} disabled={!selects.length}>
              <option value="">{selects.length ? 'Première liste de choix' : 'Aucune variable « Liste de choix »'}</option>
              {selects.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </label>
        </div>
      )}
      {msg.ok && <p className="success">{msg.ok}</p>}
      {msg.err && <p className="error">{msg.err}</p>}
    </section>
  );
}
