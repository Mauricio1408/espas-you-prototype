import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ChevronDown, ExternalLink, RotateCcw } from 'react-feather';
import { useEffect, useMemo, useRef, useState } from 'react';
import { listingById } from '../data/mock';
import { Navigator, type Entry, type NavApi } from '../nav/Navigator';
import { pathTo, registry, screenIds, type Journey, type ScreenId } from '../screens/registry';
import { isTenantVerified, setStayIn, shielaApplication, useStore, useTenantScore, withSample } from '../state/store';
import { scoreLabel } from '../data/score';
import { DUR } from '../lib/motion';
import { Device } from './Device';

const FIGMA_FILE = 'https://www.figma.com/design/lPeEnqhDEuaoXA6W6Ot3Uq/Espas.you-V2';
const REPO = 'https://github.com/Mauricio1408/espas-you-prototype';

const journeyStart: Record<Journey, ScreenId[]> = {
  tenant: ['splash'],
  landlord: pathTo('roleSelectionLandlord' as ScreenId),
};

/** Sections in the order a person meets them; the numbers follow the Figma file. */
/** Where Juan's approved stay is in time. Stands in for months passing. */
const STAYS = [
  { id: undefined, label: 'Approved' },
  { id: 'movedIn', label: 'Moved in' },
  { id: 'ended', label: 'Lease ended' },
] as const;

const FLOW = ['01', '02', '03', '04', '06', '07', '05', '08'];
const sectionName = (s: string) => s.replace(/^\d+ /, '').replace(/ \(.*\)$/, '');

const MOTION = [
  ['Forward step', 'Push left', DUR.push],
  ['Tab switch', 'Smart animate', DUR.smart],
  ['Overlay, success', 'Dissolve', DUR.dissolve],
] as const;

function useIsMobile() {
  const q = '(max-width: 699px)';
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return m;
}

export function Shell() {
  const nav = useRef<NavApi<ScreenId> | null>(null);
  const [stack, setStack] = useState<Entry<ScreenId>[]>([]);
  const [journey, setJourney] = useState<Journey>('tenant');
  const [navKey, setNavKey] = useState(0);
  const [drawer, setDrawer] = useState(false);
  const mobile = useIsMobile();
  const { state, reset, update } = useStore();
  const tenantScore = useTenantScore();

  const current = stack[stack.length - 1]?.screen ?? 'splash';
  const meta = registry[current];
  // The list opens at the section on screen; a tap can open another or fold it.
  const [picked, setPicked] = useState<{ at: string; open: string | null } | null>(null);
  const openSection = picked?.at === meta.section ? picked.open : meta.section;

  const sections = useMemo(() => {
    const out = new Map<string, ScreenId[]>();
    for (const id of screenIds) {
      const m = registry[id];
      if (m.journey !== 'shared' && m.journey !== journey) continue;
      out.set(m.section, [...(out.get(m.section) ?? []), id]);
    }
    return [...out.entries()].sort((a, b) => FLOW.indexOf(a[0].slice(0, 2)) - FLOW.indexOf(b[0].slice(0, 2)));
  }, [journey]);

  const startJourney = (j: Journey) => {
    setJourney(j);
    update((s) => ({ ...s, role: j, rowSwiped: false }));
    setNavKey((k) => k + 1);
  };

  const jump = (id: ScreenId) => {
    const j = registry[id].journey;
    if (j !== 'shared' && j !== journey) setJourney(j);
    // These screens only exist once Juan has applied (or been approved).
    if (['apply5', 'applicationStatus', 'rateStay', 'reviewApplicant', 'landlordApproved'].includes(id)) update((s) => withSample(s, ['rateStay', 'applicationStatus', 'landlordApproved'].includes(id)));
    // Rating opens when the lease ends.
    if (id === 'rateStay') update((s) => setStayIn(s, 'ended'));
    nav.current?.reset(pathTo(id), { transition: 'dissolve' });
    setDrawer(false);
  };

  const app = (
    <Device bezel={!mobile}>
      <Navigator<ScreenId>
        key={navKey}
        initial={journeyStart[journey]}
        apiRef={nav}
        onChange={setStack}
        render={(id) => {
          const C = registry[id].component;
          return <C />;
        }}
      />
    </Device>
  );

  const appStatus = {
    none: 'Not applied',
    submitted: 'Under review',
    approved: 'Approved',
    declined: 'Declined',
  }[state.application.status];

  // Juan's approved stay with Shiela: the one the Stay control moves through time.
  const stayApp = shielaApplication(state);
  const canMove = stayApp?.status === 'approved';
  const setStay = (stay: (typeof STAYS)[number]['id']) => {
    update((s) => setStayIn(s, stay));
    if (journey === 'tenant') nav.current?.reset(pathTo('applicationStatus'), { transition: 'dissolve', params: { id: stayApp?.listingId } });
  };

  const linked = state.tenant.history === 'linked';

  const panel = (
    <aside className="panel">
      <header className="panel__head">
        <div className="panel__brand">
          <img src="/figma/logo-red.svg" width={36} height={36} alt="" />
          <div>
            <img src="/figma/wordmark-red.svg" width={104} height={19} alt="Espas.you" />
            <p className="panel__kicker">Interactive prototype</p>
          </div>
        </div>
        <div className="segmented" role="group" aria-label="Journey">
          {(['tenant', 'landlord'] as Journey[]).map((j) => (
            <button key={j} type="button" aria-pressed={journey === j} className={journey === j ? 'is-active' : ''} onClick={() => startJourney(j)}>
              {journey === j && <motion.span layoutId="seg" className="segmented__thumb" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <span>{j === 'tenant' ? 'Tenant journey' : 'Landlord journey'}</span>
            </button>
          ))}
        </div>
      </header>

      <div className="panel__body">
        <section className="panel__section">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={current} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
              <p className="panel__label">{sectionName(meta.section)}</p>
              <h2 className="panel__title">{meta.title}</h2>
              {meta.note && <p className="panel__note">{meta.note}</p>}
              <a className="panel__link" href={`${FIGMA_FILE}?node-id=${meta.figma.replace(':', '-')}`} target="_blank" rel="noreferrer">
                Open this screen in Figma
                <ExternalLink size={14} aria-hidden />
              </a>
            </motion.div>
          </AnimatePresence>
          <div className="panel__actions">
            <button className="ghost-btn" onClick={() => nav.current?.back()} disabled={stack.length < 2}>
              <ArrowLeft size={16} aria-hidden />
              Back
            </button>
            <button className="ghost-btn" onClick={() => startJourney(journey)}>
              <RotateCcw size={15} aria-hidden />
              Restart
            </button>
          </div>
        </section>

        <section className="panel__section">
          <h3 className="panel__heading">Demo data</h3>
          <p className="panel__hint">Both journeys share this. Apply as Juan, then switch sides to approve him as Shiela.</p>
          <dl className="state-list">
            <div>
              <dt>Application</dt>
              <dd className={`state-pill state-pill--${state.application.status}`}>{appStatus}</dd>
            </div>
            <div>
              <dt>Home</dt>
              <dd>{listingById(state.application.listingId).title}</dd>
            </div>
            <div>
              <dt>Juan’s score</dt>
              <dd>{scoreLabel(tenantScore)}</dd>
            </div>
            <div>
              <dt>Juan’s ID</dt>
              <dd>{isTenantVerified(state) ? 'Verified' : 'Skipped, can’t send'}</dd>
            </div>
            <div>
              <dt>Shiela’s ID</dt>
              <dd>{state.landlord.verification === 'verified' ? 'Verified' : 'Skipped, can’t publish'}</dd>
            </div>
            <div>
              <dt>Saved homes</dt>
              <dd>{state.favorites.length}</dd>
            </div>
          </dl>
          <fieldset className="stay-control" disabled={!canMove}>
            <legend>
              Stay
              <small>{canMove ? 'Moves the approved stay through the lease' : 'Opens once Shiela approves Juan'}</small>
            </legend>
            <div className="segmented segmented--three">
              {STAYS.map(({ id, label }) => (
                <button key={label} type="button" aria-pressed={canMove && stayApp.stay === id} className={canMove && stayApp.stay === id ? 'is-active is-filled' : ''} onClick={() => setStay(id)}>
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <button
            type="button"
            role="switch"
            aria-checked={linked}
            className="panel-switch"
            onClick={() => update((s) => ({ ...s, tenant: { ...s.tenant, history: linked ? 'skipped' : 'linked' } }))}
          >
            <span>
              Juan has rent history
              <small>Off shows him as Building history</small>
            </span>
            <i aria-hidden />
          </button>
          <button
            className="ghost-btn"
            onClick={() => {
              reset();
              startJourney(journey);
            }}
          >
            Reset demo data
          </button>
        </section>

        <section className="panel__section">
          <h3 className="panel__heading">Screens</h3>
          <div className="index">
            {sections.map(([section, ids]) => {
              const open = section === openSection;
              return (
                <div key={section} className={`index-group ${open ? 'is-open' : ''}`}>
                  <button type="button" className="index-group__head" aria-expanded={open} onClick={() => setPicked({ at: meta.section, open: open ? null : section })}>
                    <span>{sectionName(section)}</span>
                    <small>{ids.length}</small>
                    <ChevronDown size={16} aria-hidden />
                  </button>
                  <div className="index-group__list" hidden={!open}>
                    {ids.map((id) => (
                      <button key={id} className={`index-item ${id === current ? 'is-current' : ''}`} aria-current={id === current ? 'true' : undefined} onClick={() => jump(id)}>
                        {registry[id].title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel__section">
          <h3 className="panel__heading">Motion</h3>
          <dl className="state-list">
            {MOTION.map(([when, how, d]) => (
              <div key={when}>
                <dt>{when}</dt>
                <dd>
                  {how} · {d * 1000} ms
                </dd>
              </div>
            ))}
          </dl>
          <p className="panel__hint">Back plays the opening move in reverse. Click an empty spot on the phone to flash its hotspots.</p>
        </section>
      </div>

      <footer className="panel__foot">
        <a href={FIGMA_FILE} target="_blank" rel="noreferrer">
          Figma file
          <ExternalLink size={14} aria-hidden />
        </a>
        <a href={REPO} target="_blank" rel="noreferrer">
          Source code
          <ExternalLink size={14} aria-hidden />
        </a>
      </footer>
    </aside>
  );

  if (mobile) {
    return (
      <div className="shell shell--mobile">
        {app}
        <button className="drawer-tab" onClick={() => setDrawer(true)} aria-label="Open screen index">
          <span />
          <span />
          <span />
        </button>
        <AnimatePresence>
          {drawer && (
            <>
              <motion.div className="drawer-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
              <motion.div
                className="drawer"
                initial={{ x: '100%' }}
                animate={{ x: 0 }}
                exit={{ x: '100%' }}
                transition={{ duration: 0.32, ease: [0.32, 0.72, 0, 1] }}
              >
                {panel}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="shell">
      {panel}
      {app}
    </div>
  );
}
