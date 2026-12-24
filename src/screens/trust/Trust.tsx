import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { MapPin } from 'react-feather';
import { Screen } from '../../components/Chrome';
import { IconLabel } from '../../components/Icon3D';
import { BackButton, Button, CommentField, RovingGroup, TextAction } from '../../components/Controls';
import { toast } from '../../components/Feed';
import { stayDates } from '../../data/lease';
import { costsFor, listingById, peso, ratingsFor, type Listing } from '../../data/mock';
import { juanLedger, MIN_PAYMENTS, scoreHistory, type ScoreResult } from '../../data/score';
import { useNav, useParams } from '../../nav/Navigator';
import { applicationFor, useStore, useTenantScore } from '../../state/store';
import { Header } from '../inbox/Inbox';
import '../inbox/inbox.css';
import type { ScreenId } from '../registry';
import './trust.css';

const spring = [0.32, 0.72, 0, 1] as const;

/* ------------------------------------------------------------------ */
/* Shared: score ring, factors, dual rating, cost breakdown            */
/* ------------------------------------------------------------------ */

/** A ring that fills to the score, or an empty track while history builds. `Trust / Score Ring` */
export function ScoreRing({ result, size = 132 }: { result: ScoreResult; size?: number }) {
  const r = size / 2 - 5; // 10px stroke, flush with the box
  const c = 2 * Math.PI * r;
  const scored = result.kind === 'scored';
  return (
    <div className={`ring ${size < 110 ? 'ring--compact' : ''}`} style={{ width: size, height: size }} role="img" aria-label={scored ? `Reliability score ${result.score}, ${result.band}` : 'No score yet, building history'}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} className="ring__track" />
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
            <b>—</b>
            <span>Building</span>
          </>
        )}
      </div>
    </div>
  );
}

/** What the score is made of — the same list tenants and landlords see. */
export function ScoreFactors({ result, who = 'you' }: { result: ScoreResult; who?: string }) {
  if (result.kind === 'building') {
    const left = result.needed - result.payments;
    return (
      <div className="factors">
        <div className="factor factor--note">
          <b>No score yet, and that’s fine</b>
          <p>
            {who === 'you' ? 'You need' : `${who} needs`} {MIN_PAYMENTS} rent payments on record before we show a number. Until then, landlords see “Building history”, never a zero.
          </p>
        </div>
        <Factor title="Payments on record" value={`${result.payments} of ${result.needed}`} tone="neutral" sub={`${['No', 'One', 'Two', 'Three'][left] ?? left} more on-time ${left === 1 ? 'month' : 'months'} and ${who === 'you' ? 'your' : 'the'} score appears`} />
        <Factor title="Identity" value="Verified" tone="good" sub="Shown beside the score, not part of it" />
      </div>
    );
  }
  const late = result.lates[0];
  return (
    <div className="factors">
      <Factor title="On-time payments" value={`${result.onTime} of ${result.total}`} tone={result.onTime / result.total >= 0.9 ? 'good' : 'ok'} sub={`${Math.round((result.onTime / result.total) * 100)}% of rent paid on or before the due date`} />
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

const REVIEWERS = ['/figma/avatar-carlos.webp', '/figma/avatar-anna-lee.webp', '/figma/avatar-mary-joy.webp'];

/** `Trust / Dual Rating` — Property and Host, rated separately (no blended star average). */
export function DualRating({ listing }: { listing: Listing }) {
  const r = ratingsFor(listing);
  const [open, setOpen] = useState<null | 'property' | 'host'>(null);
  const cols = [
    { key: 'property' as const, label: 'Property', icon: <MapPin size={28} strokeWidth={2} color="#1e1e1e" aria-hidden />, ...r.property },
    { key: 'host' as const, label: 'Host', icon: <img className="dual__avatar" src={listing.landlord.avatar} width={28} height={28} alt="" />, ...r.host },
  ];
  return (
    <div className="dual">
      <div className="dual__cols">
        {cols.map((c) => (
          <button key={c.key} type="button" className={`dual__col ${open === c.key ? 'is-open' : ''}`} disabled={!c.reviews} onClick={() => setOpen(open === c.key ? null : c.key)} aria-expanded={open === c.key}>
            <span className="dual__who">
              {c.icon}
              <span className="dual__label">{c.label}</span>
              {c.key === 'property' && c.score >= 4.8 && (
                <span className="dual__laurel" aria-hidden>
                  <img src="/figma/laurel-left.svg" width={13} height={24} alt="" />
                  <img src="/figma/laurel-right.svg" width={13} height={24} alt="" />
                </span>
              )}
            </span>
            <span className="dual__score">
              {c.reviews ? c.score.toFixed(2) : 'New'}
              {c.reviews > 0 && <span aria-hidden>★</span>}
            </span>
            <span className="dual__hint">
              {c.reviews ? `${c.reviews} Reviews` : 'No reviews yet'}
              {c.reviews > 0 && (
                <span className="dual__faces" aria-hidden>
                  {REVIEWERS.map((src) => (
                    <img key={src} src={src} width={16} height={16} alt="" />
                  ))}
                </span>
              )}
            </span>
          </button>
        ))}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div key={open} className="dual__parts" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: spring }}>
            <div className="dual__panel">
              {cols.find((c) => c.key === open)!.parts.map(([k, v]) => (
                <div key={k} className="dual__part">
                  <span>{k}</span>
                  <span className="dual__bar">
                    <motion.span initial={{ width: 0 }} animate={{ width: `${(v / 5) * 100}%` }} transition={{ duration: 0.5, ease: spring }} />
                  </span>
                  <b>{v.toFixed(1)}</b>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="dual__foot">Rated separately so a great unit and a slow landlord don’t blur into one number</p>
    </div>
  );
}

/** `Cost / Breakdown Row` × n. Required cost fields, shown on the listing before anyone has to ask in chat. */
export function CostBreakdown({ listing }: { listing: Listing }) {
  const c = costsFor(listing);
  return (
    <div className="costs">
      <div className="costs__group">
        <p className="costs__head">Monthly, all-in</p>
        {c.lines.map((l) => (
          <div key={l.k} className="costs__row">
            <span>{l.k}</span>
            <span>{l.note && !l.v ? <em>{l.note}</em> : peso(l.v)}</span>
          </div>
        ))}
        <div className="costs__row costs__row--total">
          <span>Total per month</span>
          <b>{peso(c.monthly)}</b>
        </div>
      </div>
      <div className="costs__group">
        <p className="costs__head">Due upfront</p>
        {c.upfront.map((l) => (
          <div key={l.k} className="costs__row">
            <span>
              {l.k}
              {l.note && ` · ${l.note.toLowerCase()}`}
            </span>
            <span>{peso(l.v)}</span>
          </div>
        ))}
        <div className="costs__row costs__row--total">
          <span>Total upfront</span>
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
          <BackButton onClick={nav.back} />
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
            <div className="score-log">
              {history.map((e, i) => (
                <motion.div key={e.month} className="score-log__row" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + i * 0.05 }}>
                  <span className={`score-log__delta ${e.delta > 0 ? 'is-up' : e.delta < 0 ? 'is-down' : ''}`}>{e.delta > 0 ? `+${e.delta}` : e.delta || '·'}</span>
                  <span className="score-log__text">
                    <b>{e.month}</b>
                    <small>{e.reason}</small>
                  </span>
                  <span className="score-log__score">{e.score}</span>
                </motion.div>
              ))}
            </div>
          </>
        )}

        <div className="trust__cta">
          {state.tenant.history === 'skipped' ? (
            <Button onClick={() => update((s) => ({ ...s, tenant: { ...s.tenant, history: 'linked' } }))}>Link past rent</Button>
          ) : (
            <Button variant="secondary" className="btn--plain" onClick={() => toast('Disputes go to a person, not the algorithm')}>
              Something looks wrong?
            </Button>
          )}
        </div>
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Rate your stay (tenant, once the lease has ended)                   */
/* ------------------------------------------------------------------ */

const PROPERTY_Q = ['Matched the listing', 'Condition', 'Cleanliness'];
const HOST_Q = ['Responsiveness', 'Repairs', 'Fairness'];

/** `Trust / Double-blind Banner` */
function BlindBanner({ sent, host, reveal }: { sent: boolean; host: string; reveal: string }) {
  return (
    <div className={`blind ${sent ? 'blind--sent' : ''}`} role="status">
      <b>{sent ? `✓ Sent. Waiting on ${host}` : <IconLabel text="🔒 Both reviews unlock together" />}</b>
      <p>
        {sent
          ? `Both reviews go public when they rate you, or on ${reveal}, whichever comes first.`
          : 'Your host can’t see your rating until they rate you too, or 14 days pass. No revenge reviews.'}
      </p>
    </div>
  );
}

/** `Trust / Rating Row` */
function RatingRow({ label, value, onChange, locked }: { label: string; value: number; onChange: (n: number) => void; locked: boolean }) {
  return (
    <div className="rate-row">
      <span>{label}</span>
      <Stars label={label} value={value} onChange={onChange} locked={locked} />
    </div>
  );
}

function Stars({ value, onChange, label, locked }: { value: number; onChange: (n: number) => void; label: string; locked: boolean }) {
  if (locked)
    return (
      <div className="stars" role="img" aria-label={`${value} of 5 stars`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n <= value ? 'is-on' : ''}>
            ★
          </span>
        ))}
      </div>
    );
  return (
    <RovingGroup label={label} className="stars">
      {[1, 2, 3, 4, 5].map((n) => (
        <motion.button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} className={n <= value ? 'is-on' : ''} whileTap={{ scale: 0.8 }} onClick={() => onChange(n)}>
          ★
        </motion.button>
      ))}
    </RovingGroup>
  );
}

export function RateStay() {
  const nav = useNav<ScreenId>();
  const { state, update } = useStore();
  const { id } = useParams<{ id: string }>();
  const l = listingById(id ?? state.application.listingId);
  const host = l.landlord.name.split(' ')[0];
  const { reveal } = stayDates((applicationFor(state, l.id) ?? state.application).moveIn, l);
  const { property, host: hostR, submitted, comment = '' } = state.review;
  const set = (group: 'property' | 'host', k: string, v: number) => update((s) => ({ ...s, review: { ...s.review, [group]: { ...s.review[group], [k]: v } } }));
  const done = PROPERTY_Q.every((q) => property[q]) && HOST_Q.every((q) => hostR[q]);

  return (
    <Screen indicator="grey">
      <div className="scroll inbox trust">
        <div className="inbox__back">
          <BackButton onClick={nav.back} />
        </div>
        <Header title="Rate your stay" sub={l.title} />
        <BlindBanner sent={submitted} host={host} reveal={reveal} />

        <div className="rate-card">
          <p className="rate-card__head">The place</p>
          <p className="rate-card__hint">Rated separately from your host</p>
          {PROPERTY_Q.map((q) => (
            <RatingRow key={q} label={q} value={property[q] ?? 0} locked={submitted} onChange={(v) => set('property', q, v)} />
          ))}
        </div>
        <div className="rate-card">
          <p className="rate-card__head">Your host</p>
          <p className="rate-card__hint">{host} · how they treated you</p>
          {HOST_Q.map((q) => (
            <RatingRow key={q} label={q} value={hostR[q] ?? 0} locked={submitted} onChange={(v) => set('host', q, v)} />
          ))}
        </div>
        {(!submitted || comment) && (
          <div className="rate-comment">
            <CommentField label="Anything future tenants should know? (optional)" value={comment} readOnly={submitted} onChange={(v) => update((s) => ({ ...s, review: { ...s.review, comment: v } }))} />
          </div>
        )}
        <div className="trust__cta">
          {submitted ? (
            <>
              <Button onClick={nav.back}>Back to my stay</Button>
              <TextAction onClick={() => update((s) => ({ ...s, review: { property: {}, host: {}, submitted: false } }))}>Reset demo review</TextAction>
            </>
          ) : (
            <Button disabled={!done} onClick={() => update((s) => ({ ...s, review: { ...s.review, submitted: true } }))}>
              {done ? 'Submit both ratings' : 'Rate all six to submit'}
            </Button>
          )}
        </div>
      </div>
    </Screen>
  );
}
