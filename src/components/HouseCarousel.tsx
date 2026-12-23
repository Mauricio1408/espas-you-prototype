import { useEffect, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import './house-carousel.css';

const HOLD = 3500;
const FADE = 1200; // matches house-carousel.css

/** Cutout houses sharing one frame and ground line, crossfading in place. */
export function HouseCarousel({ images }: { images: string[] }) {
  const [current, setActive] = useState(0);
  const reducedMotion = useReducedMotion();
  const count = images.length;
  const active = reducedMotion ? 0 : current;

  useEffect(() => {
    if (reducedMotion || count <= 1) return;
    let timer: number | undefined;
    let cancelled = false;
    const next = (active + 1) % count;
    // Fetch and decode the next house during the hold, so its fade never starts on a blank frame.
    const img = new Image();
    img.src = images[next];
    const ready = img.decode().catch(() => undefined);

    const start = () => {
      window.clearTimeout(timer);
      if (document.visibilityState !== 'visible') return;
      timer = window.setTimeout(async () => {
        await ready;
        if (!cancelled && document.visibilityState === 'visible') setActive(next);
      }, HOLD + FADE);
    };

    start();
    document.addEventListener('visibilitychange', start);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', start);
    };
  }, [active, count, images, reducedMotion]);

  return (
    <>
      {images.map((src, i) => {
        // Only the leaving, current and next houses are in the page.
        const near = i === active || i === (active + 1) % count || i === (active - 1 + count) % count;
        if (!near || (reducedMotion && i !== 0)) return null;
        return <img key={src} src={src} alt="" className={`house ${i === active ? 'is-active' : ''}`} />;
      })}
    </>
  );
}
