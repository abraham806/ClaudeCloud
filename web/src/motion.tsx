import { useEffect, useRef, useState } from 'react';

// Animations de la plateforme : légères (transform / opacity, accélérées par la carte graphique),
// et désactivées si l'utilisateur a demandé à réduire les animations dans son système.
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Apparition au défilement : tout élément « .reveal » reçoit « .is-in » quand il entre à l'écran,
// et le perd quand il en sort — l'animation se rejoue donc à chaque passage.
export function useRevealObserver() {
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.target.classList.toggle('is-in', e.isIntersecting)),
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 },
    );
    const seen = new WeakSet<Element>();
    const scan = () => document.querySelectorAll('.reveal').forEach((el) => {
      if (seen.has(el)) return;
      seen.add(el);
      io.observe(el);
    });
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, []);
}

// Halo lumineux qui suit la souris sur les cartes « .spot » (ordinateur uniquement).
export function useSpotlight() {
  useEffect(() => {
    if (!window.matchMedia('(hover: hover)').matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      const el = (e.target as Element)?.closest?.('.spot') as HTMLElement | null;
      if (!el) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${e.clientX - r.left}px`);
        el.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
    };
    document.addEventListener('pointermove', onMove, { passive: true });
    return () => { document.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf); };
  }, []);
}

// Progression (0 → 1) d'un élément qui traverse l'écran, pour les effets liés au défilement.
export function useScrollProgress<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // 0 quand le haut de l'élément arrive en bas de l'écran, 1 quand il atteint le tiers supérieur.
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.75)));
      el.style.setProperty('--p', p.toFixed(3));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); cancelAnimationFrame(raf); };
  }, []);
  return ref;
}

// Inclinaison 3D qui suit la souris (ordinateur uniquement).
export function useTilt<T extends HTMLElement>(max = 6) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || !window.matchMedia('(hover: hover)').matches) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty('--rx', `${(-y * max).toFixed(2)}deg`);
        el.style.setProperty('--ry', `${(x * max).toFixed(2)}deg`);
      });
    };
    const onLeave = () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => { el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave); cancelAnimationFrame(raf); };
  }, [max]);
  return ref;
}

// Nombre qui défile jusqu'à sa valeur, à l'arrivée à l'écran et à chaque changement.
export function CountUp({ value, format, duration = 900 }: { value: number; format: (v: number) => string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) { setShown(value); return; }
    let raf = 0;
    const run = () => {
      const start = performance.now();
      const a = from.current;
      const step = (t: number) => {
        const k = Math.min(1, (t - start) / duration);
        const e = 1 - Math.pow(1 - k, 4); // décélération douce
        if (k < 1) {
          setShown(a + (value - a) * e);
          raf = requestAnimationFrame(step);
        } else {
          setShown(value);
          from.current = value;
        }
      };
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(step);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) run();
      else { cancelAnimationFrame(raf); from.current = 0; setShown(0); }
    }, { threshold: 0.3 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [value, duration]);
  return <span ref={ref}>{format(shown === value ? value : Math.round(shown))}</span>;
}

// Titre dont les mots montent un par un (« \n » = retour à la ligne).
export function SplitWords({ text }: { text: string }) {
  let n = 0;
  return (
    <>
      {text.split('\n').map((line, i) => (
        <span key={i} className="word-line">
          {line.split(' ').map((w, j, arr) => (
            <span key={j}>
              <span className="word" style={{ '--w': n++ } as React.CSSProperties}>{w}</span>{j < arr.length - 1 ? ' ' : ''}
            </span>
          ))}
        </span>
      ))}
    </>
  );
}
