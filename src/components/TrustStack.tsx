import './trust-stack.css';
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { DUR, EASE } from '../lib/motion';

export type TrustCard = {
  id: string;
  title: string;
  thumb: string;
  shape: 'person' | 'place';
  chip: { label: string; tone: 'red' | 'green' | 'grey' };
  pill: { label: string; value: string };
};

/** Hold about 3.2s, then glide for 0.9s. */
const INTERVAL = 4100;
/** When the outgoing card is fully faded, and so free to change layer unseen. */
const CROSS = 0.45;

const SLOT_TRANSITION = {
  duration: DUR.glide,
  ease: EASE,
  opacity: { duration: DUR.glide, times: [0, CROSS, 1], ease: 'easeInOut' },
} as const;

const MOUNT_TRANSITION = { duration: 0.7, ease: EASE, delay: 0.15 } as const;

/**
 * Slots from Figma "Trust Stack" (3214:1183 / 3218:1012) as placed on the Reliability Popup (3264:10709):
 * front card 8px above the deck middle, backs scaled 0.865, darkened and blurred.
 * Offsets are card-centre to deck-centre.
 *
 * Each turn: top glides to the front, the old front fades and returns at the bottom, bottom fades and
 * returns at the top. The two dips differ slightly so Motion sees a new target when a card goes bottom to top.
 */
const BACK_SCALE = 346.17 / 400.29;
const SLOTS = [
  { y: -8, scale: 1, dip: null, zIndex: 3 }, // front
  { y: -78, scale: BACK_SCALE, dip: 0, zIndex: 1 }, // top
  { y: 78, scale: BACK_SCALE, dip: 0.001, zIndex: 2 }, // bottom
];

export function TrustStack({
  cards,
  interval = INTERVAL,
  summary,
  className,
}: {
  cards: TrustCard[];
  interval?: number;
  summary: string;
  className?: string;
}) {
  const [turn, setTurn] = useState(0);
  const [crossed, setCrossed] = useState(0); // last turn whose outgoing card has faded
  const reducedMotion = useReducedMotion();
  const count = cards.length;
  const front = count > 0 ? turn % count : 0;

  useEffect(() => {
    const timer = window.setTimeout(() => setCrossed(turn), DUR.glide * CROSS * 1000);
    return () => window.clearTimeout(timer);
  }, [turn]);

  useEffect(() => {
    if (reducedMotion || count <= 1) return;

    let timer: number | undefined;

    const start = () => {
      if (timer !== undefined) return;
      if (document.visibilityState !== 'visible') return;
      timer = window.setInterval(() => {
        setTurn((prev) => prev + 1);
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
  }, [count, interval, reducedMotion, turn]); // turn: a tap restarts the wait

  return (
    <div className={className ? `tstack ${className}` : 'tstack'}>
      <p className="sr-only">{summary}</p>
      <motion.div
        className="tstack__deck"
        aria-hidden="true"
        onClick={() => setTurn((prev) => prev + 1)}
        initial={reducedMotion ? false : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={reducedMotion ? { duration: 0 } : MOUNT_TRANSITION}
      >
        {cards.map((card, index) => {
          const slot = (index - front + count) % count;
          const { y, scale, dip, zIndex } = SLOTS[Math.min(slot, SLOTS.length - 1)];
          const still = turn === 0 || reducedMotion || dip === null;
          const leaving = !reducedMotion && turn !== crossed && slot === count - 1;

          return (
            <motion.div
              key={card.id}
              className={`tstack__card ${slot === 0 ? '' : 'is-back'}`}
              style={{ zIndex: leaving ? 4 : zIndex }}
              initial={false}
              animate={{ y, scale, opacity: still ? 1 : [null, dip, 1] }}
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
