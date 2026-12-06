import { useEffect, useRef, useState } from 'react';
import { reducedMotion } from './motion';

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
