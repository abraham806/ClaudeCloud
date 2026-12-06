import { Icon } from './icons';
import { setTheme, useTheme, type ThemeChoice } from './theme';

// Bouton rond-carré qui bascule entre clair et sombre.
export function ThemeToggle({ className = '' }: { className?: string }) {
  const { dark } = useTheme();
  return (
    <button
      type="button" className={`btn icon theme-btn ${className}`}
      onClick={(e) => setTheme(dark ? 'light' : 'dark', { x: e.clientX, y: e.clientY })}
      aria-label={dark ? 'Passer en mode clair' : 'Passer en mode sombre'} title={dark ? 'Mode clair' : 'Mode sombre'}
    >
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}

// Sélecteur à trois choix (Paramètres et menu latéral).
export function ThemeSwitch() {
  const { choice } = useTheme();
  const opts: [ThemeChoice, string, 'sun' | 'moon' | 'monitor'][] = [['light', 'Clair', 'sun'], ['dark', 'Sombre', 'moon'], ['system', 'Système', 'monitor']];
  return (
    <div className="seg theme-switch" role="radiogroup" aria-label="Thème">
      {opts.map(([v, l, i]) => (
        <button key={v} type="button" role="radio" aria-checked={choice === v} className={choice === v ? 'on' : ''} onClick={(e) => setTheme(v, { x: e.clientX, y: e.clientY })} title={l}>
          <Icon name={i} size={14} /><span>{l}</span>
        </button>
      ))}
    </div>
  );
}
