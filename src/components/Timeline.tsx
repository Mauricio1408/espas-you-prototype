import { motion } from 'motion/react';

export type TimelineStep = { title: string; sub: string; state: 'done' | 'current' | 'todo' };

/** `Timeline`: what happened, what is happening, what comes next. Styles live in apply.css. */
export function Timeline({ steps }: { steps: readonly TimelineStep[] }) {
  return (
    <ol className="timeline">
      {steps.map((s, i) => (
        <li key={s.title} className={`timeline__row is-${s.state}`} aria-current={s.state === 'current' ? 'step' : undefined}>
          <span className="timeline__dot">
            {s.state === 'done' && (
              <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden>
                <path d="M2 6.3 4.9 9 10 3.2" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </span>
          {i < steps.length - 1 && <motion.span className="timeline__line" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay: 0.8 + i * 0.3, duration: 0.4 }} />}
          <div className="timeline__text">
            <p className="t-b1-semibold">{s.title}</p>
            <p className="timeline__sub">{s.sub}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
