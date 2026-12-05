import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { Screen } from '../../components/Chrome';
import { Button } from '../../components/Controls';
import { toast } from '../../components/Feed';
import { costsFor, listingById, peso, ratingsFor, type Listing } from '../../data/mock';
import { juanLedger, MIN_PAYMENTS, scoreHistory, type ScoreResult } from '../../data/score';
import { useNav } from '../../nav/Navigator';
import { useStore, useTenantScore } from '../../state/store';
import { Header } from '../inbox/Inbox';
import '../inbox/inbox.css';
import type { ScreenId } from '../registry';
import './trust.css';

const spring = [0.32, 0.72, 0, 1] as const;

/* ------------------------------------------------------------------ */
/* Shared: score ring, factors, dual rating, cost breakdown            */
/* ------------------------------------------------------------------ */

/** A ring that fills to the score, or a dashed "Building history" ring. */
export function ScoreRing({ result, size = 132 }: { result: ScoreResult; size?: number }) {
  const r = size / 2 - 8;
  const c = 2 * Math.PI * r;
  const scored = result.kind === 'scored';
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} className="ring__track" strokeDasharray={scored ? undefined : '4 6'} />
        {scored && (
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            className="ring__fill"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: c * (1 - result.score / 100) }}
            transition={{ duration: 1.1, ease: spring, delay: 0.15 }}
          />
        )}
      </svg>
      <div className="ring__label">
        {scored ? (
          <>
            <b>{result.score}</b>
            <span>{result.band}</span>
          </>
        ) : (
          <>
            <b className="ring__building">New</b>
            <span>Building history</span>
          </>
        )}
      </div>
    </div>
  );
}

/** What the score is made of — the same list tenants and landlords see. */
export function ScoreFactors({ result, who = 'you' }: { result: ScoreResult; who?: string }) {
  if (result.kind === 'building') {
    return (
      <div className="factors">
        <div className="factor factor--note">
          <b>No score yet, and that’s fine</b>
          <p>
            {who === 'you' ? 'You need' : `${who} needs`} {MIN_PAYMENTS} months of rent on record before a number appears. Until then landlords see “Building history”, never a low score.
          </p>
        </div>
        <Factor title="Rent payments on record" value={`${result.payments} of ${result.needed}`} tone="neutral" sub="Link past receipts or pay through Espas.you" />
        <Factor title="Identity" value="Verified" tone="good" sub="Shown beside the score, not part of it" />
      </div>
    );
  }
  const late = result.lates[0];
  return (
    <div className="factors">
      <Factor title="On-time payments" value={`${result.onTime} of ${result.total}`} tone={result.onTime === result.total ? 'good' : 'ok'} sub={`${Math.round((result.onTime / result.total) * 100)}% of rent paid on or before the due date`} />
      <Factor title="Current streak" value={`${result.streak} months`} tone={result.streak >= 6 ? 'good' : 'ok'} sub="Each on-time month adds a little, up to 12" />
      <Factor
        title="Late payments"
        value={late ? `${result.lates.length} · fading` : 'None'}
        tone={late ? 'ok' : 'good'}
        sub={late ? `${late.month} now counts ${Math.round(late.weight * 100)}% as much as when it happened. Its weight halves every 6 months.` : 'Nothing to fade'}
        meter={late ? late.weight : undefined}
      />
      <Factor title="Income" value="Not in score" tone="neutral" sub="Landlords see it separately, so the score never decides alone" />
    </div>
  );
}

function Factor({ title, value, sub, tone, meter }: { title: string; value: string; sub: string; tone: 'good' | 'ok' | 'neutral'; meter?: number }) {
  return (
    <motion.div className={`factor factor--${tone}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: spring }}>
      <div className="factor__top">
        <span>{title}</span>
        <b>{value}</b>
      </div>
      {meter !== undefined && (
        <div className="factor__meter" aria-hidden>
          <motion.span initial={{ width: '100%' }} animate={{ width: `${meter * 100}%` }} transition={{ duration: 1, ease: spring, delay: 0.3 }} />
        </div>
      )}
      <p>{sub}</p>
    </motion.div>
  );
}

/** Property and Host, rated separately (no blended star average). */
export function DualRating({ listing }: { listing: Listing }) {
  const r = ratingsFor(listing);
  const [open, setOpen] = useState<null | 'property' | 'host'>(null);
  const cols = [
    { key: 'property' as const, label: 'Property', icon: <img src="/figma/icon-home.svg" width={24} height={24} alt="" />, ...r.property },
    { key: 'host' as const, label: listing.landlord.name.split(' ')[0], icon: <img className="dual__avatar" src={listing.landlord.avatar} width={24} height={24} alt="" />, ...r.host },
  ];
  return (
    <div className="dual">
      <div className="dual__cols">
        {cols.map((c) => (
          <button key={c.key} type="button" className={`dual__col ${open === c.key ? 'is-open' : ''}`} onClick={() => setOpen(open === c.key ? null : c.key)} aria-expanded={open === c.key}>
            <span className="dual__who">
              {c.icon}
              <span className="dual__label">{c.label}</span>
            </span>
            <span className="dual__score">
              {c.score.toFixed(2)}
              <img src="/figma/icon-star-yellow-12.svg" width={16} height={16} alt="" />
            </span>
            <span className="dual__hint">{c.reviews} reviews</span>
          </button>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key={open} className="dual__parts" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: spring }}>
            {cols.find((c) => c.key === open)!.parts.map(([k, v]) => (
              <div key={k} className="dual__part">
                <span>{k}</span>
                <span className="dual__bar">
                  <motion.span initial={{ width: 0 }} animate={{ width: `${(v / 5) * 100}%` }} transition={{ duration: 0.5, ease: spring }} />
                </span>
                <b>{v.toFixed(1)}</b>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
      <p className="dual__foot">Rated separately so a great unit and a slow landlord don’t blur into one number</p>
    </div>
  );
}

/** Required cost fields, shown on the listing before anyone has to ask in chat. */
export function CostBreakdown({ listing }: { listing: Listing }) {
  const c = costsFor(listing);
  return (
    <div className="costs">
      <div className="costs__group">
        {c.lines.map((l) => (
          <div key={l.k} className="costs__row">
            <span>{l.k}</span>
            <span>{l.note && !l.v ? <em>{l.note}</em> : peso(l.v)}</span>
          </div>
        ))}
        <div className="costs__row costs__row--total">
          <span>Monthly, all-in</span>
          <b>{peso(c.monthly)}</b>
        </div>
      </div>
      <div className="costs__group">
        {c.upfront.map((l) => (
          <div key={l.k} className="costs__row">
            <span>
              {l.k}
              {l.note && <small> · {l.note}</small>}
            </span>
            <span>{peso(l.v)}</span>
          </div>
        ))}
        <div className="costs__row costs__row--total">
          <span>Due at move-in</span>
          <b>{peso(c.moveIn)}</b>
        </div>
      </div>
      <p className="costs__foot">Every listing has to fill these in before it can be published.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Score details (tenant)                                              */
/* ------------------------------------------------------------------ */

export function ScoreDetails() {
  const nav = useNav<ScreenId>();
  const { state, update } = useStore();
  const result = useTenantScore();
  const history = state.tenant.history === 'skipped' ? [] : scoreHistory(juanLedger, 6);
  return (
    <Screen indicator="grey">
      <div className="scroll inbox trust">
        <div className="inbox__back">
          <motion.button type="button" className="round-icon" onClick={nav.back} whileTap={{ scale: 0.9 }} aria-label="Back">
            <img src="/figma/icon-arrow-left.svg" width={24} height={24} alt="" />
          </motion.button>
        </div>
        <Header title="Reliability Score" sub="Only landlords you apply to can see this" />
        <div className="trust__hero">
          <ScoreRing result={result} />
          <p className="t-b2 c-grey trust__hero-copy">
            {result.kind === 'scored'
              ? 'Built from your rent history. Late payments fade over time, so one bad month never follows you forever.'
              : 'You’re new here, so there’s nothing to score yet. Landlords will see “Building history”, not a low number.'}
          </p>
        </div>

        <h2 className="trust__h2">What goes into it</h2>
        <ScoreFactors result={result} />

        {history.length > 0 && (
          <>
            <h2 className="trust__h2">What changed</h2>
            <div className="timeline">
              {history.map((e, i) => (
                <motion.div key={e.month} className="timeline__row" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.05 }}>
                  <span className={`timeline__delta ${e.delta > 0 ? 'is-up' : e.delta < 0 ? 'is-down' : ''}`}>{e.delta > 0 ? `+${e.delta}` : e.delta || '·'}</span>
                  <span className="timeline__text">
                    <b>{e.month}</b>
                    <small>{e.reason}</small>
                  </span>
                  <span className="timeline__score">{e.score}</span>
                </motion.div>
              ))}
            </div>
          </>
        )}

        <div className="trust__cta">
          {state.tenant.history === 'skipped' ? (
            <Button onClick={() => update((s) => ({ ...s, tenant: { ...s.tenant, history: 'linked' } }))}>Link my rent history</Button>
          ) : (
            <Button variant="secondary" className="btn--outline-light" onClick={() => toast('Disputes go to a person, not the algorithm')}>
              Something looks wrong?
            </Button>
          )}
        </div>
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Rate your stay (tenant, after the lease)                            */
/* ------------------------------------------------------------------ */

const PROPERTY_Q = ['Matched the listing', 'Condition', 'Cleanliness'];
const HOST_Q = ['Responsiveness', 'Repairs', 'Fairness'];

function Stars({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  return (
    <div className="stars" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => (
        <motion.button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={n <= value ? 'is-on' : ''} whileTap={{ scale: 0.8 }} onClick={() => onChange(n)}>
          ★
        </motion.button>
      ))}
    </div>
  );
}

export function RateStay() {
  const nav = useNav<ScreenId>();
  const { state, update } = useStore();
  const l = listingById(state.application.listingId);
  const host = l.landlord.name.split(' ')[0];
  const { property, host: hostR, submitted } = state.review;
  const set = (group: 'property' | 'host', k: string, v: number) => update((s) => ({ ...s, review: { ...s.review, [group]: { ...s.review[group], [k]: v } } }));
  const done = PROPERTY_Q.every((q) => property[q]) && HOST_Q.every((q) => hostR[q]);

  return (
    <Screen indicator="grey">
      <div className="scroll inbox trust">
        <div className="inbox__back">
          <motion.button type="button" className="round-icon" onClick={nav.back} whileTap={{ scale: 0.9 }} aria-label="Back">
            <img src="/figma/icon-arrow-left.svg" width={24} height={24} alt="" />
          </motion.button>
        </div>
        <Header title="Rate your stay" sub={l.title} />
        <div className="blind">
          <b>Double-blind</b>
          <p>
            Reviews publish when you and {host} have both submitted, or after 14 days. Neither of you sees the other’s first.
          </p>
        </div>

        <AnimatePresence mode="wait">
          {submitted ? (
            <motion.div key="sent" className="rate-done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
              <p className="t-h3">Thanks, sealed until {host} submits</p>
              <p className="t-b2 c-grey">Your property and host ratings are stored separately. They’ll publish together on Sept 27 at the latest.</p>
              <Button variant="secondary" className="btn--outline-light" onClick={() => update((s) => ({ ...s, review: { property: {}, host: {}, submitted: false } }))}>
                Reset demo review
              </Button>
            </motion.div>
          ) : (
            <motion.div key="form" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="rate-card">
                <p className="rate-card__head">The property</p>
                <p className="rate-card__hint">Was the place what the listing promised?</p>
                {PROPERTY_Q.map((q) => (
                  <div key={q} className="rate-row">
                    <span>{q}</span>
                    <Stars label={q} value={property[q] ?? 0} onChange={(v) => set('property', q, v)} />
                  </div>
                ))}
              </div>
              <div className="rate-card">
                <p className="rate-card__head">The host · {host}</p>
                <p className="rate-card__hint">How was {host} to rent from? This won’t lower the property’s rating.</p>
                {HOST_Q.map((q) => (
                  <div key={q} className="rate-row">
                    <span>{q}</span>
                    <Stars label={q} value={hostR[q] ?? 0} onChange={(v) => set('host', q, v)} />
                  </div>
                ))}
              </div>
              <div className="trust__cta">
                <Button disabled={!done} onClick={() => update((s) => ({ ...s, review: { ...s.review, submitted: true } }))}>
                  {done ? 'Submit sealed review' : 'Rate all six to submit'}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Screen>
  );
}
