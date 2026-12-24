import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, Check, FileText, Grid, Home, Image as ImageIcon, MessageCircle, Truck, X } from 'react-feather';
import { HomeIndicator, Screen, StatusBar } from '../../components/Chrome';
import { DUR, EASE, revealInRow } from '../../lib/motion';
import { Icon3D, IconLabel } from '../../components/Icon3D';
import { BackLink, Button, PhoneField, PrimaryWithSkip, ProgressBar, RadioCard, TitleBlock } from '../../components/Controls';
import { CardRating, toast } from '../../components/Feed';
import { Overlay } from '../../components/Inputs';
import { SuccessBadge } from '../../components/Success';
import { emojiFor } from '../../data/emoji';
import { isOccupied, juan, landlordListings, landlords, landlordThreads, listingById, peso, ratingLabel, type Applicant, type ApplicantStatus, type Listing } from '../../data/mock';
import { applicantLedgers, band, computeScore } from '../../data/score';
import { ScoreFactors, ScoreRing } from '../trust/Trust';
import '../trust/trust.css';
import { Portal, useNav, useParams } from '../../nav/Navigator';
import { applicantQueue, draftToListing, initialDraft, isVerified, isWaiting, shielaApplication, useStore } from '../../state/store';
import { NotificationsStep, ReliabilityScore, rise } from '../onboarding/Onboarding';
import type { ScreenId } from '../registry';
import '../apply/apply.css';
import { conversationPreview, Header, RoundIcon, Tabs } from '../inbox/Inbox';
import '../inbox/inbox.css';
import './landlord.css';

const spring = [0.32, 0.72, 0, 1] as const;

/* ------------------------------------------------------------------ */
/* Landlord onboarding frame — header fixed, form scrolls, CTA pinned  */
/* ------------------------------------------------------------------ */

export function LandlordFrame({ step, children, cta, ctaSpace = 125 }: { step?: number; children: ReactNode; cta: ReactNode; ctaSpace?: number }) {
  const nav = useNav();
  return (
    <Screen indicator="grey">
      <div className="step__back" style={{ left: 28, top: 19 }}>
        <BackLink onClick={nav.back} />
      </div>
      {step && (
        <div className="step-scroll__progress" style={{ top: 79 }}>
          <ProgressBar step={step} />
        </div>
      )}
      <div className="scroll ll-scroll" style={{ bottom: ctaSpace }}>
        <div className="ll-content">{children}</div>
      </div>
      <div className="ll-cta">{cta}</div>
    </Screen>
  );
}

export function LField({ label, value, onChange, inputMode }: { label: string; value: string; onChange: (v: string) => void; inputMode?: 'tel' | 'text' }) {
  return (
    <label className="afield tappable">
      <span className="afield__label">
        <span className="t-b1">{label}</span>
      </span>
      <span className="afield__pill">
        <input value={value} onChange={(e) => onChange(e.target.value)} inputMode={inputMode} />
      </span>
    </label>
  );
}

const local = (p: string) => p.replace('+63 ', '');

export function LandlordBasicInfo() {
  const nav = useNav<ScreenId>();
  const { state, update } = useStore();
  const ll = state.landlord;
  const [name, setName] = useState(`${ll.firstName} ${ll.lastName}`);
  const [phone, setPhone] = useState(local(ll.phone));
  const [address, setAddress] = useState(`${ll.address}, Capiz`);
  const ok = name.trim().length > 2 && phone.replace(/\D/g, '').length >= 10 && address.trim().length > 3;
  return (
    <LandlordFrame
      step={2}
      cta={
        <PrimaryWithSkip
          label="Next"
          disabled={!ok}
          onPrimary={() => {
            update((s) => ({ ...s, landlord: { ...s.landlord, phone: `+63 ${phone}`, address: address.replace(/, Capiz$/, '') } }));
            nav.push('landlordEmergency');
          }}
          onSkip={nav.back}
        />
      }
    >
      <motion.div {...rise()}>
        <TitleBlock subtitle="2 / 5" title="Tell us about yourself" description="Use these details to set up your landlord profile and help prospective tenants contact you." />
      </motion.div>
      <motion.div className="ll-fields" {...rise(0.06)}>
        <p className="t-h4">Identity and verification</p>
        <LField label="Full name" value={name} onChange={setName} />
        <PhoneField value={phone} onChange={setPhone} />
        <LField label="Address" value={address} onChange={setAddress} />
      </motion.div>
    </LandlordFrame>
  );
}

export function LandlordEmergency() {
  const nav = useNav<ScreenId>();
  const { state, update } = useStore();
  const e = state.landlord.emergency;
  const [name, setName] = useState(e.name);
  const [phone, setPhone] = useState(local(e.phone));
  const [address, setAddress] = useState(`${e.address}, Capiz`);
  const [relation, setRelation] = useState(e.relation);
  const ok = name.trim().length > 2 && phone.replace(/\D/g, '').length >= 10 && address.trim().length > 3 && !!relation;
  return (
    <LandlordFrame
      step={3}
      cta={
        <PrimaryWithSkip
          label="Next"
          disabled={!ok}
          onPrimary={() => {
            update((s) => ({ ...s, landlord: { ...s.landlord, emergency: { name, phone: `+63 ${phone}`, address: address.replace(/, Capiz$/, ''), relation } } }));
            nav.push('landlordVerify');
          }}
          onSkip={nav.back}
        />
      }
    >
      <motion.div {...rise()}>
        <TitleBlock subtitle="3 / 5" title="Add an emergency contact" description="Add someone to contact about urgent property matters if we cannot reach you." />
      </motion.div>
      <motion.div className="ll-fields" {...rise(0.06)}>
        <p className="t-h4">Emergency contact</p>
        <LField label="Full name" value={name} onChange={setName} />
        <PhoneField value={phone} onChange={setPhone} />
        <LField label="Address" value={address} onChange={setAddress} />
        <div className="ll-relations">
          <span className="t-b1">Relationship</span>
          <div className="prefs__chips" role="radiogroup">
            {['Spouse', 'Parent', 'Sibling', 'Friend'].map((r) => {
              const on = relation === r;
              return (
                <motion.button key={r} type="button" role="radio" aria-checked={on} className={`pref-chip ${on ? 'is-on' : ''}`} onClick={() => setRelation(r)} whileTap={{ scale: 0.94 }}>
                  <span>
                    <Icon3D emoji={emojiFor(r)} />
                    {r}
                  </span>
                  <motion.img src={on ? '/figma/icon-x-white.svg' : '/figma/icon-plus.svg'} key={on ? 'x' : 'plus'} width={24} height={24} alt="" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} transition={{ duration: 0.25, ease: spring }} />
                </motion.button>
              );
            })}
          </div>
        </div>
      </motion.div>
    </LandlordFrame>
  );
}

/* ------------------------------------------------------------------ */
/* 4 / 5 — Verify identity + ID scan modal                             */
/* ------------------------------------------------------------------ */

const ID_TYPES = ["Driver's license", 'Passport', 'PhilSys Card'];

export function LandlordVerify({ autoScan = false }: { autoScan?: boolean }) {
  const nav = useNav<ScreenId>();
  const { state, update } = useStore();
  const ll = state.landlord;
  const [idType, setIdType] = useState(ll.idType);
  const [scan, setScan] = useState<null | 'front' | 'back'>(autoScan ? 'front' : null);
  const captured = ll.idFront && ll.idBack;
  /** Opened from Add Listing: verify, then return to the review step. */
  const { toPublish } = useParams<{ toPublish: boolean }>();
  const finish = (verification: 'verified' | 'skipped') => {
    update((s) => ({ ...s, landlord: { ...s.landlord, verification } }));
    if (!toPublish) return nav.push('landlordNotifications');
    if (verification === 'verified') toast('ID verified · you can publish now');
    nav.back();
  };

  return (
    <LandlordFrame
      step={toPublish ? undefined : 4}
      cta={
        <PrimaryWithSkip
          label={captured ? 'Submit' : 'Next'}
          skipLabel={toPublish ? 'Not now' : 'Skip this process'}
          onPrimary={() => (captured ? finish('verified') : setScan(ll.idFront ? 'back' : 'front'))}
          onSkip={() => finish('skipped')}
        />
      }
    >
      <motion.div {...rise()}>
        <TitleBlock
          subtitle={toPublish ? 'Before you publish' : '4 / 5'}
          title="Verify your identity"
          description={toPublish ? 'Publishing needs a verified ID. Your draft is saved.' : 'You need this to publish a listing and earn the Verified badge. You can skip it and do it later.'}
        />
      </motion.div>
      <motion.div className="ll-fields" {...rise(0.06)}>
        <p className="t-h4">Upload a valid ID</p>
        <div className="ll-ids" role="radiogroup">
          {ID_TYPES.map((t) => (
            <RadioCard
              key={t}
              label={t}
              selected={idType === t}
              onSelect={() => {
                setIdType(t);
                if (t !== ll.idType) update((s) => ({ ...s, landlord: { ...s.landlord, idType: t, idFront: false, idBack: false } }));
                setTimeout(() => setScan('front'), 180);
              }}
            >
              <AnimatePresence>
                {idType === t && captured && (
                  <motion.span className="ll-ids__done" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                    ✓ Front and back captured · verifying in under a minute
                  </motion.span>
                )}
              </AnimatePresence>
            </RadioCard>
          ))}
        </div>
        <p className="ll-privacy">
          Your info is handled according to our <u>Privacy Policy</u>. Learn more about identity verification.
        </p>
      </motion.div>
      <IdScanModal
        side={scan}
        idType={idType}
        onClose={() => setScan(null)}
        onCaptured={(side) => {
          update((s) => ({ ...s, landlord: { ...s.landlord, idType, idFront: side === 'front' ? true : s.landlord.idFront, idBack: side === 'back' ? true : s.landlord.idBack } }));
        }}
        onNext={(side) => {
          if (side === 'front') return setScan('back');
          setScan(null);
          toast('ID captured · ready to submit');
        }}
      />
    </LandlordFrame>
  );
}

export function IdScanBack() {
  return <LandlordVerify autoScan />;
}

type ScanSide = 'front' | 'back';

/** Faint outline of the card, so people know which side to line up. */
function IdGuide({ side }: { side: ScanSide }) {
  return (
    <svg className="idscan__guide" viewBox="0 0 312 188" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
      {side === 'front' ? (
        <>
          <circle cx="76" cy="72" r="24" />
          <path d="M32 142c4-24 22-36 44-36s40 12 44 36" />
          <path d="M158 58h118M158 86h82M158 114h100M158 142h56" />
        </>
      ) : (
        <>
          <path d="M32 40h248M32 66h150" />
          <path d="M36 104v46M50 104v46M58 104v46M74 104v46M86 104v46M94 104v46M110 104v46M124 104v46M132 104v46M148 104v46M160 104v46M176 104v46M184 104v46M200 104v46M214 104v46M222 104v46M238 104v46M250 104v46M264 104v46M276 104v46" />
        </>
      )}
    </svg>
  );
}

/** `Landlord / ID Scan — Front/Back`: full-screen camera. Slides up over the step, leaves the same way. */
function IdScanModal({ side, idType, onClose, onCaptured, onNext }: { side: null | ScanSide; idType: string; onClose: () => void; onCaptured: (s: ScanSide) => void; onNext: (s: ScanSide) => void }) {
  return (
    <Portal>
      <AnimatePresence>{side && <IdScanCamera key="scan" side={side} idType={idType} onClose={onClose} onCaptured={onCaptured} onNext={onNext} />}</AnimatePresence>
    </Portal>
  );
}

function IdScanCamera({ side, idType, onClose, onCaptured, onNext }: { side: ScanSide; idType: string; onClose: () => void; onCaptured: (s: ScanSide) => void; onNext: (s: ScanSide) => void }) {
  const reduced = useReducedMotion();
  const present = useIsPresent();
  // Tied to its side, so moving on to the back starts idle in the same render.
  const [run, setRun] = useState<{ side: ScanSide; phase: 'scanning' | 'done' } | null>(null);
  const phase = run?.side === side ? run.phase : 'idle';
  const timers = useRef<number[]>([]);
  const closeRef = useRef<HTMLButtonElement>(null);
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
    return clearTimers;
  }, []);
  // The camera stays mounted while it slides away, so a pending step must be dropped on close.
  const close = () => {
    clearTimers();
    setRun(null);
    onClose();
  };
  const start = () => {
    if (phase !== 'idle' || !present) return;
    setRun({ side, phase: 'scanning' });
    timers.current = [
      window.setTimeout(() => {
        setRun({ side, phase: 'done' });
        onCaptured(side);
      }, 1600),
      window.setTimeout(() => onNext(side), 2700),
    ];
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') return close();
    if (e.key !== 'Tab') return;
    // Keep focus inside the camera while it covers the step.
    const buttons = [...e.currentTarget.querySelectorAll('button')];
    const edge = e.shiftKey ? buttons[0] : buttons[buttons.length - 1];
    if (document.activeElement !== edge) return;
    e.preventDefault();
    (e.shiftKey ? buttons[buttons.length - 1] : buttons[0]).focus();
  };
  const title = phase === 'done' ? (side === 'front' ? 'Got it. Now flip it over' : 'All done') : phase === 'scanning' ? 'Hold still…' : `Scan the ${side} of your ${idType.replace(/^D/, 'd')}`;
  const hint =
    phase === 'done'
      ? side === 'front'
        ? 'We need the back of your ID too.'
        : 'Both sides are captured.'
      : side === 'front'
        ? 'Position your document, picture side up, inside the frame.'
        : 'Position the back of your document inside the frame.';
  return (
    <motion.div
      className="idscan"
      role="dialog"
      aria-modal
      aria-label="ID verification"
      onKeyDown={onKeyDown}
      initial={reduced ? { opacity: 0 } : { y: '100%' }}
      animate={reduced ? { opacity: 1 } : { y: 0 }}
      exit={reduced ? { opacity: 0 } : { y: '100%' }}
      transition={{ duration: DUR.push, ease: EASE }}
    >
      <StatusBar tone="light" />
      <div className="idscan__head">
        <motion.button ref={closeRef} type="button" className="idscan__close" onClick={close} whileTap={{ scale: 0.9 }} aria-label="Close">
          <X size={22} />
        </motion.button>
        <p className="t-h4">ID verification</p>
      </div>
      <div className="idscan__steps" aria-hidden>
        {(['front', 'back'] as const).map((s) => {
          const done = s === 'front' ? side === 'back' || phase === 'done' : side === 'back' && phase === 'done';
          return (
            <span key={s} className={`${s === side ? 'is-current' : ''} ${done ? 'is-done' : ''}`}>
              <i>{done ? <Check size={12} strokeWidth={3} /> : s === 'front' ? 1 : 2}</i>
              {s === 'front' ? 'Front' : 'Back'}
            </span>
          );
        })}
      </div>
      <div className={`viewfinder is-${phase}`}>
        {['tl', 'tr', 'bl', 'br'].map((c) => (
          <span key={c} className={`viewfinder__corner viewfinder__corner--${c}`} />
        ))}
        <AnimatePresence mode="wait" initial={false}>
          {phase === 'idle' ? (
            <motion.div key={`guide-${side}`} className="viewfinder__slot" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              <IdGuide side={side} />
            </motion.div>
          ) : (
            <motion.div key={`id-${side}`} className="viewfinder__slot" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={reduced ? { opacity: 0 } : { opacity: 0, rotateY: 90 }} transition={{ duration: 0.3, ease: EASE }}>
              <div className={`mock-id mock-id--${side}`}>
                {side === 'front' ? (
                  <>
                    <span className="mock-id__photo" />
                    <span className="mock-id__lines">
                      <i />
                      <i />
                      <i />
                    </span>
                  </>
                ) : (
                  <span className="mock-id__barcode" />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {phase === 'scanning' && !reduced && <motion.span className="viewfinder__laser" initial={{ y: 0 }} animate={{ y: [0, 200, 0] }} transition={{ duration: 1.5, ease: 'easeInOut' }} />}
        <AnimatePresence>
          {phase === 'done' && (
            <motion.span key="ok" className="viewfinder__ok" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', duration: 0.4, bounce: 0.25 }}>
              <Check size={22} strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div className="idscan__copy" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={title} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
            <p className="t-h4">{title}</p>
            <p className="idscan__hint">{hint}</p>
          </motion.div>
        </AnimatePresence>
      </div>
      <div className="idscan__controls">
        <motion.button type="button" className="idscan__upload" onClick={start} aria-disabled={phase !== 'idle'} whileTap={{ scale: 0.95 }}>
          <span>
            <ImageIcon size={22} />
          </span>
          Upload an image
        </motion.button>
        <motion.button type="button" className="idscan__shutter" onClick={start} aria-disabled={phase !== 'idle'} whileTap={{ scale: 0.92 }} aria-label="Scan ID" />
      </div>
      <HomeIndicator tone="offwhite" />
    </motion.div>
  );
}

export function LandlordNotifications() {
  return <NotificationsStep next="trustedTenants" role="landlord" />;
}

export function TrustedTenants() {
  const nav = useNav<ScreenId>();
  const addListing = useAddListing();
  return (
    <ReliabilityScore
      role="landlord"
      title="Peace of mind with every tenant"
      body="See each applicant’s payment record, income and documents on one screen. The score is one input. You make the call."
      cta="List my property"
      onNext={addListing}
      onSkip={() => nav.push('landlordEndOfOnboarding')}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Landlord / Dashboard                                                */
/* ------------------------------------------------------------------ */

/** Opens Add Listing; a draft that is already live makes way for a fresh one. */
function useAddListing() {
  const nav = useNav<ScreenId>();
  const { state, update } = useStore();
  return () => {
    if (state.draft.published) update((s) => ({ ...s, draft: { ...initialDraft, title: '', photos: [] } }));
    nav.push('addListing1');
  };
}

type Standing = { kind: 'occupied' | 'pending' | 'applicants' | 'new'; apps: Applicant[] };

/** Shiela's homes, who applied to each, and where a tap leads. One source for Home and Listings. */
function useMyListings() {
  const nav = useNav<ScreenId>();
  const { state } = useStore();
  const queue = applicantQueue(state);
  const mine = state.draft.published ? [draftToListing(state.draft), ...landlordListings] : landlordListings;
  const standing = (l: Listing): Standing => {
    const apps = queue.filter((a) => a.listingId === l.id);
    const kind = isOccupied(l) ? 'occupied' : apps.some((a) => a.status === 'Approved') ? 'pending' : apps.length ? 'applicants' : 'new';
    return { kind, apps };
  };
  const view = (l: Listing) => nav.push('viewListing', { params: { id: l.id, owner: true } });
  const open = (l: Listing) => {
    const { kind, apps } = standing(l);
    if (kind === 'occupied' || kind === 'new') return view(l);
    const next = kind === 'pending' ? apps.find((a) => a.status === 'Approved')! : (apps.find(isWaiting) ?? apps[0]);
    nav.push('reviewApplicant', { params: { id: next.id } });
  };
  return { queue, mine, standing, view, open };
}

function MoreButton({ listing, onView }: { listing: Listing; onView: (l: Listing) => void }) {
  return (
    <button
      type="button"
      className="glass-btn llcard__more"
      aria-label={`View ${listing.title}`}
      onClick={(e) => {
        e.stopPropagation();
        onView(listing);
      }}
    >
      •••
    </button>
  );
}

const useAccountLine = () => {
  const { state } = useStore();
  return `Signed in as Shiela Mae Smith · ${isVerified(state, landlords.shiela) ? 'Verified landlord' : 'ID not verified yet'}`;
};

const statusTone: Record<ApplicantStatus, string> = { 'Under review': 'warn', Pending: 'neutral', Approved: 'good', Declined: 'bad' };

export type LTab = 'home' | 'listings' | 'messages' | 'account';

export function LandlordDashboard() {
  const nav = useNav<ScreenId>();
  const { state } = useStore();
  const { queue, mine, standing, view, open } = useMyListings();
  const addListing = useAddListing();
  const accountLine = useAccountLine();
  const [filter, setFilter] = useState('All listings');
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<LTab>('home');
  const scrollRef = useRef<HTMLDivElement>(null);
  const juanNew = queue.some((a) => a.id === 'juan' && isWaiting(a));

  const shownListings = mine.filter((l) => {
    if (query && !l.title.toLowerCase().includes(query.toLowerCase())) return false;
    if (filter === 'Occupied') return isOccupied(l);
    if (filter === 'Vacant') return !isOccupied(l);
    if (filter === 'New applications') return standing(l).apps.some(isWaiting);
    return true;
  });
  const shownApplicants = queue
    .filter((a) => !query || a.name.toLowerCase().includes(query.toLowerCase()))
    .filter((a) => filter !== 'New applications' || isWaiting(a));

  const goTab = (t: LTab) => {
    setTab(t);
    if (t === 'home') scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    else if (t === 'account') toast(accountLine);
    else nav.reset([tabScreen[t]], { transition: 'smart' });
  };

  return (
    <Screen footer={<LandlordBottomNav active={tab} onPick={goTab} />}>
      <div className="scroll dash ldash" ref={scrollRef}>
        <div className="dash__head">
          <div className="ldash__search-row">
            <label className="dash-search ldash__search tappable">
              <img src="/figma/icon-search-40.svg" width={40} height={40} alt="" />
              <span className="dash-search__text">
                <input className="ldash__input" placeholder="Search your listings" value={query} onChange={(e) => setQuery(e.target.value)} />
                <span className="t-b2 c-grey">Property, tenant, or applicant</span>
              </span>
            </label>
            <motion.button type="button" className="ldash__add" whileTap={{ scale: 0.9, rotate: 90 }} onClick={addListing} aria-label="Add listing">
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
                <path d="M12 5v14M5 12h14" stroke="#1e1e1e" strokeWidth="2.5" strokeLinecap="round" />
              </svg>
            </motion.button>
          </div>
          <div className="dash__chips scroll-x">
            {[
              ['🏠', 'All listings'],
              ['🟢', 'Occupied'],
              ['🟡', 'Vacant'],
              ['📩', 'New applications'],
            ].map(([e, l]) => (
              <motion.button key={l} type="button" className={`toggle-chip ${filter === l ? 'is-on' : ''}`} onClick={(e) => { setFilter(l); revealInRow(e.currentTarget); }} whileTap={{ scale: 0.96 }}>
                <Icon3D emoji={e} />
                <span>{l}</span>
                {l === 'New applications' && juanNew && <span className="chip-dot" />}
              </motion.button>
            ))}
          </div>
        </div>

        <section className="dash-section">
          <button type="button" className="dash-section__head" onClick={() => goTab('listings')}>
            <span className="t-h4">Your listings</span>
            <img src="/figma/icon-chevron-right-18.svg" width={18} height={18} alt="" />
          </button>
          <div className="dash-section__list scroll-x" style={{ minHeight: 272 }}>
            <AnimatePresence mode="popLayout" initial={false}>
              {shownListings.map((l, i) => {
                const { kind, apps } = standing(l);
                return (
                <motion.div
                  key={l.id}
                  layout
                  className="lcard llcard"
                  initial={{ opacity: 0, x: 24 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.4, ease: spring, delay: i * 0.05 }}
                  whileTap={{ scale: 0.97 }}
                  role="button"
                  tabIndex={0}
                  onClick={() => open(l)}
                  onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && open(l)}
                >
                  <div className="lcard__image">
                    <img src={l.id === 'cozy-loft' ? '/figma/landlord-card-cozy-loft.webp' : l.image} alt="" loading="lazy" />
                  </div>
                  <div className="lcard__info">
                    {kind === 'occupied' && <span className="noissue-tag">No issues</span>}
                    <p className="t-b2-medium lcard__title">{l.title}</p>
                    <p className="t-h4">{peso(l.price)} / month</p>
                    <div className="lcard__row">
                      <p className="lcard__meta">{kind === 'occupied' ? '1 adult + 2 kids' : `Up to ${l.maxOccupants ?? 4} occupants`}</p>
                      <CardRating listing={l} />
                    </div>
                  </div>
                  <div className="lcard__overlay">
                    <span className="verified-glass">
                      {kind === 'new' ? (
                        <span>New · Vacant</span>
                      ) : kind === 'pending' ? (
                        <span>Pending move-in</span>
                      ) : kind === 'occupied' ? (
                        <>
                          <img src={l.landlord.avatar} width={20} height={20} alt="" />
                          <span>Occupied</span>
                        </>
                      ) : (
                        <>
                          <img src={(apps.find(isWaiting) ?? apps[0]).avatar} width={20} height={20} alt="" />
                          {apps.length > 1 && <span className="applicants-count">+{apps.length - 1}</span>}
                          <span>{apps.length > 1 ? 'Applicants' : 'Applicant'}</span>
                        </>
                      )}
                    </span>
                    <MoreButton listing={l} onView={view} />
                  </div>
                </motion.div>
                );
              })}
            </AnimatePresence>
            {shownListings.length === 0 && <p className="dash-section__empty t-b2 c-grey">No listings match.</p>}
          </div>
        </section>

        <section className="dash-section ldash__section">
          <div className="dash-section__head" style={{ cursor: 'default' }}>
            <span className="t-h4">Recent applications</span>
          </div>
          <div className="apps">
            <AnimatePresence initial={false}>
              {shownApplicants.map((a) => (
                <motion.button
                  layout
                  key={a.id}
                  type="button"
                  className="app-row"
                  onClick={() => nav.push('reviewApplicant', { params: { id: a.id } })}
                  whileTap={{ scale: 0.98 }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                >
                  <span className="thread__avatar">
                    <img src={a.avatar} alt="" />
                  </span>
                  <span className="app-row__body">
                    <span className="app-row__name">
                      {a.name}
                      {a.id === 'juan' && juanNew && <span className="new-badge">New</span>}
                    </span>
                    <span className="app-row__meta">
                      <ScoreChip a={a} />
                      <span className="app-row__dot" />
                      <span className="app-row__addr">{a.id === 'juan' ? listingById(a.listingId).title : a.address}</span>
                    </span>
                  </span>
                  <span className="app-row__right">
                    <motion.span key={a.status} className={`app-status app-status--${statusTone[a.status]}`} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                      {a.status}
                    </motion.span>
                    <span>{a.date}</span>
                  </span>
                </motion.button>
              ))}
            </AnimatePresence>
          </div>
        </section>

        <section className="dash-section ldash__section">
          <button type="button" className="dash-section__head" onClick={() => goTab('messages')}>
            <span className="t-h4">Messages</span>
            <img src="/figma/icon-chevron-right-18.svg" width={18} height={18} alt="" />
          </button>
          <div className="apps">
            {landlordThreads.slice(0, 2).map((x) => (x.name === 'Juan Dela Cruz' ? { ...x, ...conversationPreview(state.conversation, 'shiela') } : x)).map((t) => (
              <motion.button key={t.name} type="button" className="app-row" whileTap={{ scale: 0.98 }} onClick={() => nav.push('chatThread', { params: { name: t.name } })}>
                <span className="thread__avatar">
                  <img src={t.avatar} alt="" />
                </span>
                <span className="app-row__body">
                  <span className="app-row__name">
                    {t.name} <span className="thread__prop">{t.property}</span>
                  </span>
                  <span className="thread__snippet">{t.snippet}</span>
                </span>
                <span className="app-row__right">
                  <span>{t.time}</span>
                  {t.unread && <span className="thread__dot" />}
                </span>
              </motion.button>
            ))}
          </div>
        </section>
      </div>
    </Screen>
  );
}

const tabScreen: Record<Exclude<LTab, 'account'>, ScreenId> = { home: 'landlordDashboard', listings: 'landlordListings', messages: 'landlordMessages' };

export function LandlordBottomNav({ active, onPick }: { active: LTab; onPick?: (t: LTab) => void }) {
  const nav = useNav<ScreenId>();
  const accountLine = useAccountLine();
  const { mine } = useMyListings();
  const pick =
    onPick ??
    ((t: LTab) => {
      if (t === active) return;
      if (t === 'account') toast(accountLine);
      else nav.reset([tabScreen[t]], { transition: 'smart' });
    });
  const items: { tab: LTab; label: string; icon: ReactNode; badge?: number }[] = [
    { tab: 'home', label: 'Home', icon: <Home size={24} strokeWidth={2} /> },
    { tab: 'listings', label: 'Listings', icon: <Grid size={24} strokeWidth={2} />, badge: mine.length },
    { tab: 'messages', label: 'Messages', icon: <MessageCircle size={24} strokeWidth={2} />, badge: 1 },
    { tab: 'account', label: 'Account', icon: <img className={`bnav__avatar ${active === 'account' ? 'is-active' : ''}`} src="/figma/landlord-shiela.webp" width={24} height={24} alt="" style={{ objectPosition: 'top' }} /> },
  ];
  return (
    <nav className="bnav">
      {items.map((it) => (
        <motion.button key={it.tab} type="button" className={`bnav__item ${active === it.tab ? 'is-active' : ''}`} onClick={() => pick(it.tab)} whileTap={{ scale: 0.9 }}>
          <span className="bnav__icon">{it.icon}</span>
          <span className="t-b2">{it.label}</span>
          {it.badge && <span className="bnav__badge">{it.badge}</span>}
        </motion.button>
      ))}
    </nav>
  );
}

/* ------------------------------------------------------------------ */
/* Landlord — Listings and Messages (WF 2290:1533, 2293:3134)          */
/* ------------------------------------------------------------------ */

type ListTab = 'All' | 'Available now' | 'Drafts';

export function LandlordListings() {
  const nav = useNav<ScreenId>();
  const { state } = useStore();
  const { queue, mine, standing, view, open } = useMyListings();
  const addProperty = useAddListing();
  const [tab, setTab] = useState<ListTab>('All');
  const d = state.draft;
  const waiting = queue.filter(isWaiting).length;
  const rows = tab === 'Drafts' ? [] : mine.filter((l) => tab === 'All' || ['new', 'applicants'].includes(standing(l).kind));
  const showDraft = !d.published && (tab === 'Drafts' || tab === 'All');
  const draftSteps = [d.title && d.address, d.bedrooms, d.photos.length, d.rent, false].filter(Boolean).length;
  const sub = `${mine.length} ${mine.length === 1 ? 'property' : 'properties'} · ${waiting} awaiting review`;

  return (
    <Screen indicator="grey" footer={<LandlordBottomNav active="listings" />}>
      <div className="scroll inbox">
        <Header
          title="Listed properties"
          sub={sub}
          actions={
            <motion.button type="button" className="ll-addprop" whileTap={{ scale: 0.94 }} onClick={addProperty}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
                <path d="M12 5v14M5 12h14" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
              </svg>
              Add property
            </motion.button>
          }
        />
        <Tabs id="llist" tabs={['All', 'Available now', 'Drafts'] as ListTab[]} value={tab} onChange={setTab} />
        <div className="llist">
          <AnimatePresence mode="popLayout" initial={false}>
            {showDraft && (
              <motion.div layout key="draft" className="llist__card" role="button" tabIndex={0} onClick={() => nav.push('addListing1')} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ duration: 0.4, ease: spring }} whileTap={{ scale: 0.98 }}>
                <div className="llist__img">
                  <img src={d.photos[0] ?? '/figma/listing-hero.webp'} alt="" style={{ filter: 'grayscale(0.4)' }} />
                  <span className="verified-glass">
                    <span><IconLabel text="✏️ Draft" /></span>
                  </span>
                </div>
                <div className="llist__body">
                  <div className="llist__top">
                    <p className="llist__title">{d.title || 'Untitled listing'}</p>
                    <span className="llist__status llist__status--draft">Draft</span>
                  </div>
                  <p className="t-h4">{d.rent ? `₱${d.rent}` : '₱—'} / month</p>
                  <div className="llist__draft">
                    <i>
                      <motion.span initial={{ width: 0 }} animate={{ width: `${(draftSteps / 5) * 100}%` }} transition={{ duration: 0.6, ease: spring, delay: 0.2 }} />
                    </i>
                    {draftSteps} of 5 steps · Continue
                  </div>
                </div>
              </motion.div>
            )}
            {rows.map((l, i) => {
              const { kind, apps } = standing(l);
              const status = {
                new: { cls: 'new', label: 'New · Vacant' },
                occupied: { cls: 'good', label: 'Occupied' },
                pending: { cls: 'good', label: 'Pending move-in' },
                applicants: { cls: 'warn', label: `${apps.length} applicant${apps.length === 1 ? '' : 's'}` },
              }[kind];
              return (
                <motion.div
                  layout
                  key={l.id}
                  className="llist__card"
                  role="button"
                  tabIndex={0}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.4, ease: spring, delay: i * 0.05 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => open(l)}
                  onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && open(l)}
                >
                  <div className="llist__img">
                    <img src={l.id === 'cozy-loft' ? '/figma/listing-hero.webp' : l.image} alt="" loading="lazy" />
                    <span className="verified-glass">
                      {kind === 'new' ? (
                        <span><IconLabel text="✨ Just published" /></span>
                      ) : kind === 'occupied' ? (
                        <span><IconLabel text="🔑 Tenant since Mar" /></span>
                      ) : (
                        <>
                          <img src={(apps.find((a) => a.status === 'Approved') ?? apps.find(isWaiting) ?? apps[0]).avatar} width={20} height={20} alt="" />
                          <span className="llist__applicants">{kind === 'pending' ? 'Approved' : apps.length > 1 ? `+${apps.length - 1} applicants` : '1 applicant'}</span>
                        </>
                      )}
                    </span>
                    <MoreButton listing={l} onView={view} />
                  </div>
                  <div className="llist__body">
                    <div className="llist__top">
                      <p className="llist__title">{l.title}</p>
                      <span className={`llist__status llist__status--${status.cls}`}>{status.label}</span>
                    </div>
                    <p className="t-h4">{peso(l.price)} / month</p>
                    <div className="llist__row">
                      <span>{l.inclusion}</span>
                      <CardRating listing={l} />
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
          {!showDraft && rows.length === 0 && <p className="t-b2 c-grey empty-line">No drafts — tap Add property to start one.</p>}
        </div>
      </div>
    </Screen>
  );
}

type LMsgTab = 'All' | 'Unread' | 'Applications';

export function LandlordMessages() {
  const nav = useNav<ScreenId>();
  const { state } = useStore();
  const [tab, setTab] = useState<LMsgTab>('All');
  const [read, setRead] = useState<string[]>([]);
  const [query, setQuery] = useState<string | null>(null);
  /** Scores show only for people who have applied to her. */
  const queue = applicantQueue(state);
  const applicantNamed = (name: string) => queue.find((a) => a.name === name);
  const list = landlordThreads
    .map((t) => (t.name === 'Juan Dela Cruz' ? { ...t, property: listingById(shielaApplication(state)?.listingId ?? 'cozy-loft').title, ...conversationPreview(state.conversation, 'shiela') } : t))
    .filter((t) => (tab === 'Unread' ? t.unread && !read.includes(t.name) : tab === 'Applications' ? !!applicantNamed(t.name) : true))
    .filter((t) => !query || t.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <Screen indicator="grey" footer={<LandlordBottomNav active="messages" />}>
      <div className="scroll inbox">
        <Header title="Messages" actions={<RoundIcon src="/figma/icon-search-figma-18.svg" w={18} h={18} label="Search" onClick={() => setQuery((q) => (q === null ? '' : null))} />} />
        <AnimatePresence initial={false}>
          {query !== null && (
            <motion.input
              autoFocus
              className="msg-search"
              placeholder="Search tenants and applicants"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              initial={{ height: 0, opacity: 0, marginTop: -24 }}
              animate={{ height: 44, opacity: 1, marginTop: 0 }}
              exit={{ height: 0, opacity: 0, marginTop: -24 }}
            />
          )}
        </AnimatePresence>
        <Tabs id="lmsg" tabs={['All', 'Unread', 'Applications'] as LMsgTab[]} value={tab} onChange={setTab} />
        <div className="threads threads--ll">
          <AnimatePresence mode="popLayout" initial={false}>
            {list.map((t, i) => {
              const unread = t.unread && !read.includes(t.name);
              const score = applicantNamed(t.name)?.score;
              return (
                <motion.button
                  layout
                  key={t.name}
                  type="button"
                  className="thread"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -40 }}
                  transition={{ duration: 0.3, delay: i * 0.04 }}
                  onClick={() => {
                    setRead((r) => [...r, t.name]);
                    nav.push('chatThread', { params: { name: t.name } });
                  }}
                >
                  <span className="thread__avatar">
                    <img src={t.avatar} alt="" />
                  </span>
                  <span className="thread__body">
                    <span className="thread__top">
                      <b>{t.name}</b>
                      {score && <span className="thread__score">{score}</span>}
                    </span>
                    <span className="thread__prop">{t.property}</span>
                    <span className="thread__snippet">{t.snippet}</span>
                  </span>
                  <span className="thread__meta">
                    <span>{t.time}</span>
                    {unread && <motion.span className="thread__dot" layoutId={`ldot-${t.name}`} />}
                  </span>
                </motion.button>
              );
            })}
          </AnimatePresence>
          {list.length === 0 && <p className="t-b2 c-grey empty-line">No conversations here.</p>}
        </div>
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Landlord — Review applicant                                         */
/* ------------------------------------------------------------------ */

/** "88 · Strong" or "Building history": a label, never a bare number. */
export function ScoreChip({ a }: { a: Applicant }) {
  if (a.building) return <span className="score-chip score-chip--building">Building history</span>;
  const b = band(a.score);
  return <span className={`score-chip ${b === 'Strong' || b === 'Good' ? '' : 'score-chip--fair'}`}>{a.score} · {b}</span>;
}

export function ReviewApplicant() {
  const nav = useNav<ScreenId>();
  const { id = 'juan' } = useParams<{ id: string }>();
  const { state, decide } = useStore();
  const queue = applicantQueue(state);
  const a = queue.find((x) => x.id === id) ?? queue.find(isWaiting) ?? queue[0];
  const l = listingById(a.listingId);
  const isJuan = a.id === 'juan';
  const first = a.name.split(' ')[0];
  const app = shielaApplication(state) ?? state.application;
  const result = computeScore(isJuan && state.tenant.history === 'skipped' ? [] : applicantLedgers[a.id] ?? []);
  const lates = result.kind === 'scored' ? result.lates : [];
  const fading = lates.length === 0 ? '' : lates.length === 1 ? ` One late payment (${lates[0].month}) is fading.` : ` ${lates.length} late payments are fading.`;
  const status = a.status;
  const income = isJuan ? Number(app.work.income.replace(/\D/g, '')) || juan.income : a.income ? a.income : a.building ? 42000 : 38000 + a.score * 120;
  const rent = l.price;
  const ratio = income / rent;
  const [confirm, setConfirm] = useState<null | 'Approved' | 'Declined'>(null);
  const [profile, setProfile] = useState(false);
  const decided = status === 'Approved' || status === 'Declined';

  /** Card with a 44px header, Neutral/200 dividers and 32px rows (Figma `Stack` cards). */
  const Section = ({ title, children }: { title: string; children: ReactNode }) => (
    <div className="rvf-card">
      <p className="rvf-card__head">{title}</p>
      {children}
    </div>
  );
  const Row = ({ k, v }: { k: string; v: ReactNode }) => (
    <>
      <hr className="rvf-card__div" />
      <div className="rvf-card__row">
        <span>{k}</span>
        <span>{v}</span>
      </div>
    </>
  );

  return (
    <Screen>
      <div className="scroll rvf">
        <div className="rvf-head">
          <motion.button type="button" className="rvf-back" onClick={nav.back} whileTap={{ scale: 0.9 }} aria-label="Back">
            <ArrowLeft size={26} strokeWidth={2} color="#1e1e1e" />
          </motion.button>
          <div className="rvf-head__text">
            <p className="t-h3">Review applicant</p>
            <p className="t-b3 c-grey">{l.title}</p>
          </div>
        </div>

        <div className="applying rvf-listing">
          <div className="applying__img">
            <img src={l.image} alt="" />
          </div>
          <div className="applying__info">
            <p className="applying__kicker">Applying for:</p>
            <div className="applying__stack">
              <p className="t-b1-semibold c-primary applying__title">{l.title}</p>
              <p className="applying__row">
                <span className="t-b2-medium">{peso(rent)}/month</span>
                <img src="/figma/dot-grey-4.svg" width={4} height={4} alt="" />
                <span className="t-b2 c-grey">Up to {l.maxOccupants ?? 4} occupants</span>
              </p>
            </div>
            <p className="applying__row applying__row--small">
              {l.id === 'cozy-loft' || (/water/i.test(l.inclusion) && /electric/i.test(l.inclusion)) ? 'Utilities incl.' : l.inclusion}
              <img src="/figma/dot-grey-4.svg" width={4} height={4} alt="" />
              Place {ratingLabel(l)} · Host {l.landlord.rating.toFixed(2)}
            </p>
          </div>
        </div>

        <div className="rvf-stack">
          <motion.div className="rvf-profile" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: spring }}>
            <div className="rvf-profile__avatar">
              <img src={a.avatar} alt={a.name} />
            </div>
            <p className="rvf-profile__name">{a.name}</p>
            <div className="rvf-profile__chips">
              {['ID verified', 'Employment verified'].map((c) => (
                <span key={c} className="rvf-chip">
                  <img src="/figma/verified-chip.svg" width={16} height={16} alt="" />
                  {c}
                </span>
              ))}
            </div>
            <div className="rvf-score">
              <ScoreRing result={result} size={92} />
              <p className="t-b3 c-grey">
                {result.kind === 'scored'
                  ? `${result.onTime} of ${result.total} rent payments on time · ${result.streak}-month streak.${fading}`
                  : `New to renting. No history yet, which is not the same as a bad history.`}
              </p>
            </div>
            <motion.button type="button" className="rvf-profile__btn" whileTap={{ scale: 0.96 }} onClick={() => setProfile(true)}>
              Why this score?
            </motion.button>
          </motion.div>

          <Section title="Decision summary">
            <Row k="Reliability" v={<ScoreChip a={a} />} />
            <Row k="Monthly income" v={peso(income)} />
            <Row
              k="Rent-to-income"
              v={
                <span className="ratio">
                  <span className={`ratio__dot ${ratio >= 3 ? 'is-good' : 'is-warn'}`} />
                  {ratio.toFixed(1)}× rent
                </span>
              }
            />
            <Row k="Employment" v={isJuan ? `${app.work.years}, ${app.work.employer.replace(' Inc.', '')}` : a.building ? '6 months, BPO' : '1 year, private sector'} />
            <Row k="Documents" v="2 of 2 checked" />
          </Section>

          <Section title="Tenancy details">
            <Row k="Move-in date" v={isJuan ? app.moveIn.replace('September', 'Sept') : 'Oct 1, 2026'} />
            <Row k="Occupants" v={isJuan ? app.about.occupants : '2 adults'} />
            <Row k="Lease length" v="12 months" />
          </Section>

          <Section title="Documents">
            {[
              { t: "Driver's license", s: 'Verified Aug 5', icon: <Truck size={16} strokeWidth={2} color="#1e1e1e" /> },
              { t: 'Payslip (3 months)', s: 'Uploaded Aug 5', icon: <FileText size={16} strokeWidth={2} color="#1e1e1e" /> },
            ].map((d) => (
              <div key={d.t} className="rvf-doc-wrap">
                <hr className="rvf-card__div" />
                <div className="rvf-doc">
                  <span className="rvf-doc__icon">{d.icon}</span>
                  <span className="rvf-doc__text">
                    <b>{d.t}</b>
                    <small>{d.s}</small>
                  </span>
                  <button type="button" className="rvf-doc__view" onClick={() => toast(`Opening ${d.t} · watermark applied`)}>
                    View
                  </button>
                </div>
              </div>
            ))}
          </Section>

          <div className="rvf-message">
            <p>Message from {first}</p>
            <div className="rvf-message__box">{isJuan ? app.message : 'Hello! I’m interested in your place and can move in next month.'}</div>
          </div>

          <p className="rvf-note">You decide. The score is one input, next to income, documents and your conversation with {first}.</p>
          <AnimatePresence mode="wait" initial={false}>
            {decided ? (
              <motion.div key="decided" className={`decided decided--${status === 'Approved' ? 'good' : 'bad'}`} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                {status === 'Approved' ? '✓ You approved this applicant' : '✕ You declined this applicant'}
                <button type="button" onClick={() => decide(a.id, 'Under review')}>
                  Undo
                </button>
              </motion.div>
            ) : (
              <motion.div key="actions" className="rvf-actions" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <motion.button type="button" className="decide-btn decide-btn--dark" whileTap={{ scale: 0.96 }} onClick={() => setConfirm('Declined')}>
                  Decline
                </motion.button>
                <motion.button type="button" className="decide-btn" whileTap={{ scale: 0.96 }} onClick={() => setConfirm('Approved')}>
                  Approve
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
          <motion.button type="button" className="rvf-msg-btn" whileTap={{ scale: 0.98 }} onClick={() => nav.push('chatThread', { params: { name: a.name } })}>
            Message {first} before deciding
          </motion.button>
        </div>
      </div>

      <ConfirmDialog
        open={!!confirm}
        title={confirm === 'Approved' ? `Approve ${first}?` : `Decline ${first}?`}
        body={confirm === 'Approved' ? 'They’ll be notified right away and the listing will be marked as pending move-in.' : 'They’ll get a kind note. This won’t affect their Reliability Score.'}
        confirmLabel={confirm === 'Approved' ? 'Approve' : 'Decline'}
        danger={confirm === 'Declined'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const d = confirm!;
          setConfirm(null);
          decide(a.id, d);
          nav.push('landlordApproved', { transition: 'smart', params: { id: a.id } });
        }}
      />
      <Overlay open={profile} onClose={() => setProfile(false)}>
        <div className="score-sheet">
          <p className="t-h2">Why this score</p>
          <p className="t-b2 c-grey">The same breakdown {first} sees. It informs your decision; it doesn’t make it.</p>
          <ScoreFactors result={result} who={first} />
          <Button onClick={() => setProfile(false)}>Done</Button>
        </div>
      </Overlay>
    </Screen>
  );
}

function ConfirmDialog({ open, title, body, confirmLabel, danger, onCancel, onConfirm }: { open: boolean; title: string; body: string; confirmLabel: string; danger?: boolean; onCancel: () => void; onConfirm: () => void }) {
  return (
    <Portal>
      <AnimatePresence>
        {open && (
          <div className="sys-alert" role="alertdialog">
            <motion.div className="sys-alert__scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCancel} />
            <motion.div className="confirm" initial={{ opacity: 0, scale: 0.92, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ type: 'spring', stiffness: 400, damping: 30 }}>
              <p className="t-h3">{title}</p>
              <p className="t-b2 c-grey">{body}</p>
              <div className="confirm__row">
                <Button variant="secondary" size="md" onClick={onCancel}>
                  Cancel
                </Button>
                <Button size="md" className={danger ? 'btn--back' : ''} onClick={onConfirm}>
                  {confirmLabel}
                </Button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </Portal>
  );
}

/* ------------------------------------------------------------------ */
/* Landlord — Approved / Declined                                      */
/* ------------------------------------------------------------------ */

export function LandlordApproved() {
  const nav = useNav<ScreenId>();
  const { id = 'juan' } = useParams<{ id: string }>();
  const { state } = useStore();
  const queue = applicantQueue(state);
  const a = queue.find((x) => x.id === id) ?? queue.find((x) => x.status === 'Approved') ?? queue[0];
  const l = listingById(a.listingId);
  const approved = a.status !== 'Declined';
  useEffect(() => {
    const t = setTimeout(() => toast(`${a.name.split(' ')[0]} has been notified`), 900);
    return () => clearTimeout(t);
  }, [a.name]);

  return (
    <Screen tone="light" indicator="dark" backdrop={<div className="sent__hero approved__hero"><img src={l.image} alt="" /></div>}>
      <motion.button type="button" className="glass-round approved__back" whileTap={{ scale: 0.9 }} onClick={nav.back} aria-label="Back">
        <img src="/figma/glass-arrow-left-24.svg" width={24} height={24} alt="" />
      </motion.button>
      {approved ? (
        <SuccessBadge />
      ) : (
        <motion.div className="approved__pending is-declined" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.1 }}>
          ✕
        </motion.div>
      )}
      <div className="approved__body">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.5, ease: spring }}>
          <h1 className="t-title-3">{approved ? 'Application approved!' : 'Application declined'}</h1>
          <p className="t-h4-regular c-grey approved__sub">{approved ? 'Tenant will be notified of your approval.' : `${a.name.split(' ')[0]} will receive a kind note from you.`}</p>
        </motion.div>
        <motion.div className="applying" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.5, ease: spring }}>
          <div className="applying__img">
            <img src={l.image} alt="" />
          </div>
          <div className="applying__info">
            <p className="applying__kicker">Applying for:</p>
            <p className="t-b1-semibold c-primary applying__title">{l.title}</p>
            <p className="applying__row">
              <span className="t-b2-medium">{peso(l.price)}/month</span>
              <img src="/figma/dot-grey-4.svg" width={4} height={4} alt="" />
              <span className="t-b2 c-grey">{l.maxOccupants ?? 4} occupants</span>
            </p>
            <p className="applying__row applying__row--small">
              {l.id === 'cozy-loft' ? 'Water & electricity included' : l.inclusion}
              <img src="/figma/dot-grey-4.svg" width={4} height={4} alt="" />
              {ratingLabel(l)}
            </p>
          </div>
        </motion.div>
        <motion.div className="sent__buttons" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55, duration: 0.5, ease: spring }}>
          <Button onClick={() => nav.push('chatThread', { params: { name: a.name } })}>Message applicant</Button>
          <Button variant="secondary" className="btn--outline-light" onClick={() => nav.reset(['landlordDashboard'], { transition: 'push' })}>
            Back to dashboard
          </Button>
        </motion.div>
      </div>
    </Screen>
  );
}
