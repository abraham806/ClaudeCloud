import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, type CustomField, type Doc } from '../api';
import { packRows, resolveModules, type ModuleDef } from '../dashboard/modules';
import { useFields } from '../fields';
import { useAuth } from '../auth';
import { StatusPill } from '../components';
import { TYPE_LABEL, KIND_LABEL, initials, isoOf, money, monthShort, shortDate, signedMoney } from '../format';
import { Icon } from '../icons';
import { CountUp } from '../MotionText';
import { useAsync } from '../hooks';
import { PRESETS, type Period } from '../period';

const RANGES: { label: string; get: () => Period }[] = [
  { label: 'Mois', get: PRESETS[0].get },
  { label: 'Trimestre', get: () => {
    const d = new Date();
    const q = Math.floor(d.getMonth() / 3) * 3;
    return { from: isoOf(new Date(d.getFullYear(), q, 1)), to: isoOf(new Date(d.getFullYear(), q + 3, 0)) };
  } },
  { label: 'Année', get: PRESETS[2].get },
];

// Les 12 derniers mois (AAAA-MM), du plus ancien au mois en cours.
function lastMonths() {
  const d = new Date();
  return Array.from({ length: 12 }, (_, i) => isoOf(new Date(d.getFullYear(), d.getMonth() - 11 + i, 1)).slice(0, 7));
}

// 12 derniers mois pour le graphique, quelle que soit la période choisie.
const last12 = () => {
  const d = new Date();
  return { from: isoOf(new Date(d.getFullYear(), d.getMonth() - 11, 1)), to: isoOf(new Date(d.getFullYear(), d.getMonth() + 1, 0)) };
};

export default function Dashboard() {
  const { user, company } = useAuth();
  const navigate = useNavigate();
  const cur = company?.currency || 'XOF';
  const [range, setRange] = useState(0);
  const [over, setOver] = useState(false);
  const canWrite = user?.role !== 'accountant';
  const fields = useFields();
  const modules = resolveModules(company?.dashboard).filter((m) => m.visible);
  // Nombre de colonnes selon la largeur réellement disponible (pas seulement l'écran).
  const gridRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(3);
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => {
      const w = e.contentRect.width;
      setCols(w >= 900 ? 3 : w >= 560 ? 2 : 1);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const periodLabel = RANGES[range].label === 'Mois' ? 'Ce mois-ci' : RANGES[range].label === 'Année' ? 'Cette année' : 'Ce trimestre';

  // Période choisie (une réponse dépassée par un nouveau choix est ignorée), 12 derniers mois et dernières pièces.
  const { data: stats, error } = useAsync(() => {
    const p = RANGES[range].get();
    return api.stats(p.from, p.to);
  }, [range]);
  const { data: year } = useAsync(() => {
    const p = last12();
    return api.stats(p.from, p.to);
  }, []);
  const { data: recentPage } = useAsync(() => api.listDocuments({ limit: 8 }), []);
  const recent: Doc[] = recentPage?.items || [];
  const dropInput = useRef<HTMLInputElement>(null);

  const fmt = (v: number) => money(v, cur);
  const months = useMemo(() => lastMonths().map((m) => {
    const row = year?.monthly.find((x) => x.month === m);
    return { m, sales: row?.sales || 0, purchases: row?.purchases || 0 };
  }), [year]);
  const max = Math.max(1, ...months.flatMap((m) => [m.sales, m.purchases]));

  const onDrop = (files: File[]) => {
    if (files.length) navigate('/app/pieces/nouvelle?kind=purchase', { state: { files } });
  };

  // Modules qui affichent des données : squelette tant qu'elles ne sont pas arrivées (jamais un faux « tout va bien »).
  const NEEDS: Record<string, boolean> = { quick: true, dropzone: true };
  const ready = (id: string) => NEEDS[id] || (id === 'chart' ? !!year : id === 'recent' ? !!recentPage : !!stats);

  const render = (m: ModuleDef) => {
    if (!ready(m.id)) return <SkeletonCard tall={m.id === 'chart' || m.id === 'recent'} wide={m.id === 'kpis'} />;
    switch (m.id) {
      case 'kpis': return (
        <section className="kpis">
          <div className="card kpi"><span className="small muted">Ventes TTC</span><strong className="value num"><CountUp value={stats?.sales.total_ttc || 0} format={fmt} /></strong><span className="xs muted">{stats?.sales.count || 0} facture(s) et reçu(s)</span></div>
          <div className="card kpi"><span className="small muted">Dépenses TTC</span><strong className="value num"><CountUp value={stats?.purchases.total_ttc || 0} format={fmt} /></strong><span className="xs muted">{stats?.purchases.count || 0} achat(s)</span></div>
          <div className="card kpi hero glow"><span className="small muted">Solde</span><strong className="value num"><CountUp value={stats?.balance || 0} format={fmt} /></strong><span className="xs muted">Ventes − dépenses</span></div>
          <div className="card kpi"><span className="small muted">TVA nette à reverser</span><strong className="value num"><CountUp value={stats?.vat_due || 0} format={fmt} /></strong><span className="xs muted">Collectée − déductible</span></div>
        </section>
      );
      case 'quick': return canWrite ? (
        <section className="quick-row">
          {[
            { to: '/app/pieces/nouvelle?kind=purchase&type=receipt&photo=1', icon: 'camera' as const, label: 'Scanner un reçu', dark: true },
            { to: '/app/pieces/nouvelle?kind=purchase', icon: 'receipt' as const, label: 'Nouvel achat' },
            { to: '/app/facture-beta', icon: 'filePlus' as const, label: 'Facturer' },
            { to: '/app/export', icon: 'download' as const, label: 'Export du mois' },
          ].map((a) => (
            <Link key={a.label} to={a.to} className="quick-link">
              <span className={`quick ${a.dark ? 'dark' : ''}`}><Icon name={a.icon} size={22} /></span>
              {a.label}
            </Link>
          ))}
        </section>
      ) : null;
      case 'goal': {
        const goal = company?.dashboard?.options?.goal_amount || 0;
        const done = stats?.sales.total_ttc || 0;
        const pct = goal ? Math.min(100, Math.round((done / goal) * 100)) : 0;
        return (
          <div className="card stack-sm goal">
            <div className="between">
              <div className="stack-sm" style={{ gap: 2 }}><h2>Objectif de ventes</h2><span className="small muted">{periodLabel}</span></div>
              {goal > 0 && <strong className="num goal-pct"><CountUp value={pct} format={(v) => `${v} %`} /></strong>}
            </div>
            {goal > 0 ? (
              <>
                <div className="progress big"><div style={{ width: `${pct}%` }} /></div>
                <div className="between small"><span className="num">{fmt(done)} réalisés</span><span className="muted num">objectif {fmt(goal)}{done < goal ? ` · reste ${fmt(goal - done)}` : ' · atteint 🎉'}</span></div>
              </>
            ) : <Empty>Fixez votre objectif dans <Link to="/app/parametres#tableau-de-bord">Paramètres → Tableau de bord</Link>.</Empty>}
          </div>
        );
      }
      case 'chart': return (
        <div className="card stack">
          <div className="between" style={{ alignItems: 'flex-start' }}>
            <div className="stack-sm" style={{ gap: 2 }}><h2>Ventes et dépenses</h2><span className="small muted">12 derniers mois, TTC</span></div>
            <div className="legend"><span><i className="s" />Ventes</span><span><i className="p" />Dépenses</span></div>
          </div>
          <div>
            <div className="chart" role="img" aria-label="Graphique des ventes et dépenses par mois">
              {months.map((mo, i) => (
                <div className="col" key={mo.m} style={{ '--i': i } as React.CSSProperties} title={`${monthShort(mo.m)} — ventes ${fmt(mo.sales)}, dépenses ${fmt(mo.purchases)}`}>
                  <div className="bar s" style={{ height: `${(mo.sales / max) * 100}%` }} />
                  <div className="bar p" style={{ height: `${(mo.purchases / max) * 100}%` }} />
                </div>
              ))}
            </div>
            <div className="chart-labels" style={{ marginTop: 6 }}>{months.map((mo) => <span key={mo.m}>{monthShort(mo.m)}</span>)}</div>
          </div>
        </div>
      );
      case 'categories': return (
        <Ranking title="Dépenses par catégorie" sub={periodLabel} empty="Aucune dépense sur la période."
          rows={(stats?.by_category || []).slice(0, 7).map((c) => ({ key: c.category, label: c.category, value: c.total, text: fmt(c.total) }))} />
      );
      case 'top_products': return (
        <Ranking title="Meilleures ventes" sub={`${periodLabel} · chiffre d’affaires HT`} empty="Aucune vente sur la période." accent
          rows={(stats?.top_products || []).slice(0, 6).map((p) => ({ key: p.name, label: p.name, value: p.total, text: fmt(p.total), hint: `${fmtQty(p.quantity)} vendu${p.quantity > 1 ? 's' : ''}` }))} />
      );
      case 'trending': return (
        <div className="card stack">
          <div className="stack-sm" style={{ gap: 2 }}><h2>Produits en forte hausse</h2><span className="small muted">{periodLabel} vs période précédente</span></div>
          {!stats?.trending.length ? <Empty>Rien de notable pour l’instant.</Empty> : (
            <div className="stack-sm" style={{ gap: 0 }}>
              {stats.trending.map((t) => (
                <div key={t.name} className="list-row">
                  <span className="grow stack-sm" style={{ gap: 0 }}><span className="small strong ellipsis">{t.name}</span><span className="xs muted num">{fmt(t.previous)} → {fmt(t.current)}</span></span>
                  <span className={`pill ${t.growth === null ? 'quote' : 'paid'}`}>{t.growth === null ? 'Nouveau' : `+${t.growth} %`}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      );
      case 'receivables': return (
        <div className="card stack">
          <div className="between"><div className="stack-sm" style={{ gap: 2 }}><h2>À encaisser</h2><span className="small muted">Factures clients non payées</span></div><Link to="/app/ventes" className="small">Tout voir →</Link></div>
          {!stats?.receivables.length ? <Empty>Toutes vos factures sont payées.</Empty> : (
            <div className="stack-sm" style={{ gap: 0 }}>
              {stats.receivables.map((r) => (
                <Link key={r.id} to={`/app/pieces/${r.id}`} className="list-row link-row">
                  <span className="grow stack-sm" style={{ gap: 0 }}><span className="small strong ellipsis">{r.party_name}</span><span className="xs muted">{r.number || '—'} · {r.due_date ? `échéance ${shortDate(r.due_date)}` : shortDate(r.date)}</span></span>
                  <span className="stack-sm right" style={{ gap: 2 }}><span className="num small strong">{fmt(r.total_ttc)}</span>{r.overdue && <span className="pill late">En retard</span>}</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      );
      case 'top_clients': return (
        <Ranking title="Meilleurs clients" sub={`${periodLabel} · TTC`} empty="Aucune vente sur la période." accent
          rows={(stats?.top_clients || []).map((c) => ({ key: c.name, label: c.name, value: c.total, text: fmt(c.total), hint: `${c.count} pièce${c.count > 1 ? 's' : ''}` }))} />
      );
      case 'top_suppliers': return (
        <Ranking title="Principaux fournisseurs" sub={`${periodLabel} · TTC`} empty="Aucun achat sur la période."
          rows={(stats?.top_suppliers || []).map((c) => ({ key: c.name, label: c.name, value: c.total, text: fmt(c.total), hint: `${c.count} achat${c.count > 1 ? 's' : ''}` }))} />
      );
      case 'payments': return (
        <Ranking title="Encaissements par mode de paiement" sub={`${periodLabel} · TTC`} empty="Aucune vente sur la période." accent
          rows={(stats?.by_payment || []).map((p) => ({ key: p.method, label: p.method, value: p.total, text: fmt(p.total), hint: `${p.count} vente${p.count > 1 ? 's' : ''}` }))} />
      );
      case 'activity': return (
        <div className="card stack">
          <div className="stack-sm" style={{ gap: 2 }}><h2>Activité commerciale</h2><span className="small muted">{periodLabel}</span></div>
          <div className="mini-kpis">
            <div><span className="xs muted">Ventes</span><strong className="num"><CountUp value={stats?.activity.sales_count ?? 0} format={String} /></strong></div>
            <div><span className="xs muted">Panier moyen</span><strong className="num"><CountUp value={stats?.activity.average || 0} format={fmt} /></strong></div>
            <div><span className="xs muted">Clients différents</span><strong className="num"><CountUp value={stats?.activity.clients ?? 0} format={String} /></strong></div>
          </div>
        </div>
      );
      case 'by_field': {
        const selects = fields.filter((f: CustomField) => f.field_type === 'select' && f.applies_to !== 'purchase');
        const field = selects.find((f) => f.id === company?.dashboard?.options?.field_id) || selects[0];
        return field ? (
          <Ranking title={`Ventes par ${field.label.toLowerCase()}`} sub={`${periodLabel} · TTC`} empty="Aucune vente renseignée sur la période." accent
            rows={(stats?.by_field || []).filter((r) => r.field_id === field.id).map((r) => ({ key: r.value, label: r.value, value: r.total, text: fmt(r.total), hint: `${r.count} vente${r.count > 1 ? 's' : ''}` }))} />
        ) : (
          <div className="card stack"><h2>Ventes par variable</h2>
            <Empty>Créez une variable « Liste de choix » pour vos ventes (ex. type de client) dans <Link to="/app/variables">Variables</Link>.</Empty></div>
        );
      }
      case 'recent': return (
        <div className="card flush">
          <div className="card-head"><h2>Dernières pièces</h2><Link to="/app/pieces" className="small">Tout voir →</Link></div>
          {recent.length === 0 ? (
            <div className="empty">
              <p>Aucune pièce pour l'instant.</p>
              {canWrite && <p className="small" style={{ marginTop: 8 }}><Link to="/app/pieces/nouvelle?kind=purchase">Saisissez votre premier achat</Link> ou <Link to="/app/pieces/nouvelle?kind=sale">votre première facture</Link>.</p>}
            </div>
          ) : (
            <>
              <div className="table-wrap table-desktop">
                <table className="table">
                  <thead><tr><th>Date</th><th>N°</th><th>Tiers</th><th>Type</th><th>Statut</th><th className="r">Montant TTC</th></tr></thead>
                  <tbody>
                    {recent.map((d) => (
                      <tr key={d.id} className="click" onClick={() => navigate(`/app/pieces/${d.id}`)}>
                        <td className="num muted">{shortDate(d.date)}</td>
                        <td className="num">{d.number || '—'}</td>
                        <td><div className="stack-sm" style={{ gap: 0 }}><span style={{ fontWeight: 500 }}>{d.party_name}</span><span className="xs muted">{d.category || ''}</span></div></td>
                        <td className="muted">{KIND_LABEL[d.kind]} · {TYPE_LABEL[d.doc_type]}</td>
                        <td><StatusPill doc={d} /></td>
                        <td className="r num strong">{signedMoney(d.total_ttc, d.kind, cur)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mlist" style={{ padding: '0 16px 8px' }}>
                {recent.slice(0, 5).map((d) => (
                  <Link key={d.id} to={`/app/pieces/${d.id}`} className="mitem">
                    <span className={`avatar square ${d.kind === 'sale' ? 'ink' : ''}`}>{initials(d.party_name)}</span>
                    <span className="t"><span>{d.party_name}</span><span className="xs muted">{d.category || TYPE_LABEL[d.doc_type]} · {shortDate(d.date)}</span></span>
                    <span className={`num small ${d.kind === 'sale' ? 'strong' : ''}`}>{signedMoney(d.total_ttc, d.kind, cur)}</span>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      );
      case 'todo': return (
        <div className="card stack-sm" style={{ gap: 10 }}>
          <h2>À traiter</h2>
          <Link className="todo" to="/app/justificatifs">
            <span className={`pill ${stats?.todo.missing_attachments ? 'unpaid' : 'paid'}`}>{stats?.todo.missing_attachments ?? 0}</span>
            <span className="stack-sm small" style={{ gap: 2 }}><strong>Achats sans justificatif</strong><span className="muted">Ajoutez la photo ou le PDF</span></span>
          </Link>
          <Link className="todo" to="/app/ventes?overdue=1">
            <span className={`pill ${stats?.todo.overdue_count ? 'late' : 'paid'}`}>{stats?.todo.overdue_count ?? 0}</span>
            <span className="stack-sm small" style={{ gap: 2 }}><strong>Factures clients en retard</strong><span className="muted">{fmt(stats?.todo.overdue_amount || 0)} à relancer</span></span>
          </Link>
          <Link className="todo" to="/app/export">
            <span className="pill soft"><Icon name="sheet" size={13} /></span>
            <span className="stack-sm small" style={{ gap: 2 }}><strong>Export du mois</strong><span className="muted">Fichier Excel pour le comptable</span></span>
          </Link>
        </div>
      );
      case 'dropzone': return canWrite ? (
        <label
          className={`dropzone ${over ? 'over' : ''}`}
          tabIndex={0}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dropInput.current?.click(); } }}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); onDrop(Array.from(e.dataTransfer.files)); }}
        >
          <Icon name="upload" size={22} />
          <strong className="small">Déposez un justificatif</strong>
          <span className="xs muted">PDF ou photo : un nouvel achat est créé avec le fichier joint</span>
          <input ref={dropInput} type="file" hidden multiple accept="application/pdf,image/*" onChange={(e) => onDrop(Array.from(e.target.files || []))} />
        </label>
      ) : null;
      default: return null;
    }
  };

  return (
    <>
      <header className="page-head">
        <div>
          <p className="sub">Bonjour {user?.name.split(' ')[0]}</p>
          <h1>Tableau de bord</h1>
        </div>
        <div className="row">
          <div className="seg" role="group" aria-label="Période">
            {RANGES.map((r, i) => <button aria-pressed={range === i} key={r.label} className={range === i ? 'on' : ''} onClick={() => setRange(i)}>{r.label}</button>)}
          </div>
          {user?.role === 'owner' && <Link className="btn" to="/app/parametres#tableau-de-bord" title="Choisir les modules affichés"><Icon name="sliders" /><span className="hide-mobile">Personnaliser</span></Link>}
          {canWrite && <Link className="btn dark hide-mobile" to="/app/facture-beta"><Icon name="plus" />Nouvelle facture</Link>}
        </div>
      </header>

      {error && <p className="error">{error}</p>}

      <div className="dash" ref={gridRef}>
        {packRows(
          // Seulement les modules qui affichent quelque chose (le dépôt de fichier n'a pas de sens sur téléphone).
          modules
            .filter((m) => !(m.id === 'dropzone' && cols === 1))
            .map((m) => ({ m, el: render(m) }))
            .filter((x) => x.el),
          (x) => x.m,
          cols,
        ).map((row, r) => (
          <div key={row.map((c) => c.items.map((x) => x.m.id).join('+')).join('-')} className="dash-row"
            style={{ gridTemplateColumns: row.map((c) => `minmax(0, ${c.span}fr)`).join(' ') }}>
            {row.map((c, ci) => (
              <div key={c.items[0].m.id} className={`dash-cell ${c.items.length > 1 ? 'stacked' : ''}`}>
                {c.items.map((x, k) => (
                  <div key={x.m.id} className={`dash-slot reveal ${x.m.id === 'kpis' || x.m.id === 'quick' ? '' : 'spot'}`}
                    style={{ '--i': Math.min(r, 2) + ci + k } as React.CSSProperties}>{x.el}</div>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
      {modules.length === 0 && (
        <div className="card empty">Aucun module affiché. <Link to="/app/parametres#tableau-de-bord">Choisir des modules</Link></div>
      )}
    </>
  );
}

const fmtQty = (q: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(q).replace(/[\u202f\u00a0]/g, ' ');

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="small muted">{children}</p>;
}

// Classement avec barres (catégories, produits, clients, modes de paiement…).
function Ranking({ title, sub, rows, empty, accent }: {
  title: string; sub: string; empty: string; accent?: boolean;
  rows: { key: string; label: string; value: number; text: string; hint?: string }[];
}) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="card stack">
      <div className="stack-sm" style={{ gap: 2 }}><h2>{title}</h2><span className="small muted">{sub}</span></div>
      {rows.length === 0 && <Empty>{empty}</Empty>}
      {rows.map((r, i) => (
        <div key={r.key} className="stack-sm" style={{ gap: 6, '--b': i } as React.CSSProperties}>
          <div className="between small" style={{ flexWrap: 'nowrap' }}>
            <span className="ellipsis">{r.label}{r.hint && <span className="xs muted"> · {r.hint}</span>}</span>
            <span className="num muted nowrap">{r.text}</span>
          </div>
          <div className={`hbar ${accent ? 'accent' : ''}`}><div style={{ width: `${(r.value / top) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

// Carte grise animée pendant le chargement d'un module.
function SkeletonCard({ tall, wide }: { tall?: boolean; wide?: boolean }) {
  return (
    <div className={`card stack skeleton-card ${tall ? 'tall' : ''} ${wide ? 'wide' : ''}`} aria-hidden="true">
      <span className="skeleton w40" /><span className="skeleton w25" />
      <span className="skeleton" /><span className="skeleton w70" /><span className="skeleton w55" />
    </div>
  );
}
