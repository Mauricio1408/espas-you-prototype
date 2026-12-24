import { AnimatePresence, motion, useAnimationControls } from 'motion/react';
import { useState, type ReactNode } from 'react';
import { Screen, type Indicator } from '../../components/Chrome';
import { HouseCarousel } from '../../components/HouseCarousel';
import { Icon3D, IconLabel } from '../../components/Icon3D';
import { BackLink, Button, PrimaryWithSkip, ProgressBar, RadioCard, RovingGroup, TitleBlock } from '../../components/Controls';
import { DateField, Dropdown, RangeSlider, SystemAlert } from '../../components/Inputs';
import { ScoreAura } from '../../components/ScoreAura';
import { applicants, juan, landlords, listings, preferenceTags, type Landlord } from '../../data/mock';
import { TrustStack, type TrustCard } from '../../components/TrustStack';
import { useNav, useParams } from '../../nav/Navigator';
import { isTenantVerified, isVerified, useStore, useTenantScore, type Role } from '../../state/store';
import type { ScoreResult } from '../../data/score';
import type { ScreenId } from '../registry';
import './onboarding.css';

const spring = [0.32, 0.72, 0, 1] as const;

/** Content enters with a short rise after the push settles — keeps each step feeling deliberate. */
export const rise = (delay = 0) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.5, ease: spring, delay: 0.12 + delay },
});

/**
 * Fixed onboarding frame: Back link at (20, 15), segmented progress at y=71,
 * Title Block at (28, 171) and a bottom CTA at y=722 of the Real Estate area.
 */
/** Figma moves the Back arrow per frame; `backAt` is the arrow's top-left in frame coordinates. */
const backStyle = ([x, y]: [number, number]) => ({ left: x - 8, top: y - 8 - 60 });

/** Tenants verify last, so their onboarding is one step longer than the landlord's. */
const TENANT_STEPS = 6;

export function StepFrame({ step, total, children, cta, ctaTop = 722, indicator, backAt = [28, 83], progressTop }: { step?: number; total?: number; children: ReactNode; cta: ReactNode; ctaTop?: number; indicator?: Indicator; backAt?: [number, number]; progressTop?: number }) {
  const nav = useNav();
  return (
    <Screen indicator={indicator}>
      <div className="step__back" style={backStyle(backAt)}>
        <BackLink onClick={nav.back} />
      </div>
      {step && (
        <div className="step__progress" style={progressTop !== undefined ? { top: progressTop } : undefined}>
          <ProgressBar step={step} total={total} />
        </div>
      )}
      {children}
      <div className="step__cta" style={{ top: ctaTop }}>
        {cta}
      </div>
    </Screen>
  );
}

/** Scrolling onboarding frame (long forms): progress bar sticks to the top. */
export function ScrollStepFrame({ step, total, children, backAt = [26, 87] }: { step: number; total?: number; children: ReactNode; backAt?: [number, number] }) {
  const nav = useNav();
  return (
    <Screen>
      <div className="step-scroll__back" style={backStyle(backAt)}>
        <BackLink onClick={nav.back} />
      </div>
      <div className="step-scroll__progress">
        <ProgressBar step={step} total={total} />
      </div>
      <div className="scroll step-scroll">{children}</div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* 1 — Role Selection (tenant + landlord fork)                    */
/* ------------------------------------------------------------------ */

export function RoleSelection({ initialRole = null }: { initialRole?: Role | null }) {
  const nav = useNav<ScreenId>();
  const { update } = useStore();
  const params = useParams<{ role: Role }>();
  const [role, setRole] = useState<Role | null>(params.role ?? initialRole);
  const [tried, setTried] = useState(false);
  const shake = useAnimationControls();
  const total = role === 'landlord' ? 5 : TENANT_STEPS;

  const next = () => {
    if (!role) {
      setTried(true);
      shake.start({ x: [0, -10, 10, -6, 6, 0], transition: { duration: 0.4 } });
      return;
    }
    update((s) => ({ ...s, role }));
    nav.push(role === 'tenant' ? 'tenantLocation' : 'landlordBasicInfo');
  };

  return (
    <StepFrame step={1} total={total} backAt={initialRole === 'landlord' ? [32, 83] : [28, 83]} cta={<PrimaryWithSkip label="Next" onPrimary={next} onSkip={nav.back} />}>
      <motion.div className="step__title" {...rise()}>
        <TitleBlock subtitle={`1 / ${total}`} title="How will you be using Espas.you?" description="Choose an option below." />
      </motion.div>
      <motion.div className="role__options" {...rise(0.08)}>
        <motion.div animate={shake}>
          <RovingGroup label="How will you be using Espas.you?" className="role__options-inner">
          <RadioCard label="I’m looking for a place to rent" selected={role === 'tenant'} onSelect={() => setRole('tenant')} />
          <RadioCard label="I want to list my property" selected={role === 'landlord'} onSelect={() => setRole('landlord')} />
          </RovingGroup>
        </motion.div>
      </motion.div>
      <AnimatePresence>
        {!role && tried && (
          <motion.p role="alert" className="role__hint t-b2-medium c-grey" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            Pick one to continue
          </motion.p>
        )}
      </AnimatePresence>
    </StepFrame>
  );
}

export function RoleSelectionLandlord() {
  return <RoleSelection initialRole="landlord" />;
}

/* ------------------------------------------------------------------ */
/* 2 / 6 — Location                                                    */
/* ------------------------------------------------------------------ */

export function TenantLocation() {
  const nav = useNav<ScreenId>();
  const { update } = useStore();
  const [asking, setAsking] = useState(false);
  const [located, setLocated] = useState(false);

  const allow = () => {
    setAsking(false);
    setLocated(true);
    update((s) => ({ ...s, tenant: { ...s.tenant, location: 'Manila City, Philippines' } }));
    setTimeout(() => nav.push('tenantBasicInfo'), 1100);
  };

  return (
    <StepFrame step={2} total={TENANT_STEPS} cta={<PrimaryWithSkip label="Yes, go ahead" skipLabel="Skip for now" onPrimary={() => setAsking(true)} onSkip={() => nav.push('tenantBasicInfo')} />}>
      <motion.div className="step__title" {...rise()}>
        <TitleBlock subtitle="2 / 6" title="Do you mind sharing your location?" description="Share your location to find nearby rentals." />
      </motion.div>
      <AnimatePresence>
        {located && (
          <motion.div className="located" initial={{ opacity: 0, y: 20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 26 }}>
            <span className="located__pulse" />
            <span className="located__pin">
              <Icon3D emoji="📍" />
            </span>
            <span className="t-b1-semibold">Manila City, Philippines</span>
          </motion.div>
        )}
      </AnimatePresence>
      <SystemAlert
        open={asking}
        title="Allow “Espas.you” to use your location?"
        message="Your location is used to show nearby spaces and commute times."
        onDismiss={() => setAsking(false)}
        actions={[
          { label: 'Allow Once', onPress: allow },
          { label: 'Allow While Using App', onPress: allow, bold: true },
          {
            label: 'Don’t Allow',
            onPress: () => {
              setAsking(false);
              nav.push('tenantBasicInfo');
            },
          },
        ]}
      />
    </StepFrame>
  );
}

/* ------------------------------------------------------------------ */
/* 3 / 6 — Preferences & needs (budget, move-in, lease)               */
/* ------------------------------------------------------------------ */

export function TenantBasicInfo() {
  const nav = useNav<ScreenId>();
  const { state, update } = useStore();
  const [budget, setBudget] = useState<[number, number]>(state.tenant.budget[0] === 12000 ? [5000, 15000] : state.tenant.budget);
  const [moveIn, setMoveIn] = useState<string | null>(null);
  const [lease, setLease] = useState<string | null>(null);

  return (
    <ScrollStepFrame step={3} total={TENANT_STEPS}>
      <div className="basic-info">
        <motion.div {...rise()}>
          <TitleBlock subtitle="3 / 6" title="Set your rental preferences" description="Help us suggest rentals that fit your needs." />
        </motion.div>
        <motion.div className="basic-info__fields" {...rise(0.08)}>
          <RangeSlider value={budget} onChange={setBudget} />
          <DateField label="Move-in date" value={moveIn} onChange={setMoveIn} />
          <Dropdown label="Lease type" options={['Long-term (6+ months)', 'Short-term (1–5 months)', 'Bedspace / Shared']} value={lease} onChange={setLease} />
        </motion.div>
        <Button
          className="basic-info__next"
          onClick={() => {
            update((s) => ({ ...s, tenant: { ...s.tenant, budget }, application: moveIn ? { ...s.application, moveIn } : s.application }));
            nav.push('tenantPreferences');
          }}
        >
          Next
        </Button>
      </div>
    </ScrollStepFrame>
  );
}

/* ------------------------------------------------------------------ */
/* 4 / 6 — Interests                                                   */
/* ------------------------------------------------------------------ */

export function TenantPreferences() {
  const nav = useNav<ScreenId>();
  const { state, update } = useStore();
  const [picked, setPicked] = useState<string[]>(state.tenant.preferences);
  const toggle = (t: string) => setPicked((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]));

  return (
    <ScrollStepFrame step={4} total={TENANT_STEPS} backAt={[27, 87]}>
      <div className="prefs">
        <motion.div {...rise()}>
          <TitleBlock subtitle="4 / 6" title="What matters in your next home?" description="Choose preferences to help us suggest suitable rentals." />
        </motion.div>
        <div className="prefs__chips">
          {preferenceTags.map((t, i) => {
            const on = picked.includes(t);
            return (
              <motion.button
                key={t}
                type="button"
                aria-pressed={on}
                className={`pref-chip ${on ? 'is-on' : ''}`}
                onClick={() => toggle(t)}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + i * 0.035, duration: 0.4, ease: spring }}
                whileTap={{ scale: 0.94 }}
              >
                <span>
                  <IconLabel text={t} />
                </span>
                <motion.img
                  src={on ? '/figma/icon-x-white.svg' : '/figma/icon-plus.svg'}
                  key={on ? 'x' : 'plus'}
                  width={24}
                  height={24}
                  alt=""
                  initial={{ rotate: -90, opacity: 0 }}
                  animate={{ rotate: 0, opacity: 1 }}
                  transition={{ duration: 0.25, ease: spring }}
                />
              </motion.button>
            );
          })}
        </div>
        <div className="prefs__footer">
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={picked.length} className="t-b2-medium c-grey" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
              {picked.length === 0 ? 'Pick at least one interest' : `${picked.length} selected`}
            </motion.p>
          </AnimatePresence>
          <Button
            disabled={picked.length === 0}
            onClick={() => {
              update((s) => ({ ...s, tenant: { ...s.tenant, preferences: picked } }));
              nav.push('tenantNotifications');
            }}
          >
            Next
          </Button>
        </div>
      </div>
    </ScrollStepFrame>
  );
}

/* ------------------------------------------------------------------ */
/* 5 / 6 (landlord 5 / 5) — Notifications                                               */
/* ------------------------------------------------------------------ */

export function NotificationsStep({ next, role }: { next: ScreenId; role: Role }) {
  const nav = useNav<ScreenId>();
  const { update } = useStore();
  const [asking, setAsking] = useState(false);
  const decide = (on: boolean) => {
    setAsking(false);
    update((s) => (role === 'tenant' ? { ...s, tenant: { ...s.tenant, notifications: on } } : { ...s, landlord: { ...s.landlord, notifications: on } }));
    nav.push(next);
  };
  return (
    <StepFrame
      step={5}
      total={role === 'landlord' ? 5 : TENANT_STEPS}
      ctaTop={role === 'landlord' ? 725 : 677}
      progressTop={role === 'landlord' ? 79 : undefined}
      indicator={role === 'landlord' ? 'grey' : 'dark'}
      backAt={role === 'landlord' ? [36, 87] : [32, 83]}
      cta={<PrimaryWithSkip label="Yes, I want to get notified" skipLabel="Don't send me notifications" onPrimary={() => setAsking(true)} onSkip={() => decide(false)} />}
    >
      <motion.div className="step__title" style={role === 'landlord' ? { top: 183 } : undefined} {...rise()}>
        {role === 'landlord' ? (
          <TitleBlock subtitle="5 / 5" title="Would you like notifications?" description="Get notified about messages from prospective tenants." />
        ) : (
          <TitleBlock subtitle="5 / 6" title="Would you like notifications?" description="Get updates on rentals, messages, and applications." />
        )}
      </motion.div>
      <SystemAlert
        open={asking}
        title="“Espas.you” Would Like to Send You Notifications"
        message="Notifications may include alerts, sounds, and icon badges. These can be configured in Settings."
        onDismiss={() => setAsking(false)}
        actions={[
          { label: 'Don’t Allow', onPress: () => decide(false) },
          { label: 'Allow', onPress: () => decide(true), bold: true },
        ]}
      />
    </StepFrame>
  );
}

export function TenantNotifications() {
  return <NotificationsStep next="tenantVerify" role="tenant" />;
}

/* ------------------------------------------------------------------ */
/* Reliability Score — the differentiator                              */
/* ------------------------------------------------------------------ */

/** Juan's card follows his live score: a number, or Building history when there is no rent on record. */
const youCard = (r: ScoreResult, verified = true): TrustCard => ({
  id: 'juan', title: juan.name, thumb: '/figma/juan-portrait.webp', shape: 'person',
  chip: verified ? { label: 'Verified Tenant', tone: 'red' } : { label: 'ID not verified yet', tone: 'grey' },
  pill: r.kind === 'scored' ? { label: 'Score', value: String(r.score) } : { label: '', value: 'Building history' },
});
/** Only ever a verified host: Anna stands in while Shiela's ID step is skipped. */
const hostCard = (title: string, l: Landlord): TrustCard => ({ id: 'host', title, thumb: l === landlords.shiela ? '/figma/landlord-shiela.webp' : l.avatar, shape: 'person', chip: { label: 'Verified Landlord', tone: 'red' }, pill: { label: 'Host ★', value: l.rating.toFixed(2) } });
/** Same people, scores and wording as Shiela's Recent applications. */
const applicantCard = (id: string): TrustCard => {
  const a = applicants.find((x) => x.id === id)!;
  return { id, title: a.name, thumb: a.avatar, shape: 'person', chip: { label: 'Verified Tenant', tone: 'red' }, pill: a.building ? { label: '', value: 'Building history' } : { label: 'Score', value: String(a.score) } };
};
const placeCard = (title: string): TrustCard => ({ id: 'loft', title, thumb: listings.cozyLoft.image, shape: 'place', chip: { label: 'Ready to Move In', tone: 'green' }, pill: { label: 'Rent', value: `₱${(listings.cozyLoft.price / 1000).toFixed(1)}K` } });

/** Tenant sees what the platform promises; the landlord sees the kind of applicants they will meet. */
const STACK = {
  tenant: {
    cards: (r: ScoreResult, host: Landlord, verified: boolean) => [youCard(r, verified), placeCard('Places fit for you'), hostCard('Reliable Landlords', host)],
    summary: (verified: boolean) => `${verified ? 'You are a verified tenant.' : 'Your ID is not verified yet.'} Next up: move-in ready places fit for you, from reliable, verified landlords.`,
  },
  landlord: {
    // Only verified tenants can apply, so Bryan stands in while Juan's ID step is skipped.
    cards: (r: ScoreResult, _host: Landlord, verified: boolean) => [verified ? youCard(r) : applicantCard('bryan'), applicantCard('maryjoy'), applicantCard('ella')],
    summary: () => 'Examples of applicants you will meet: verified tenants with a reliability score, and a first-time renter shown as Building history instead of a low number.',
  },
};

/** Figma "Final · Reliability Popup C" (3264:10709): the Trust Stack loops over a drifting gradient. */
export function ReliabilityScore({ role, title, body, cta, onNext, onSkip }: { role: 'tenant' | 'landlord'; title: string; body: string; cta: string; onNext: () => void; onSkip?: () => void }) {
  const nav = useNav<ScreenId>();
  const { state } = useStore();
  const score = useTenantScore();
  const { cards, summary } = STACK[role];
  const verified = isTenantVerified(state);
  const host = isVerified(state, landlords.shiela) ? landlords.shiela : landlords.annaLee;
  return (
    <Screen tone="light" indicator={role === 'landlord' ? 'grey' : 'dark'} className={`score--${role}`} hideStatusBar backdrop={<ScoreAura />}>
      <div className="score__back">
        <BackLink onClick={nav.back} tone="light" />
      </div>
      <TrustStack className="score__cards" cards={cards(score, host, verified)} summary={summary(verified)} />
      <div className="score__stack">
        <motion.div className="score__copy" {...rise(0.35)}>
          <h1 className="score__title score__title--semibold">{title}</h1>
          <p className="t-h4-regular c-grey">{body}</p>
        </motion.div>
        <motion.div {...rise(0.45)} style={{ width: '100%' }}>
          {onSkip ? <PrimaryWithSkip label={cta} skipLabel="Skip for now" onPrimary={onNext} onSkip={onSkip} /> : <Button onClick={onNext}>{cta}</Button>}
        </motion.div>
      </div>
    </Screen>
  );
}

export function TenantReliabilityScore() {
  const nav = useNav<ScreenId>();
  return (
  <ReliabilityScore
    role="tenant"
    title="Your tenant reliability score"
    body="A summary of available rental history and reviews. Review the supporting details; a score does not guarantee approval."
    cta="Continue"
    onNext={() => nav.push('endOfOnboarding')}
  />
  );
}

/* ------------------------------------------------------------------ */
/* End of Onboarding                                                   */
/* ------------------------------------------------------------------ */

const END = {
  tenant: { body: "We’ve tailored your feed based on your lifestyle and budget. Let's find a space that feels like home.", home: 'tenantDashboard' },
  tenantUnverified: { body: 'Browse and save homes now. Verify your ID when you’re ready to send an application.', home: 'tenantDashboard' },
  landlord: { body: "Your listings now carry the Verified badge. Let's find tenants you can trust.", home: 'landlordDashboard' },
  landlordUnverified: { body: 'Look around and draft your first listing. Verify your ID to publish it and earn the Verified badge.', home: 'landlordDashboard' },
} as const satisfies Record<Role | `${Role}Unverified`, { body: string; home: ScreenId }>;

const END_HOUSES = ['/figma/end-house.webp', '/figma/end-house-2.webp', '/figma/end-house-3.webp', '/figma/end-house-4.webp', '/figma/end-house-5.webp'];

export function EndOfOnboarding({ role = 'tenant' }: { role?: 'tenant' | 'landlord' }) {
  const nav = useNav<ScreenId>();
  const { state } = useStore();
  const { body, home } = END[state[role].verification === 'verified' ? role : (`${role}Unverified` as const)];
  return (
    <Screen
      background="var(--surface-highlight)"
      backdrop={
        <div className="end__hero" aria-hidden>
          <motion.div className="end__houses" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: spring }}>
            <HouseCarousel images={END_HOUSES} />
          </motion.div>
        </div>
      }
    >
      <motion.div className="end__brand" initial={{ opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.7, ease: spring, delay: 0.1 }}>
        <img src="/figma/logo-red-104.svg" width={104.557} height={104.557} alt="" />
        <img src="/figma/wordmark-red.svg" width={139.1} height={25.4} alt="Espas.you" />
      </motion.div>
      <motion.div className="end__copy" {...rise(0.3)}>
        <h1 className="score__title">You're all set!</h1>
        <p className="t-h4-regular c-grey">{body}</p>
      </motion.div>
      <motion.div className="end__cta" {...rise(0.4)}>
        <Button onClick={() => nav.reset([home], { transition: 'dissolve' })}>Continue</Button>
      </motion.div>
      <Confetti />
    </Screen>
  );
}

export const LandlordEndOfOnboarding = () => <EndOfOnboarding role="landlord" />;

/** A small, brand-coloured celebration burst for the end of onboarding. */
function Confetti() {
  const pieces = Array.from({ length: 22 }, (_, i) => i);
  const colors = ['#BA0E0A', '#F32420', '#FFDD52', '#00BB89', '#FFC6C5'];
  return (
    <div className="confetti" aria-hidden>
      {pieces.map((i) => {
        const x = (i / pieces.length) * 440 + (i % 3) * 7;
        return (
          <motion.span
            key={i}
            style={{ left: x, background: colors[i % colors.length], width: i % 2 ? 8 : 6, height: i % 2 ? 12 : 6, borderRadius: i % 3 === 0 ? 4 : 1 }}
            initial={{ y: -30, opacity: 0, rotate: 0 }}
            animate={{ y: [-30, 420 + (i % 5) * 60], opacity: [0, 1, 1, 0], rotate: 360 + i * 40, x: [0, (i % 2 ? 1 : -1) * (20 + (i % 4) * 10)] }}
            transition={{ duration: 2.2 + (i % 4) * 0.3, delay: 0.5 + (i % 6) * 0.06, ease: 'easeOut' }}
          />
        );
      })}
    </div>
  );
}
