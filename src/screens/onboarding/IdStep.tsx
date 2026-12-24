import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Image as ImageIcon, X } from 'react-feather';
import { HomeIndicator, Screen, StatusBar } from '../../components/Chrome';
import { BackLink, PrimaryWithSkip, ProgressBar, RadioCard, RovingGroup, TitleBlock } from '../../components/Controls';
import { toast } from '../../components/Feed';
import { DUR, EASE } from '../../lib/motion';
import { useDialog } from '../../lib/useDialog';
import { Portal, useNav, useParams } from '../../nav/Navigator';
import { freshTenant, useStore, type Role } from '../../state/store';
import type { ScreenId } from '../registry';
import { rise } from './Onboarding';
import '../landlord/landlord.css';

/* ------------------------------------------------------------------ */
/* Form frame — header fixed, form scrolls, CTA pinned                 */
/* ------------------------------------------------------------------ */

export function FormFrame({ step, total, children, cta, ctaSpace = 125 }: { step?: number; total?: number; children: ReactNode; cta: ReactNode; ctaSpace?: number }) {
  const nav = useNav();
  return (
    <Screen indicator="grey">
      <div className="step__back" style={{ left: 28, top: 19 }}>
        <BackLink onClick={nav.back} />
      </div>
      {step && (
        <div className="step-scroll__progress" style={{ top: 79 }}>
          <ProgressBar step={step} total={total} />
        </div>
      )}
      <div className="scroll ll-scroll" style={{ bottom: ctaSpace }}>
        <div className="ll-content">{children}</div>
      </div>
      <div className="ll-cta">{cta}</div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Verify identity — the same check and camera for tenant and landlord */
/* ------------------------------------------------------------------ */

const ID_TYPES = ["Driver's license", 'Passport', 'PhilSys Card'];

/** Opened outside onboarding: why the ID is needed right now. Finishing returns to where it was asked. */
export type IdGate = 'publish' | 'send' | 'profile';
const GATE: Record<IdGate, { kicker: string; body: string; done: string }> = {
  publish: { kicker: 'Before you publish', body: 'Publishing needs a verified ID. Your draft is saved.', done: 'ID verified · you can publish now' },
  send: { kicker: 'Before you send', body: 'Sending an application needs a verified ID. Your answers are saved.', done: 'ID verified · you can send now' },
  profile: { kicker: 'Your profile', body: 'You need this to send an application and earn the Verified badge.', done: 'ID verified' },
};
const STEP = {
  tenant: { kicker: '6 / 6', step: 6, total: 6, body: 'You need this to send an application and earn the Verified badge. You can skip it and do it later.', next: 'reliabilityScore' },
  landlord: { kicker: '4 / 5', step: 4, total: 5, body: 'You need this to publish a listing and earn the Verified badge. You can skip it and do it later.', next: 'landlordNotifications' },
} as const satisfies Record<Role, { kicker: string; step: number; total: number; body: string; next: ScreenId }>;

export function VerifyIdentity({ role, autoScan = false }: { role: Role; autoScan?: boolean }) {
  const nav = useNav<ScreenId>();
  const { state, update } = useStore();
  const person = state[role];
  const [idType, setIdType] = useState(person.idType);
  const [scan, setScan] = useState<null | ScanSide>(autoScan ? 'front' : null);
  const captured = person.idFront && person.idBack;
  const { gate } = useParams<{ gate: IdGate }>();
  const why = gate && GATE[gate];
  const step = STEP[role];
  const patch = (p: Partial<Pick<typeof person, 'idType' | 'idFront' | 'idBack' | 'verification'>>) => update((s) => ({ ...s, [role]: { ...s[role], ...p } }));

  const verify = () => {
    patch({ verification: 'verified' });
    if (!why) return nav.push(step.next);
    toast(why.done);
    nav.back();
  };
  const skip = () => {
    if (why) return nav.back();
    patch({ verification: 'skipped' });
    // Nobody unverified can have sent an application, so the demo ones go too.
    if (role === 'tenant') update(freshTenant);
    nav.push(step.next);
  };

  return (
    <FormFrame
      step={why ? undefined : step.step}
      total={step.total}
      cta={
        <PrimaryWithSkip
          label={captured ? 'Submit' : 'Next'}
          skipLabel={why ? 'Not now' : 'Skip this process'}
          onPrimary={() => (captured ? verify() : setScan(person.idFront ? 'back' : 'front'))}
          onSkip={skip}
        />
      }
    >
      <motion.div {...rise()}>
        <TitleBlock subtitle={why?.kicker ?? step.kicker} title="Verify your identity" description={why?.body ?? step.body} />
      </motion.div>
      <motion.div className="ll-fields" {...rise(0.06)}>
        <p className="t-h4">Upload a valid ID</p>
        {/* Picking a type opens the camera, so arrows only move; Space or Enter picks. */}
        <RovingGroup label="Type of ID" className="ll-ids" follow={false}>
          {ID_TYPES.map((t) => (
            <RadioCard
              key={t}
              label={t}
              selected={idType === t}
              onSelect={() => {
                setIdType(t);
                if (t !== person.idType) patch({ idType: t, idFront: false, idBack: false });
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
        </RovingGroup>
        <p className="ll-privacy">
          Your info is handled according to our <u>Privacy Policy</u>. Learn more about identity verification.
        </p>
      </motion.div>
      <IdScanModal
        side={scan}
        idType={idType}
        onClose={() => setScan(null)}
        onCaptured={(side) => patch({ idType, [side === 'front' ? 'idFront' : 'idBack']: true })}
        onNext={(side) => {
          if (side === 'front') return setScan('back');
          setScan(null);
          toast('ID captured · ready to submit');
        }}
      />
    </FormFrame>
  );
}

export const TenantVerify = () => <VerifyIdentity role="tenant" />;
export const TenantIdScan = () => <VerifyIdentity role="tenant" autoScan />;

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

/** `ID Scan — Front/Back`: full-screen camera. Slides up over the step, leaves the same way. */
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
  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);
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
  const dialog = useDialog(close);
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
      {...dialog}
      initial={reduced ? { opacity: 0 } : { y: '100%' }}
      animate={reduced ? { opacity: 1 } : { y: 0 }}
      exit={reduced ? { opacity: 0 } : { y: '100%' }}
      transition={{ duration: DUR.push, ease: EASE }}
    >
      <StatusBar tone="light" />
      <div className="idscan__head">
        <motion.button type="button" className="idscan__close" onClick={close} whileTap={{ scale: 0.9 }} aria-label="Close">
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
