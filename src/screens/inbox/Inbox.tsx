import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, type PanInfo } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { ChevronsDown, Share2, Trash2 } from 'react-feather';
import { Screen } from '../../components/Chrome';
import { Icon3D } from '../../components/Icon3D';
import { BackButton, Button, RovingGroup } from '../../components/Controls';
import { TenantBottomNav, toast } from '../../components/Feed';
import { SuccessBadge } from '../../components/Success';
import { Timeline } from '../../components/Timeline';
import { stayDates } from '../../data/lease';
import { emojiFor } from '../../data/emoji';
import { avatars, isShielas, juan, landlordThreads, listingById, peso, ratingLabel, savedLabels, threads, type Listing } from '../../data/mock';
import { useNav, useParams } from '../../nav/Navigator';
import { onActivate } from '../../lib/onActivate';
import { applicationFor, isTenantVerified, isVerified, seedConversation, sentApplications, shielaApplication, useStore, useTenantScore, type Application, type ChatMessage } from '../../state/store';
import type { ScreenId } from '../registry';
import './inbox.css';

const spring = [0.32, 0.72, 0, 1] as const;

export function Header({ title, sub, actions }: { title: string; sub?: string; actions?: React.ReactNode }) {
  return (
    <div className="ih">
      <div className="ih__text">
        <h1 className="t-h3">{title}</h1>
        {sub && (
          <AnimatePresence mode="wait" initial={false}>
            <motion.p key={sub} className="t-b2 c-grey" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
              {sub}
            </motion.p>
          </AnimatePresence>
        )}
      </div>
      <div className="ih__actions">{actions}</div>
    </div>
  );
}

export function RoundIcon({ src, w, h, label, onClick }: { src: string; w: number; h: number; label: string; onClick?: () => void }) {
  return (
    <motion.button type="button" className="round-icon" aria-label={label} whileTap={{ scale: 0.9 }} onClick={onClick}>
      <img src={src} width={w} height={h} alt="" />
    </motion.button>
  );
}

export function Tabs<T extends string>({ tabs, value, onChange, id, plain }: { tabs: T[]; value: T; onChange: (t: T) => void; id: string; plain?: T[] }) {
  return (
    <RovingGroup role="tablist" label="Filter" className="itabs" data-id={id}>
      {tabs.map((t) => (
        <button key={t} type="button" role="tab" aria-selected={t === value} className={t === value ? 'is-on' : ''} onClick={() => onChange(t)}>
          {t === value && <motion.span layoutId={`itab-${id}`} className="itabs__thumb" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
          <span>
            {!plain?.includes(t) && <Icon3D emoji={emojiFor(t)} />}
            {t}
          </span>
        </button>
      ))}
    </RovingGroup>
  );
}

type RowProps = { listing: Listing; kicker: string; status?: { label: string; tone: string }; onOpen: () => void; onUnsave?: () => void; index: number };

/** `Card / Listing Row` — the card itself, shared by Favorites and Applications. */
function RowCard({ listing, kicker, status, onUnsave }: Omit<RowProps, 'onOpen' | 'index'>) {
  const { state } = useStore();
  return (
    <>
      <div className="lrow__img">
        <img src={listing.id === 'cozy-loft' ? '/figma/listing-hero.webp' : listing.image} alt="" loading="lazy" draggable={false} />
        {onUnsave && (
          <motion.button
            type="button"
            className="glass-btn is-on lrow__heart"
            style={{ padding: 7 }}
            whileTap={{ scale: 0.8 }}
            onClick={(e) => {
              e.stopPropagation();
              onUnsave();
            }}
            aria-label="Remove from favorites"
          >
            <img src="/figma/glass-heart-on.svg" width={14} height={14} alt="" draggable={false} />
          </motion.button>
        )}
      </div>
      <div className="lrow__info">
        <p className="lrow__kicker">{kicker}</p>
        <div className="lrow__stack">
          <p className="t-b1-semibold c-primary lrow__title">{listing.title}</p>
          <p className="lrow__row">
            <span className="t-b2-medium">{peso(listing.price)}/month</span>
            <img src="/figma/dot-575757-4.svg" width={4} height={4} alt="" />
            <span className="t-b2 c-grey">{listing.maxOccupants ?? 4} occupants</span>
          </p>
        </div>
        <p className="lrow__row lrow__row--ll">
          <span className="lrow__llwrap">
            <img className="lrow__ll" src={listing.id === 'cozy-loft' ? '/figma/landlord-shiela.webp' : listing.landlord.avatar} alt="" draggable={false} />
            {isVerified(state, listing.landlord) && (
              <span className="lrow__check">
                <img src="/figma/icon-check-white-12.svg" alt="" />
              </span>
            )}
          </span>
          {listing.landlord.name}
          <img src="/figma/dot-575757-4.svg" width={4} height={4} alt="" />
          {ratingLabel(listing)}
          {listing.reviews > 0 && <img src="/figma/icon-star-yellow-12.svg" width={12} height={12} alt="" />}
        </p>
        {status && (
          <motion.span layout className={`status-pill status-pill--${status.tone}`}>
            <span className="status-pill__dot" />
            {status.label}
          </motion.span>
        )}
      </div>
    </>
  );
}

const rowMotion = (index: number) => ({
  layout: true,
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, x: -80, transition: { duration: 0.25 } },
  transition: { duration: 0.4, ease: spring, delay: index * 0.05 },
});

function ListingRow({ onOpen, index, ...card }: RowProps) {
  return (
    <motion.div className="lrow" role="button" tabIndex={0} onClick={onOpen} onKeyDown={onActivate(onOpen)} whileTap={{ scale: 0.98 }} {...rowMotion(index)}>
      <RowCard {...card} />
    </motion.div>
  );
}

const ACTIONS_WIDTH = 216;
/** Far enough to uncover the whole Remove action. */
const HINT_WIDTH = 96;
const settle = { type: 'spring', stiffness: 420, damping: 40 } as const;

/** `Card / Listing Row` State=Active — slides left to Share and Remove. */
function SwipeRow({
  onOpen,
  index,
  opened,
  onOpenedChange,
  hint,
  onHintDone,
  onSwiped,
  onShare,
  onRemove,
  ...card
}: RowProps & { opened: boolean; onOpenedChange: (open: boolean) => void; hint: boolean; onHintDone: () => void; onSwiped: () => void; onShare: () => void; onRemove: () => void }) {
  const x = useMotionValue(0);
  const reduced = useReducedMotion();
  const dragged = useRef(false);
  const slide = (to: number) => animate(x, to, reduced ? { duration: 0 } : settle);

  useEffect(() => {
    const controls = slide(opened ? -ACTIONS_WIDTH : 0);
    return () => controls.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  // Slide hint: peek at the actions once the list has settled. Any touch on the row cancels it.
  const hintDone = useRef(onHintDone);
  hintDone.current = onHintDone;
  useEffect(() => {
    if (!hint || reduced) return;
    const controls = animate(x, [0, -HINT_WIDTH, -HINT_WIDTH, 0], { delay: 1, duration: 1.5, times: [0, 0.36, 0.6, 1], ease: spring });
    let live = true;
    controls.then(() => live && hintDone.current());
    return () => {
      live = false;
      controls.stop();
    };
  }, [hint, reduced, x]);

  const endDrag = (_: unknown, info: PanInfo) => {
    const open = x.get() + info.velocity.x * 0.15 < -ACTIONS_WIDTH / 2;
    if (open) onSwiped();
    if (open === opened) slide(open ? -ACTIONS_WIDTH : 0);
    else onOpenedChange(open);
  };
  const press = () => {
    if (dragged.current) return;
    if (opened) onOpenedChange(false);
    else onOpen();
  };

  return (
    <motion.div className="lswipe" {...rowMotion(index)}>
      <motion.div
        className="lrow"
        role="button"
        tabIndex={0}
        style={{ x }}
        drag="x"
        dragDirectionLock
        dragConstraints={{ left: -ACTIONS_WIDTH, right: 0 }}
        dragElastic={0.06}
        dragMomentum={false}
        onPointerDown={() => {
          dragged.current = false;
          if (hint) {
            onHintDone();
            slide(0);
          }
        }}
        onDragStart={() => {
          dragged.current = true;
        }}
        onDragEnd={endDrag}
        onClick={press}
        onKeyDown={onActivate(() => {
          dragged.current = false;
          press();
        })}
      >
        <RowCard {...card} />
      </motion.div>
      {/* After the card in the DOM so Tab reaches it next; focusing an action slides the row open. */}
      <div
        className="lswipe__actions"
        onFocus={() => {
          if (hint) onHintDone();
          if (!opened) onOpenedChange(true);
        }}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && onOpenedChange(false)}
      >
        <motion.button type="button" whileTap={{ scale: 0.94 }} onClick={onShare} aria-label={`Share ${card.listing.title}`}>
          <Share2 size={24} />
          Share
        </motion.button>
        <motion.button type="button" className="is-danger" whileTap={{ scale: 0.94 }} onClick={onRemove} aria-label={`Remove ${card.listing.title} from favorites`}>
          <Trash2 size={24} />
          Remove
        </motion.button>
      </div>
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Favorites                                                           */
/* ------------------------------------------------------------------ */

type FavTab = 'All' | 'Available now' | 'Price drop';

export function Favorites() {
  const nav = useNav<ScreenId>();
  const { state, toggleFavorite, update } = useStore();
  const [tab, setTab] = useState<FavTab>('All');
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [hinting, setHinting] = useState(!state.rowSwiped);
  const [sortAsc, setSortAsc] = useState(false);
  const saved = state.favorites.map(listingById);
  const shown = saved
    .filter((l) => (tab === 'Available now' ? l.status === 'Available now' : tab === 'Price drop' ? l.price <= 22000 : true))
    .sort((a, b) => (sortAsc ? a.price - b.price : 0));

  const remove = (id: string) => {
    setOpenRow(null);
    toggleFavorite(id);
    toast('Removed from Favorites');
  };
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin);
      toast('Link copied');
    } catch {
      toast('Couldn’t copy the link');
    }
    setOpenRow(null);
  };

  return (
    <Screen indicator="grey" footer={<TenantBottomNav active="favorites" />}>
      <div className="scroll inbox" onScroll={() => openRow && setOpenRow(null)}>
        <Header
          title="Favorites"
          sub={`${saved.length} saved ${saved.length === 1 ? 'property' : 'properties'}`}
          actions={
            <RoundIcon
              src="/figma/icon-sliders.svg"
              w={18.5}
              h={15.5}
              label="Sort by price"
              onClick={() => {
                setSortAsc((s) => !s);
                toast(sortAsc ? 'Sorted by date saved' : 'Sorted by price · low to high');
              }}
            />
          }
        />
        <Tabs id="fav" tabs={['All', 'Available now', 'Price drop'] as FavTab[]} value={tab} onChange={setTab} />
        <motion.div layout className="lrows">
          <AnimatePresence mode="popLayout">
            {shown.map((l, i) => (
              <SwipeRow
                key={l.id}
                index={i}
                listing={l}
                kicker={savedLabels[l.id] ?? 'Added just now'}
                onOpen={() => nav.push('viewListing', { params: { id: l.id } })}
                onUnsave={() => remove(l.id)}
                opened={openRow === l.id}
                onOpenedChange={(open) => setOpenRow((cur) => (open ? l.id : cur === l.id ? null : cur))}
                hint={hinting && i === 0}
                onHintDone={() => setHinting(false)}
                onSwiped={() => {
                  setHinting(false);
                  if (!state.rowSwiped) update((s) => ({ ...s, rowSwiped: true }));
                }}
                onShare={() => share()}
                onRemove={() => remove(l.id)}
              />
            ))}
          </AnimatePresence>
          {shown.length === 0 && (
            <motion.div className="empty" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
              <img src="/figma/nav-heart-off.svg" width={24} height={24} alt="" />
              <p className="t-b1-semibold">Nothing here yet</p>
              <p className="t-b2 c-grey">Tap the heart on any listing to save it.</p>
              <Button size="md" onClick={() => nav.reset(['tenantDashboard'], { transition: 'smart' })}>
                Discover places
              </Button>
            </motion.div>
          )}
        </motion.div>
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Application List                                                    */
/* ------------------------------------------------------------------ */

const statusOf = (a: Application) =>
  a.viewing
    ? { label: 'Viewing scheduled', tone: 'neutral' }
    : {
        approved: { label: 'Approved', tone: 'good' },
        declined: { label: 'Declined', tone: 'bad' },
        submitted: { label: 'Under review', tone: 'warn' },
        none: { label: 'Draft · not submitted', tone: 'neutral' },
      }[a.status];

type AppTab = 'All' | 'Under review' | 'Drafts';

export function ApplicationList() {
  const nav = useNav<ScreenId>();
  const { state } = useStore();
  const [tab, setTab] = useState<AppTab>('All');
  const hasDraft = state.application.status === 'none';
  const rows = [state.application, ...state.past].map((a) => ({
    listing: listingById(a.listingId),
    kicker: a.submittedAt ? `Submitted ${a.submittedAt}` : (savedLabels[a.listingId] ?? 'Started just now'),
    status: statusOf(a),
    open: () => (a.status === 'none' ? nav.push('apply1') : nav.push('applicationStatus', { params: { id: a.listingId } })),
  }));
  const shown = rows.filter((r) => tab === 'All' || (tab === 'Drafts' ? r.status.label.startsWith('Draft') : r.status.label === 'Under review'));
  return (
    <Screen indicator="grey" footer={<TenantBottomNav active="account" />}>
      <div className="scroll inbox">
        <div className="inbox__back">
          <BackButton onClick={nav.back} />
        </div>
        <Header title="Applications" sub={`${rows.length} applications${hasDraft ? ' · includes a draft' : ''}`} actions={<RoundIcon src="/figma/icon-sliders.svg" w={18.5} h={15.5} label="Filter" onClick={() => toast('Filters coming soon')} />} />
        <Tabs id="apps" tabs={['All', 'Under review', 'Drafts'] as AppTab[]} plain={['Under review', 'Drafts']} value={tab} onChange={setTab} />
        <div className="lrows">
          {shown.map((r, i) => (
            <ListingRow key={r.listing.id} index={i} listing={r.listing} kicker={r.kicker} status={r.status} onOpen={r.open} />
          ))}
          {shown.length === 0 && <p className="empty-line t-b2 c-grey">{tab === 'Drafts' ? 'No drafts. Everything is submitted.' : 'Nothing under review right now.'}</p>}
        </div>
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Messages + thread                                                   */
/* ------------------------------------------------------------------ */

type MsgTab = 'All' | 'Unread' | 'Applications';

export function Messages() {
  const nav = useNav<ScreenId>();
  const { state } = useStore();
  const [tab, setTab] = useState<MsgTab>('All');
  const [read, setRead] = useState<string[]>([]);
  const [query, setQuery] = useState<string | null>(null);
  const preview = conversationPreview(state.conversation, 'juan');
  const list = threads
    .map((t) => (t.name === 'Shiela Mae Smith' ? { ...t, ...preview } : t))
    .filter((t) => (tab === 'Unread' ? t.unread && !read.includes(t.name) : tab === 'Applications' ? /review|appl|approved/i.test(t.snippet) : true))
    .filter((t) => !query || t.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <Screen indicator="grey" footer={<TenantBottomNav active="messages" />}>
      <div className="scroll inbox">
        <Header
          title="Messages"
          actions={
            <>
              <RoundIcon src="/figma/icon-search-figma-18.svg" w={18} h={18} label="Search" onClick={() => setQuery((q) => (q === null ? '' : null))} />
              <RoundIcon src="/figma/icon-sliders.svg" w={18.5} h={15.5} label="Filter" onClick={() => setTab('Unread')} />
            </>
          }
        />
        <AnimatePresence initial={false}>
          {query !== null && (
            <motion.input
              autoFocus
              className="msg-search"
              placeholder="Search conversations"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              initial={{ height: 0, opacity: 0, marginTop: -24 }}
              animate={{ height: 44, opacity: 1, marginTop: 0 }}
              exit={{ height: 0, opacity: 0, marginTop: -24 }}
            />
          )}
        </AnimatePresence>
        <Tabs id="msg" tabs={['All', 'Unread', 'Applications'] as MsgTab[]} value={tab} onChange={setTab} />
        <div className="threads">
          <AnimatePresence mode="popLayout" initial={false}>
            {list.map((t, i) => {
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
                      <img src="/figma/dot-grey-4.svg" width={4} height={4} alt="" />
                      <span className="thread__prop">{t.property}</span>
                    </span>
                    <span className="thread__snippet">{t.snippet}</span>
                  </span>
                  <span className="thread__meta">
                    <span>{t.time}</span>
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

/** Last-message preview of the Juan ↔ Shiela thread, from one side's point of view. */
export function conversationPreview(conv: ChatMessage[], viewer: ChatMessage['from']) {
  const last = conv[conv.length - 1];
  return {
    snippet: last ? `${last.from === viewer ? 'You: ' : ''}${last.text}` : '',
    time: conv.length > seedConversation.length ? 'Just now' : '30 minutes ago',
    unread: !!last && last.from !== viewer,
  };
}

const autoReply: Record<ChatMessage['from'], string> = {
  shiela: 'Sounds good! I’ll get back to you shortly.',
  juan: 'Thank you, Shiela! Looking forward to it.',
};

/** Chat thread — not in the Figma file (Messages was a leaf); built from the same tokens. */
export function ChatThread() {
  const nav = useNav();
  const { name = 'Shiela Mae Smith' } = useParams<{ name: string }>();
  const { state, send } = useStore();
  const toShiela = shielaApplication(state);
  const t = [...threads, ...landlordThreads].find((x) => x.name === name) ?? threads[0];
  // Juan and Shiela share one conversation; whoever is viewing is "me".
  const viewer: ChatMessage['from'] | null = name === 'Shiela Mae Smith' ? 'juan' : name === 'Juan Dela Cruz' ? 'shiela' : null;
  const [local, setLocal] = useState([{ me: false, text: t.snippet }]);
  const msgs = viewer ? state.conversation.map((m) => ({ me: m.from === viewer, text: m.text })) : local;
  const [draft, setDraft] = useState('');
  const [typing, setTyping] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs.length, typing]);

  const submit = () => {
    const text = draft.trim();
    if (!text) return;
    setDraft('');
    if (viewer) send(viewer, text);
    else setLocal((m) => [...m, { me: true, text }]);
    setTimeout(() => setTyping(true), 500);
    setTimeout(() => {
      setTyping(false);
      if (viewer) send(viewer === 'juan' ? 'shiela' : 'juan', autoReply[viewer === 'juan' ? 'shiela' : 'juan']);
      else setLocal((m) => [...m, { me: false, text: 'Sounds good! I’ll get back to you shortly.' }]);
    }, 2000);
  };
  const avatar = name === 'Shiela Mae Smith' ? avatars.shiela : name === 'Juan Dela Cruz' ? avatars.juan : t.avatar;

  return (
    <Screen
      footer={
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={`Message ${name.split(' ')[0]}…`} />
          <motion.button type="submit" className="composer__send" disabled={!draft.trim()} whileTap={{ scale: 0.88 }} aria-label="Send">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
              <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </motion.button>
        </form>
      }
    >
      <div className="chat__head">
        <BackButton onClick={nav.back} />
        <span className="thread__avatar">
          <img src={avatar} alt="" />
        </span>
        <div className="chat__who">
          <h1 className="t-b1-semibold">{name}</h1>
          <p className="t-b3 c-grey">{name === 'Juan Dela Cruz' ? (toShiela ? `Applicant · ${listingById(toShiela.listingId).title}` : `Inquiry · ${t.property}`) : `${t.property} · usually replies within a day`}</p>
        </div>
      </div>
      <div className="scroll chat">
        {msgs.map((m, i) => (
          <motion.div key={i} className={`bubble ${m.me ? 'is-me' : ''}`} initial={{ opacity: 0, y: 10, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 34 }}>
            {m.text}
          </motion.div>
        ))}
        <AnimatePresence>
          {typing && (
            <motion.div className="bubble bubble--typing" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <span />
              <span />
              <span />
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={endRef} />
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Account                                                             */
/* ------------------------------------------------------------------ */

export function Account() {
  const nav = useNav<ScreenId>();
  const { state, update } = useStore();
  const notif = state.tenant.notifications ?? true;
  const sent = sentApplications(state);
  const verified = isTenantVerified(state);
  const score = useTenantScore();
  const Row = ({ icon, w, h, label, value, badge, onClick, trailing }: { icon: string; w: number; h: number; label: string; value?: string; badge?: number; onClick?: () => void; trailing?: React.ReactNode }) => (
    <motion.div role="button" tabIndex={0} className="arow" onClick={onClick} onKeyDown={onActivate(onClick)} whileTap={{ backgroundColor: 'rgba(0,0,0,0.03)' }}>
      <span className="arow__icon">
        {icon === 'feather:chevrons-down' ? <ChevronsDown size={22} strokeWidth={2} color="#1e1e1e" /> : <img src={`/figma/${icon}.svg`} width={w} height={h} alt="" />}
        {!!badge && <span className="arow__badge">{badge}</span>}
      </span>
      <span className="arow__label">{label}</span>
      {value && <span className="arow__value">{value}</span>}
      {trailing ?? <img className="arow__chev" src="/figma/icon-chevron-right-grey.svg" width={6} height={10} alt="" />}
    </motion.div>
  );

  return (
    <Screen indicator="grey" footer={<TenantBottomNav active="account" />}>
      <div className="scroll inbox inbox--account">
        <h1 className="t-b2 account__label">Account</h1>
        <motion.div className="profile-card" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: spring }}>
          <div className="profile-card__avatar">
            <img src="/figma/juan-portrait.webp" alt={juan.name} />
          </div>
          <p className="t-h2">{juan.name}</p>
          <div className="profile-card__chips">
            {verified && (
              <span className="vchip">
                <img src="/figma/verified-chip.svg" width={16} height={16} alt="" />
                ID verified
              </span>
            )}
            <span className="vchip">
              <img src="/figma/verified-chip.svg" width={16} height={16} alt="" />
              Employment verified
            </span>
          </div>
          <div className="profile-card__stats">
            <button type="button" onClick={() => nav.push('scoreDetails')}>
              <b>{score.kind === 'scored' ? score.score : 'New'}</b>
              <span>{score.kind === 'scored' ? 'Reliability score' : 'Building history'}</span>
            </button>
            <span className="profile-card__div" />
            <div>
              <b>{juan.rating}</b>
              <span>Rating</span>
            </div>
            <span className="profile-card__div" />
            <div>
              <b>{score.kind === 'scored' ? `${Math.round((score.onTime / score.total) * 100)}%` : '–'}</b>
              <span>On-time payments</span>
            </div>
          </div>
        </motion.div>
        <div className="agroup">
          <Row icon="icon-user" w={16.6667} h={18.5} label="Personal information" onClick={() => nav.push('apply1', { params: { review: true } })} />
          <Row icon="icon-shield-outline" w={16.6667} h={20.3333} label="Identity verification" value={verified ? 'Verified' : 'Not verified'} onClick={() => (verified ? nav.push('scoreDetails') : nav.push('tenantVerify', { params: { gate: 'profile' } }))} />
          <Row icon="icon-file-text" w={16.6667} h={20.3333} label="My applications" value={`${sent.filter((a) => a.status !== 'declined').length} active`} badge={sent.filter((a) => a.status === 'approved').length || undefined} onClick={() => nav.push('applicationList', { transition: 'dissolve' })} />
        </div>
        <div className="agroup">
          <Row icon="feather:chevrons-down" w={22} h={22} label="Payment methods" value="GCash" onClick={() => toast('GCash •••• 4922 is your default')} />
          <Row
            icon="icon-bell"
            w={18.5002}
            h={20.3301}
            label="Notifications"
            value={notif ? 'On' : 'Off'}
            onClick={() => update((s) => ({ ...s, tenant: { ...s.tenant, notifications: !notif } }))}
          />
          <Row icon="icon-info" w={20.3333} h={20.3333} label="Help center" onClick={() => toast('Help Center opens in a browser')} />
        </div>
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Tenant — Application status (Approved / Under review / Declined)    */
/* ------------------------------------------------------------------ */

export function ApplicationStatus() {
  const nav = useNav<ScreenId>();
  const { state } = useStore();
  const { id } = useParams<{ id: string }>();
  const app = (id && applicationFor(state, id)) || state.application;
  const l = listingById(app.listingId);
  const approved = app.status === 'approved';
  const declined = app.status === 'declined';
  const { stay } = app;
  const dates = stayDates(app.moveIn, l);
  const host = l.landlord.name.split(' ')[0];
  const rated = state.review.submitted;
  const title = stay === 'ended' ? 'Your lease has ended' : stay === 'movedIn' ? 'You’re home' : approved ? 'Application approved!' : declined ? 'Not this time' : 'Under review';
  const sub = stay === 'ended'
    ? rated ? `You rated the place and ${host}.` : `Rate the place and ${host} separately.`
    : stay === 'movedIn'
    ? `Message ${host} if you need anything.`
    : approved
    ? `${host} approved your application.`
    : declined
      ? `${l.landlord.name.split(' ')[0]} chose another applicant. Your Reliability Score is unaffected.`
      : `${l.landlord.name.split(' ')[0]} is reviewing your details.${isShielas(l) ? ' Switch to the landlord journey to decide.' : ''}`;

  return (
    <Screen tone="light" indicator="dark" className={approved ? 'approved--stay' : ''} backdrop={<div className="sent__hero approved__hero"><img src={l.id === 'cozy-loft' ? '/figma/listing-hero.webp' : l.image} alt="" /></div>}>
      <motion.button type="button" className="glass-round approved__back" whileTap={{ scale: 0.9 }} onClick={nav.back} aria-label="Back">
        <img src="/figma/glass-arrow-left-24.svg" width={24} height={24} alt="" />
      </motion.button>
      {approved ? (
        <SuccessBadge burst={false} />
      ) : (
        <motion.div className={`approved__pending ${declined ? 'is-declined' : ''}`} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 18, delay: 0.1 }}>
          {declined ? '✕' : <span className="approved__spinner" />}
        </motion.div>
      )}
      {approved && !stay && <Burst />}
      <div className="approved__body">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.5, ease: spring }}>
          <h1 className="t-title-3">{title}</h1>
          <p className="t-h4-regular c-grey approved__sub">{sub}</p>
        </motion.div>
        <motion.div className="applying applying--tall" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.5, ease: spring }}>
          <div className="applying__img">
            <img src={l.id === 'cozy-loft' ? '/figma/listing-hero.webp' : l.image} alt="" />
          </div>
          <div className="applying__info">
            <p className="applying__kicker">{approved ? 'Your home:' : 'Applying for:'}</p>
            <p className="t-b1-semibold c-primary applying__title">{l.title}</p>
            <p className="applying__row">
              <span className="t-b2-medium">{peso(l.price)}/month</span>
              <img src="/figma/dot-575757-4.svg" width={4} height={4} alt="" />
              <span className="t-b2 c-grey">{l.maxOccupants ?? 4} occupants</span>
            </p>
            <p className="applying__row applying__row--small">
              <span className="applying__incl">{l.id === 'cozy-loft' ? 'Water & electricity included' : l.inclusion}</span>
            </p>
            <p className="applying__row applying__row--small">
              <span className="applying__rating">
                Place {ratingLabel(l)} · Host {l.landlord.rating.toFixed(2)}
              </span>
            </p>
          </div>
        </motion.div>
        {approved && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5, duration: 0.5, ease: spring }}>
            <Timeline
              steps={[
                { title: stay ? 'Moved in' : 'Move-in', sub: dates.moveIn, state: stay ? 'done' : 'current' },
                { title: stay === 'ended' ? 'Lease ended' : 'Lease ends', sub: stay === 'ended' ? dates.ends : `${dates.ends} · you can rate your stay then`, state: stay === 'ended' ? 'done' : stay ? 'current' : 'todo' },
              ]}
            />
          </motion.div>
        )}
        <motion.div className="sent__buttons" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55, duration: 0.5, ease: spring }}>
          {stay === 'ended' && <Button onClick={() => nav.push('rateStay', { params: { id: l.id } })}>{rated ? 'See your ratings' : 'Rate your stay'}</Button>}
          <Button variant={stay === 'ended' ? 'secondary' : 'primary'} className={stay === 'ended' ? 'btn--outline-light' : ''} onClick={() => nav.push('chatThread', { params: { name: l.landlord.name } })}>
            Message landlord
          </Button>
          {stay !== 'ended' && (
            <Button variant="secondary" className="btn--outline-light" onClick={() => nav.reset(['tenantDashboard'], { transition: 'push' })}>
              Back to dashboard
            </Button>
          )}
        </motion.div>
      </div>
    </Screen>
  );
}

function Burst() {
  return (
    <div className="burst" aria-hidden>
      {Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        return (
          <motion.span
            key={i}
            style={{ background: i % 2 ? '#FFDD52' : '#F32420' }}
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
            animate={{ x: Math.cos(a) * 150, y: Math.sin(a) * 150, opacity: [0, 1, 0], scale: 1 }}
            transition={{ duration: 1, delay: 0.45, ease: 'easeOut' }}
          />
        );
      })}
    </div>
  );
}
