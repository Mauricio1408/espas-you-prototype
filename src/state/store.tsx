import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { computeScore, juanLedger, type ScoreResult } from '../data/score';
import { allListings, applicants, defaultFavorites, isShielas, juan, landlords, listingById, photos, shiela, type Applicant, type ApplicantStatus, type Landlord, type Listing } from '../data/mock';

/**
 * Live mock state shared by both journeys. The tenant's application flows
 * into the landlord's dashboard, and the landlord's decision flows back to
 * the tenant — the same handshake the product is built around. Persisted to
 * localStorage so a reviewer can switch journeys without losing progress.
 */

export type Role = 'tenant' | 'landlord';

export type ChatMessage = { from: 'juan' | 'shiela'; text: string };

/** Juan ↔ Shiela conversation — one source, rendered from either side. */
export const seedConversation: ChatMessage[] = [
  { from: 'juan', text: 'Is the unit still available for August?' },
  { from: 'shiela', text: 'Hi Juan! Yes, it’s still available 😊' },
];
/** Sent back once Juan really applies, never before. */
const RECEIPT = 'Thanks for applying, Juan. Your documents look complete, reviewing tonight.';
const DECISION = /Congrats Juan|another applicant/;

export type ListingDraft = {
  title: string;
  type: string;
  address: string;
  city: string;
  transit: string;
  bedrooms: number;
  bathrooms: number;
  occupants: number;
  furnishing: string;
  amenities: string[];
  photos: string[];
  rent: string;
  deposit: string;
  advance: string;
  utilities: string[];
  minLease: string;
  available: string;
  /** The accuracy checkbox. Any edit clears it. */
  confirmed: boolean;
  published: boolean;
};

export const initialDraft: ListingDraft = {
  title: 'Studio near Ayala MRT',
  type: 'Studio',
  address: 'Unit 12B, Ayala Avenue',
  city: 'Makati',
  transit: '5 min walk to Ayala MRT',
  bedrooms: 1,
  bathrooms: 1,
  occupants: 2,
  furnishing: 'Fully furnished',
  amenities: ['Air conditioning', 'Fast Wi-Fi', 'Pet-friendly'],
  photos: [photos.studioWhite, photos.studioMinimal],
  rent: '14,200',
  deposit: '2 months',
  advance: '1 month',
  utilities: ['Water'],
  minLease: '6 months',
  available: 'September 1, 2026',
  confirmed: false,
  published: false,
};

/** "Available September 1": the draft's own date, without the year. */
export const availability = (d: ListingDraft) => `Available ${d.available.replace(/, \d{4}$/, '')}`;

/** Turns a published draft into a listing the rest of the app can render. */
export function draftToListing(d: ListingDraft): Listing {
  return {
    id: 'shiela-new',
    title: d.title,
    location: `${d.type} in ${d.city} City, Philippines`,
    price: Number(d.rent.replace(/\D/g, '')) || 0,
    inclusion: d.utilities.length ? `${d.utilities.join(' & ')} included` : 'Utilities not included',
    rating: 0, // shown as "New" until someone reviews it
    reviews: 0,
    image: d.photos[0] ?? photos.studioWhite,
    gallery: d.photos.length ? d.photos : [photos.studioWhite],
    status: availability(d),
    landlord: landlords.shiela,
    maxOccupants: d.occupants,
    details: {
      type: d.type,
      city: d.city,
      transit: d.transit,
      bedrooms: d.bedrooms,
      bathrooms: d.bathrooms,
      furnishing: d.furnishing,
      amenities: d.amenities,
      depositMonths: parseInt(d.deposit) || 0,
      advanceMonths: parseInt(d.advance) || 0,
      utilities: d.utilities,
      minLease: d.minLease,
    },
  };
}

function syncPublished(d: ListingDraft) {
  const i = allListings.findIndex((l) => l.id === 'shiela-new');
  if (i >= 0) allListings.splice(i, 1);
  if (d.published) allListings.push(draftToListing(d));
}

/** Monthly-rent filter ceiling; the top of the slider means 'and up'. */
export const PRICE_MAX = 40000;

export type Application = {
  status: 'none' | 'submitted' | 'approved' | 'declined';
  listingId: string;
  about: { name: string; phone: string; email: string; address: string; occupants: string; gender: string };
  work: { employer: string; jobTitle: string; income: string; years: string };
  /** The ID itself is checked once, on the profile (`tenant.verification`). */
  docs: { payslip: boolean };
  moveIn: string;
  message: string;
  submittedAt: string | null;
  viewing?: boolean;
  consent?: boolean;
  /** After approval: unset until move-in. Ratings open once the lease has ended. */
  stay?: 'movedIn' | 'ended';
};

/** Skipping the ID step means no Verified badge, and no sending or publishing until it is done. */
type IdCheck = { idType: string; idFront: boolean; idBack: boolean; verification: 'verified' | 'skipped' };

export type AppState = {
  role: Role | null;
  signedIn: boolean;
  tenant: {
    location: string;
    firstName: string;
    lastName: string;
    birthday: string;
    gender: string;
    phone: string;
    email: string;
    preferences: string[];
    budget: [number, number];
    notifications: boolean | null;
    /** Rent history linked for the Reliability Score. 'skipped' = Building history. */
    history: 'linked' | 'skipped';
  } & IdCheck;
  favorites: string[];
  /** True after the first real swipe on a listing row; retires the slide hint. */
  rowSwiped: boolean;
  /** Rate-your-stay draft: property and host are rated separately, published double-blind. */
  review: { property: Record<string, number>; host: Record<string, number>; submitted: boolean; comment?: string };
  filters: { moveIn: string | null; verifiedOnly: boolean; types: string[]; amenities: string[]; price: [number, number] };
  conversation: ChatMessage[];
  draft: ListingDraft;
  /** The application being written or sent last. */
  application: Application;
  /** Earlier applications. Starting a new one never overwrites a sent one. */
  past: Application[];
  landlord: {
    firstName: string;
    lastName: string;
    phone: string;
    address: string;
    emergency: { name: string; phone: string; address: string; relation: string };
    notifications: boolean | null;
    decisions: Record<string, ApplicantStatus>;
  } & IdCheck;
};

const demoId: IdCheck = { idType: "Driver's license", idFront: false, idBack: false, verification: 'verified' }; // the demo starts after onboarding

const blankApplication: Application = {
  status: 'none',
  listingId: 'cozy-loft',
  about: { name: juan.name, phone: juan.phone, email: juan.email, address: juan.address, occupants: juan.occupants, gender: 'Male' },
  work: { employer: juan.employer, jobTitle: juan.jobTitle, income: '68,500', years: juan.years },
  docs: { payslip: false },
  moveIn: juan.moveIn,
  message: juan.message,
  submittedAt: null,
};

export const initialState: AppState = {
  role: null,
  signedIn: false,
  tenant: {
    location: 'Manila City, Philippines',
    firstName: juan.firstName,
    lastName: juan.lastName,
    birthday: 'January 14, 1998',
    gender: 'Male',
    phone: juan.phone,
    email: juan.email,
    preferences: [], // Figma Interests frame shows the default state: nothing chosen
    budget: [12000, 20000],
    notifications: null,
    history: 'linked',
    ...demoId,
  },
  favorites: defaultFavorites,
  rowSwiped: false,
  review: { property: {}, host: {}, submitted: false },
  filters: { moveIn: null, verifiedOnly: false, types: [], amenities: [], price: [0, PRICE_MAX] },
  conversation: seedConversation,
  draft: initialDraft,
  application: blankApplication,
  past: [
    { ...blankApplication, listingId: 'spacious-3br', status: 'submitted', viewing: true },
    { ...blankApplication, listingId: 'river-studio', status: 'submitted' },
  ],
  landlord: {
    firstName: shiela.firstName,
    lastName: shiela.lastName,
    phone: shiela.phone,
    address: shiela.address,
    emergency: shiela.emergency,
    ...demoId,
    notifications: null,
    decisions: Object.fromEntries(applicants.map((a) => [a.id, a.status])),
  },
};

/* ---------- Rules both roles share ---------- */

/** Every application Juan has actually sent, newest first. */
export const sentApplications = (s: AppState) => (s.application.status === 'none' ? s.past : [s.application, ...s.past]);
export const applicationFor = (s: AppState, listingId: string) => sentApplications(s).find((a) => a.listingId === listingId);
/** Juan reaches Shiela only through a home that is hers. */
export const shielaApplication = (s: AppState) => sentApplications(s).find((a) => isShielas(listingById(a.listingId)));
/** Every other landlord in the demo is verified; Shiela's badge follows her ID step. */
export const isTenantVerified = (s: AppState) => s.tenant.verification === 'verified';
export const isVerified = (s: AppState, l: Landlord) => l.name !== landlords.shiela.name || s.landlord.verification === 'verified';

/** Shiela's applicants with their live status, home and score. Juan is absent until he applies to her. */
export function applicantQueue(s: AppState): Applicant[] {
  const mine = shielaApplication(s);
  const score = computeScore(s.tenant.history === 'skipped' ? [] : juanLedger);
  return applicants
    .filter((a) => a.id !== 'juan' || mine)
    .map((a) => ({ ...a, status: s.landlord.decisions[a.id] ?? a.status }))
    .map((a) => (a.id !== 'juan' || !mine ? a : { ...a, listingId: mine.listingId, score: score.kind === 'scored' ? score.score : 0, building: score.kind !== 'scored' }));
}
export const isWaiting = (a: Applicant) => a.status === 'Under review' || a.status === 'Pending';

function startApplicationIn(s: AppState, listingId: string): AppState {
  const cur = s.application;
  if (cur.listingId === listingId) return s;
  const host = listingById(listingId).landlord.name.split(' ')[0];
  return {
    ...s,
    past: cur.status === 'none' ? s.past : [cur, ...s.past],
    application: { ...cur, listingId, status: 'none', submittedAt: null, viewing: false, consent: false, stay: undefined, message: cur.message.replace(/^Hi \w+!/, `Hi ${host}!`) },
  };
}

/** Juan starts over as someone who has sent nothing: what skipping the ID step leaves him with. */
export const freshTenant = (s: AppState): AppState => ({
  ...s,
  past: [],
  application: { ...s.application, status: 'none', submittedAt: null, viewing: false, consent: false, stay: undefined },
  review: initialState.review,
  conversation: seedConversation,
  landlord: { ...s.landlord, decisions: { ...s.landlord.decisions, juan: initialState.landlord.decisions.juan } },
});

export function submitApplicationIn(s: AppState, patch: Partial<Application> = {}): AppState {
  const application: Application = { ...s.application, ...patch, status: 'submitted', submittedAt: 'Today, 9:41 AM', stay: undefined };
  if (!isShielas(listingById(application.listingId))) return { ...s, application };
  return {
    ...s,
    application,
    landlord: { ...s.landlord, decisions: { ...s.landlord.decisions, juan: 'Under review' } },
    conversation: [...s.conversation, { from: 'juan', text: application.message }, { from: 'shiela', text: RECEIPT }],
  };
}

function decideIn(s: AppState, id: string, status: ApplicantStatus): AppState {
  const landlord = { ...s.landlord, decisions: { ...s.landlord.decisions, [id]: status } };
  if (id !== 'juan') return { ...s, landlord };
  const target = shielaApplication(s);
  if (!target) return s; // nothing to decide until he applies
  const next = (a: Application): Application => (a === target ? { ...a, status: status === 'Approved' ? 'approved' : status === 'Declined' ? 'declined' : 'submitted', stay: undefined } : a);
  const chat = s.conversation.filter((m) => m.from !== 'shiela' || !DECISION.test(m.text));
  const note =
    status === 'Approved'
      ? 'Congrats Juan! Your application is approved 🎉 Let’s set your move-in date.'
      : status === 'Declined'
        ? 'Thanks so much for applying, Juan. I’ve gone with another applicant this time — wishing you the best in your search.'
        : null;
  return { ...s, landlord, review: initialState.review, application: next(s.application), past: s.past.map(next), conversation: note ? [...chat, { from: 'shiela', text: note }] : chat };
}

/** The side panel can open a screen that only exists after Juan applies; give it an application to show. */
export function withSample(state: AppState, decided: boolean): AppState {
  const s: AppState = { ...state, tenant: { ...state.tenant, verification: 'verified' } };
  const sent = shielaApplication(s) ? s : submitApplicationIn(startApplicationIn(s, 'cozy-loft'));
  return decided && shielaApplication(sent)?.status === 'submitted' ? decideIn(sent, 'juan', 'Approved') : sent;
}

/** Juan's approved stay with Shiela, if there is one, moved to another point in the lease. */
export function setStayIn(s: AppState, stay: Application['stay']): AppState {
  const target = shielaApplication(s);
  if (target?.status !== 'approved') return s;
  const next = (a: Application) => (a === target ? { ...a, stay } : a);
  return { ...s, application: next(s.application), past: s.past.map(next) };
}

type Action =
  | { type: 'patch'; fn: (s: AppState) => AppState }
  | { type: 'reset' };

function reducer(state: AppState, action: Action): AppState {
  if (action.type === 'reset') return initialState;
  return action.fn(state);
}

const KEY = 'espas-you-prototype/v5';

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initialState;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    // Sessions saved before the tenant ID check have no `verification`; they count as verified.
    const state = { ...initialState, ...parsed, tenant: { ...initialState.tenant, ...parsed.tenant } };
    syncPublished(state.draft);
    return state;
  } catch {
    return initialState;
  }
}

type Store = {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  reset: () => void;
  toggleFavorite: (id: string) => void;
  startApplication: (listingId: string) => void;
  decide: (applicantId: string, status: ApplicantStatus) => void;
  send: (from: ChatMessage['from'], text: string) => void;
};

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, load);

  useEffect(() => {
    syncPublished(state.draft);
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* private mode — state simply won't persist */
    }
  }, [state]);

  const update = useCallback((fn: (s: AppState) => AppState) => dispatch({ type: 'patch', fn }), []);
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);

  const toggleFavorite = useCallback(
    (id: string) =>
      update((s) => ({
        ...s,
        favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [id, ...s.favorites],
      })),
    [update],
  );

  const startApplication = useCallback((listingId: string) => update((s) => startApplicationIn(s, listingId)), [update]);
  const decide = useCallback((applicantId: string, status: ApplicantStatus) => update((s) => decideIn(s, applicantId, status)), [update]);

  const send = useCallback((from: ChatMessage['from'], text: string) => update((s) => ({ ...s, conversation: [...s.conversation, { from, text }] })), [update]);

  const value = useMemo(() => ({ state, update, reset, toggleFavorite, startApplication, decide, send }), [state, update, reset, toggleFavorite, startApplication, decide, send]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore outside <StoreProvider>');
  return ctx;
}

/** Juan's live Reliability Score: derived from his ledger, or Building history if he skipped linking it. */
export function useTenantScore(): ScoreResult {
  const { state } = useStore();
  return useMemo(() => computeScore(state.tenant.history === 'skipped' ? [] : juanLedger), [state.tenant.history]);
}
