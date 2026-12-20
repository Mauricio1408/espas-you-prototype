import './trust-stack.css';
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

export type TrustCard = {
  id: string;
  title: string;
  thumb: string;
  shape: 'person' | 'place';
  chip: { label: string; tone: 'red' | 'green' };
  pill: { label: string; value: string };
};

const SLOT_TRANSITION = {
  type: 'spring',
  stiffness: 260,
  damping: 30,
} as const;

const MOUNT_TRANSITION = {
  duration: 0.7,
  ease: [0.32, 0.72, 0, 1],
  delay: 0.15,
} as const;

/**
 * Slots from Figma "Trust Stack" (3214:1183 / 3218:1012) as placed on the Reliability Popup (3264:10709):
 * front card 8px above the deck middle, backs scaled 0.865 with a light blur.
 * Offsets are card-centre to deck-centre.
 */
const BACK_SCALE = 346.17 / 400.29;
const SLOTS = [
  { animate: { y: -8, scale: 1, opacity: 1, filter: 'blur(0px)' }, zIndex: 3 }, // front
  { animate: { y: -78, scale: BACK_SCALE, opacity: 1, filter: 'blur(1px)' }, zIndex: 1 }, // top
  { animate: { y: 78, scale: BACK_SCALE, opacity: 1, filter: 'blur(1px)' }, zIndex: 2 }, // bottom
];

function getSlotStyle(slot: number) {
  return SLOTS[slot] ?? { animate: { ...SLOTS[2].animate, opacity: 0 }, zIndex: 0 };
}

export function TrustStack({
  cards,
  interval = 2000,
  summary,
  className,
}: {
  cards: TrustCard[];
  interval?: number;
  summary: string;
  className?: string;
}) {
  const [front, setFront] = useState(0);
  const reducedMotion = useReducedMotion();
  const count = cards.length;

  useEffect(() => {
    if (reducedMotion || count <= 1) return;

    let timer: number | undefined;

    const start = () => {
      if (timer !== undefined) return;
      if (document.visibilityState !== 'visible') return;
      timer = window.setInterval(() => {
        setFront((prev) => (prev + 1) % count);
      }, interval);
    };

    const stop = () => {
      if (timer !== undefined) {
        window.clearInterval(timer);
        timer = undefined;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        start();
      } else {
        stop();
      }
    };

    start();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      stop();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [count, interval, reducedMotion, front]); // front: a tap restarts the 2s wait

  return (
    <div className={className ? `tstack ${className}` : 'tstack'}>
      <p className="sr-only">{summary}</p>
      <motion.div
        className="tstack__deck"
        aria-hidden="true"
        onClick={() => setFront((prev) => (prev + 1) % count)}
        initial={reducedMotion ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reducedMotion ? { duration: 0 } : MOUNT_TRANSITION}
      >
        {cards.map((card, index) => {
          const slot = count > 0 ? (index - front + count) % count : index;
          const { animate, zIndex } = getSlotStyle(slot);

          return (
            <motion.div
              key={card.id}
              className="tstack__card"
              style={{ zIndex }}
              initial={false}
              animate={animate}
              transition={reducedMotion ? { duration: 0 } : SLOT_TRANSITION}
            >
              <img
                className={`tstack__thumb tstack__thumb--${card.shape}`}
                src={card.thumb}
                alt=""
              />
              <div className="tstack__body">
                <p className="tstack__title">{card.title}</p>
                <div className="tstack__chips">
                  <span className={`tstack__chip tstack__chip--${card.chip.tone}`}>
                    {card.chip.tone === 'green' && <span className="tstack__dot" />}
                    {card.chip.label}
                  </span>
                  <span className={card.pill.label ? 'tstack__pill' : 'tstack__pill tstack__pill--text'}>
                    {card.pill.label && <span className="tstack__pill-label">{card.pill.label}</span>}
                    {card.pill.value}
                  </span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}
