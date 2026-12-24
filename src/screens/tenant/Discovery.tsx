import { AnimatePresence, motion, useScroll, useTransform } from 'motion/react';
import { useMemo, useRef, useState } from 'react';
import { Screen } from '../../components/Chrome';
import { DUR, EASE, revealInRow } from '../../lib/motion';
import { Icon3D } from '../../components/Icon3D';
import { Button, RovingGroup, Switch } from '../../components/Controls';
import { GlassHeart, ListingCard, TenantBottomNav, toast } from '../../components/Feed';
import { RealMap, screenToLngLat } from '../../components/RealMap';
import { SwipeGallery } from '../../components/SwipeGallery';
import { emojiFor } from '../../data/emoji';
import { Calendar, formatDate, Overlay, RangeSlider } from '../../components/Inputs';
import { costsFor, feed, isOccupied, lifestyleChips, lifestyleMatch, listingById, mapPins, peso, photos, ratingLabel, ratingsFor, termsFor, type Listing, type MapPin } from '../../data/mock';
import { CostBreakdown, DualRating } from '../trust/Trust';
import { useNav, useParams } from '../../nav/Navigator';
import { applicationFor, draftToListing, isVerified, PRICE_MAX, useStore } from '../../state/store';
import type { ScreenId } from '../registry';
import './tenant.css';

const spring = [0.32, 0.72, 0, 1] as const;

/* ------------------------------------------------------------------ */
/* Tenant / Dashboard                                                  */
/* ------------------------------------------------------------------ */

export function TenantDashboard() {
  const nav = useNav<ScreenId>();
  const { state } = useStore();
  const { draft } = state;
  const [chips, setChips] = useState<string[]>(['Urban']);
  const toggle = (c: string) => setChips((xs) => (xs.includes(c) ? xs.filter((x) => x !== c) : [...xs, c]));

  const sections = useMemo(
    () =>
      feed.map((s) => ({
        ...s,
        // Whatever Shiela publishes really reaches tenants.
        items: (s.title === 'Move-in availability' && draft.published ? [draftToListing(draft), ...s.items] : s.items).filter((l, i) => chips.length === 0 || (i === 0 && l.id === 'cozy-loft') || chips.some((c) => lifestyleMatch[c]?.(l))),
      })),
    [chips, draft],
  );

  return (
    <Screen title="Find a home" footer={<TenantBottomNav active="discover" />}>
      <div className="scroll dash">
        <div className="dash__head">
          <motion.button type="button" layoutId="search-bar" className="dash-search" onClick={() => nav.push('mapView', { transition: 'smart' })} whileTap={{ scale: 0.98 }} transition={{ duration: DUR.smart, ease: EASE }}>
            <img src="/figma/icon-search-40.svg" width={40} height={40} alt="" />
            <span className="dash-search__text">
              <span className="t-h4">Find your next home</span>
              <span className="t-b2 c-grey">Search by city, area, or landmark</span>
            </span>
          </motion.button>
          <div className="dash__chips scroll-x">
            {lifestyleChips.map((c) => {
              const on = chips.includes(c.label);
              return (
                <motion.button key={c.label} type="button" className={`toggle-chip ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={(e) => { toggle(c.label); revealInRow(e.currentTarget); }} whileTap={{ scale: 0.96 }}>
                  <Icon3D emoji={c.emoji} />
                  <span>{c.label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>
        {sections.map((s) => (
          <section key={s.title} className="dash-section">
            <button type="button" className="dash-section__head" onClick={() => nav.push('mapView', { transition: 'smart' })}>
              <span className="t-h4">{s.title}</span>
              <img src="/figma/icon-chevron-right-18.svg" width={18} height={18} alt="" />
            </button>
            <div className="dash-section__list scroll-x">
              <AnimatePresence mode="popLayout" initial={false}>
                {s.items.length === 0 ? (
                  <motion.p key="empty" className="dash-section__empty t-b2 c-grey" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    No matches for these filters — try another chip.
                  </motion.p>
                ) : (
                  s.items.map((l, i) => <ListingCard key={`${s.title}-${l.id}`} listing={l} index={i} />)
                )}
              </AnimatePresence>
            </div>
          </section>
        ))}
      </div>
    </Screen>
  );
}

/* ------------------------------------------------------------------ */
/* Tenant Search — Map View (+ Active Listing sheet + Filters)         */
/* ------------------------------------------------------------------ */

/** Pins keep their Figma screen positions on first load: canvas coords − the canvas' initial offset (1008, 44). */
const pinLngLat = (p: MapPin) => screenToLngLat(p.x - 1008, p.y - 44);

export function MapView({ initialListing, openFilters = false }: { initialListing?: string; openFilters?: boolean }) {
  const nav = useNav<ScreenId>();
  const params = useParams<{ listing: string }>();
  const { state, update } = useStore();
  const preselect = params.listing ?? initialListing;
  const [active, setActive] = useState<MapPin | null>(() => (preselect ? mapPins.find((p) => p.listing?.id === preselect) ?? null : null));
  const [filters, setFilters] = useState(openFilters);
  /** Selecting a pin eases the camera so the pin sits centred above the sheet (RealMap `focus`). */
  const select = (p: MapPin) => setActive(p);

  const f = state.filters;
  const typeOf = (l: Listing) => (/^Room/.test(l.location) ? 'Room for rent' : /^Studio|^Loft/.test(l.location) ? 'Studio' : /^Condo/.test(l.location) ? 'Condo' : 'Apartment');
  const pinMatches = (p: MapPin) => !!p.listing && (!f.verifiedOnly || isVerified(state, p.listing.landlord)) && (f.types.length === 0 || f.types.includes(typeOf(p.listing))) && inPrice(p.listing.price, f.price ?? [0, PRICE_MAX]);

  return (
    <Screen
      title="Map view"
      tone="light"
      indicator={active ? 'offwhite' : 'dark'}
      background="#e8e6e1"
      className={`map-screen ${active ? 'is-active' : ''}`}
      backdrop={
        <>
          {/* Real OpenStreetMap (MapLibre + OpenFreeMap); the Figma pin pills ride on top. */}
          <div className="map">
            <RealMap focus={active ? pinLngLat(active) : null} focusOffset={[-60, -143]}>
              {(project) => (
                <>
                  <div className="map__tint" />
                  {mapPins.map((p, i) => {
                    const isActive = active === p;
                    const ok = pinMatches(p);
                    const pt = project(pinLngLat(p));
                    return (
                      <motion.button
                        key={i}
                        type="button"
                        className={`pin ${isActive ? 'is-active' : ''} ${ok ? '' : 'is-inactive'}`}
                        style={{ left: pt.x, top: pt.y }}
                        disabled={!ok}
                        aria-label={p.listing ? `${p.listing.title}, ${peso(p.listing.price)} a month` : p.label}
                        aria-pressed={isActive}
                        initial={{ opacity: 0, y: 12, scale: 0.8 }}
                        animate={{ opacity: 1, y: 0, scale: isActive ? 1.08 : 1 }}
                        transition={{ type: 'spring', stiffness: 420, damping: 24, delay: active ? 0 : 0.1 + i * 0.04 }}
                        whileTap={{ scale: 0.92 }}
                        onClick={() => select(p)}
                      >
                        <Icon3D emoji={p.emoji} />
                        {p.listing ? peso(p.listing.price) : p.label}
                      </motion.button>
                    );
                  })}
                  <AnimatePresence>
                    {active && <motion.div className="map__dim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} onClick={() => setActive(null)} />}
                  </AnimatePresence>
                </>
              )}
            </RealMap>
          </div>
        </>
      }
    >
      <motion.div layoutId="search-bar" className="map-search" transition={{ duration: DUR.smart, ease: EASE }}>
        <motion.button type="button" className="map-tool map-tool--back" onClick={nav.back} whileTap={{ scale: 0.9 }} aria-label="Back">
          <img src="/figma/icon-arrow-left-map.svg" width={20.488} height={20.488} alt="" />
        </motion.button>
        <div className="map-search__field">
          <p className="t-b1-semibold">Uptown Center, Manila</p>
          <p className="map-search__sub">
            Apartment / Studio
            <img src="/figma/dot-2.svg" width={2} height={2} alt="" />
            {f.moveIn ? `From ${f.moveIn.replace(/, \d{4}$/, '')}` : 'Available now'}
          </p>
        </div>
        <motion.button type="button" className="map-tool map-tool--filter" onClick={() => setFilters(true)} whileTap={{ scale: 0.9 }} aria-label="Filters">
          <img src="/figma/icon-filter-blobs.svg" width={17.143} height={17.143} alt="" />
          {(f.moveIn || f.verifiedOnly || f.types.length > 0 || f.amenities.length > 0 || (f.price && (f.price[0] > 0 || f.price[1] < PRICE_MAX))) && <span className="map-tool__dot" />}
        </motion.button>
      </motion.div>

      <AnimatePresence>{active?.listing && <ListingSheet key={active.listing.id} listing={active.listing} onClose={() => setActive(null)} />}</AnimatePresence>

      <FilterSheet open={filters} onClose={() => setFilters(false)} onApply={(next) => update((s) => ({ ...s, filters: { ...s.filters, ...next } }))} />
    </Screen>
  );
}

/** `Tenant / Active Listing` — the map with the hero pin selected and its sheet up. */
export function ActiveListing() {
  return <MapView initialListing="cozy-loft" />;
}

/** `Sheet / Map Listing View` — gallery, quick actions, CTA row. */
function ListingSheet({ listing, onClose }: { listing: Listing; onClose: () => void }) {
  const nav = useNav<ScreenId>();
  const gallery = listing.gallery ?? [listing.image, photos.aptWarmWood, photos.bathroom, photos.loftWindows];
  const [page, setPage] = useState(0);
  const { state, startApplication } = useStore();
  const applied = applicationFor(state, listing.id);
  const verified = isVerified(state, listing.landlord);
  const apply = () => {
    if (applied) return nav.push('applicationStatus', { params: { id: listing.id } });
    startApplication(listing.id);
    nav.push('apply1');
  };
  return (
    <motion.div
      className="lsheet"
      initial={{ y: 520, opacity: 0.6 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 520, opacity: 0 }}
      transition={{ duration: 0.42, ease: spring }}
      drag="y"
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.05, bottom: 0.7 }}
      onDragEnd={(_, i) => (i.offset.y > 110 || i.velocity.y > 500) && onClose()}
    >
      <div className="lsheet__gallery">
        <SwipeGallery images={gallery} width={390} page={page} onPage={setPage} />
        <div className="lsheet__tags">
          <span className="avail-tag">
            <img src="/figma/dot-green.svg" width={10} height={10} alt="" />
            Available
          </span>
          <div className="lsheet__actions">
            <GlassHeart id={listing.id} size={18} pad={9} />
            <motion.button type="button" className="glass-btn" style={{ padding: 9 }} whileTap={{ scale: 0.85 }} onClick={() => nav.push('viewListing', { params: { id: listing.id } })} aria-label="Preview">
              <img src="/figma/glass-eye-18.svg" width={18} height={18} alt="" />
            </motion.button>
            <motion.button type="button" className="lsheet__close" whileTap={{ scale: 0.85, rotate: 90 }} onClick={onClose} aria-label="Close">
              <img src="/figma/icon-x-white-24.svg" width={24} height={24} alt="" />
            </motion.button>
          </div>
        </div>
      </div>
      <div className="lsheet__details">
        <div className="lsheet__stack">
          <div className="lsheet__stack lsheet__stack--20">
            <div className="lsheet__stack">
              <div className="lsheet__row">
                <span className="verified-row">
                  {verified && (
                    <span className="verified-badge">
                      <img src="/figma/verified-badge.svg" width={19.86} height={19.86} alt="" />
                      <img className="verified-badge__check" src="/figma/verified-check.svg" width={12} height={12} alt="" />
                    </span>
                  )}
                  <span className="t-b2 c-grey">{verified ? 'Verified landlord' : 'ID not verified yet'}</span>
                </span>
                <span className="lsheet__rating">
                  <img src="/figma/icon-star-20.svg" width={20} height={20} alt="" />
                  <b>{ratingLabel(listing)}</b>
                  <span>({ratingsFor(listing).property.reviews})</span>
                </span>
              </div>
              <p className="t-h4 c-primary">{listing.id === 'cozy-loft' ? 'Cozy Loft in Uptown Center, Manila' : listing.title}</p>
            </div>
            <p className="t-h2">{peso(listing.price)} / month</p>
          </div>
          <p className="lsheet__meta">
            {listing.id === 'cozy-loft' ? 'Water & electricity included' : listing.inclusion}
            <img src="/figma/dot-4.svg" width={4} height={4} alt="" />
            Up to {listing.maxOccupants ?? 4} occupants
          </p>
        </div>
        <div className="lsheet__cta">
          <motion.button type="button" className="pill-btn" whileTap={{ scale: 0.96 }} onClick={() => nav.push('viewListing', { params: { id: listing.id } })}>
            View details
          </motion.button>
          <motion.button type="button" className="pill-btn pill-btn--primary" whileTap={{ scale: 0.96 }} onClick={apply}>
            {applied ? 'View application' : 'Apply now'}
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}

type Filters = { moveIn: string | null; verifiedOnly: boolean; types: string[]; amenities: string[]; price: [number, number] };
const inPrice = (price: number, [lo, hi]: [number, number]) => price >= lo && (hi >= PRICE_MAX || price <= hi);

const PLACE_TYPES = ['Studio', 'Condo', 'Apartment', 'Room for rent'];
const VIBES = ['Near transit', 'City center', 'Gym', 'Near supermarket', 'Quiet', 'Nightlife', 'Security'];

/** `Toggle / Option` — Default: white + Neutral/200 stroke · Active: Red/300 fill. */
function ToggleOption({ label, on, onClick }: { label: string; on: boolean; onClick: () => void }) {
  return (
    <motion.button type="button" aria-pressed={on} className={`toggle-option ${on ? 'is-on' : ''}`} onClick={onClick} whileTap={{ scale: 0.95 }}>
      <Icon3D emoji={emojiFor(label)} />
      {label}
    </motion.button>
  );
}

/** `Sheet / Base` + `Modal / Filter Content`, structure and spacing per Figma frame 2662:12774. */
function FilterSheet({ open, onClose, onApply }: { open: boolean; onClose: () => void; onApply: (f: Filters) => void }) {
  const { state } = useStore();
  const [later, setLater] = useState(!!state.filters.moveIn);
  const [date, setDate] = useState<Date>(new Date(2026, 7, 14));
  const [verified, setVerified] = useState(state.filters.verifiedOnly);
  const [types, setTypes] = useState<string[]>(state.filters.types);
  const [vibes, setVibes] = useState<string[]>(state.filters.amenities);
  const [price, setPrice] = useState<[number, number]>(state.filters.price ?? [0, PRICE_MAX]);
  const flip = (xs: string[], x: string) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const priceSet = price[0] > 0 || price[1] < PRICE_MAX;
  const none = !later && !verified && types.length === 0 && vibes.length === 0 && !priceSet;
  const priceShare = Math.max(0.05, (Math.min(price[1], PRICE_MAX) - price[0]) / PRICE_MAX);
  const count = Math.max(3, Math.round(1000 * (later ? 0.64 : 1) * (verified ? 0.82 : 1) * (types.length ? types.length * 0.22 : 1) * Math.pow(0.86, vibes.length) * priceShare));
  const label = none ? '1000+' : String(count);

  return (
    <Overlay open={open} label="Filters" onClose={onClose}>
      <div className="filters">
        <button type="button" className="date-sheet__close" onClick={onClose} aria-label="Close">
          <img src="/figma/icon-x.svg" width={32} height={32} alt="" />
        </button>
        <p className="filters__title">Filters</p>
        <div className="filters__scroll scroll">
          <div className="filters__content">
            <div className="filters__group">
              <p className="filters__label">Move-in date</p>
              <RovingGroup role="tablist" label="Move-in date" className="seg-control">
                {['Available now', 'On a later date'].map((t, i) => {
                  const on = (i === 1) === later;
                  return (
                    <button key={t} type="button" role="tab" aria-selected={on} className={`seg-control__opt ${on ? 'is-on' : ''}`} onClick={() => setLater(i === 1)}>
                      {on && <motion.span layoutId="seg-control" className="seg-control__thumb" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
                      <span className="seg-control__label">
                        <Icon3D emoji={emojiFor(t)} />
                        {t}
                      </span>
                    </button>
                  );
                })}
              </RovingGroup>
              <AnimatePresence initial={false}>
                {later && (
                  <motion.div className="filters__calendar" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: spring }}>
                    <Calendar value={date} onChange={setDate} />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <hr className="filters__divider" />
            <div className="filters__group">
              <p className="filters__label">Price range</p>
              <RangeSlider value={price} onChange={setPrice} min={0} max={PRICE_MAX} step={500} label={null} name="monthly rent" ticks={['0', '10,000', '20,000', '30,000', '40,000+']} />
            </div>
            <hr className="filters__divider" />
            <div className="filters__group">
              <div className="filters__row">
                <p className="filters__label">Verified landlords only</p>
                <Switch on={verified} onChange={setVerified} label="Verified landlords only" />
              </div>
              <p className="filters__desc">Show rentals from landlords with verified profiles.</p>
            </div>
            <hr className="filters__divider filters__divider--after-verified" />
            <div className="filters__group">
              <p className="filters__label">Type of place</p>
              <div className="toggle-grid">
                {PLACE_TYPES.map((t) => (
                  <ToggleOption key={t} label={t} on={types.includes(t)} onClick={() => setTypes((xs) => flip(xs, t))} />
                ))}
              </div>
            </div>
            <hr className="filters__divider filters__divider--after-type" />
            <div className="filters__group">
              <p className="filters__label">Amenities and preferences</p>
              <div className="toggle-wrap">
                {VIBES.map((t) => (
                  <ToggleOption key={t} label={t} on={vibes.includes(t)} onClick={() => setVibes((xs) => flip(xs, t))} />
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="filters__footer">
          <Button
            onClick={() => {
              onApply({ moveIn: later ? formatDate(date) : null, verifiedOnly: verified, types, amenities: vibes, price });
              onClose();
            }}
          >
            Show{' '}
            <motion.span key={label} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} style={{ display: 'inline-block' }}>
              {label}
            </motion.span>{' '}
            places
          </Button>
          <button
            type="button"
            className="primary-skip__skip"
            onClick={() => {
              setLater(false);
              setVerified(false);
              setTypes([]);
              setVibes([]);
              setPrice([0, PRICE_MAX]);
              onApply({ moveIn: null, verifiedOnly: false, types: [], amenities: [], price: [0, PRICE_MAX] });
            }}
          >
            Remove filters
          </button>
        </div>
      </div>
    </Overlay>
  );
}

/* ------------------------------------------------------------------ */
/* Tenant / View Listing                                               */
/* ------------------------------------------------------------------ */

const amenities = ['❄️ Air conditioning', '👥 Up to 6 occupants', '📶 Fast Wi-Fi', '🧺 In-unit washing machine', '🐾 Pet-friendly', '🏋️ Gym access'];
const moreAmenities = ['🍳 Full kitchen', '🧹 Laundry area', '🚗 Street parking', '🔐 Keyless entry', '📺 Smart TV', '🛗 Elevator', '🚿 Hot shower', '🌿 Shared roof deck'];

function Amenity({ item }: { item: string }) {
  const [emoji, ...rest] = item.split(' ');
  return (
    <>
      <span className="amenity__emoji" aria-hidden>
        <Icon3D emoji={emoji} />
      </span>
      {rest.join(' ')}
    </>
  );
}

export function ViewListing() {
  const nav = useNav<ScreenId>();
  /** `owner`: Shiela looking at her own listing. */
  const params = useParams<{ id: string; owner: boolean }>();
  const owner = !!params.owner;
  const listing = listingById(params.id ?? 'cozy-loft');
  const isHero = listing.id === 'cozy-loft';
  const { state, startApplication } = useStore();
  const scrollRef = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll({ container: scrollRef });
  const headerBg = useTransform(scrollY, [300, 380], [0, 1]);
  const heroScale = useTransform(scrollY, [-200, 0], [1.4, 1]);
  const [page, setPage] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const [readMore, setReadMore] = useState(false);
  const gallery = isHero ? ['/figma/listing-hero.webp', ...(listing.gallery ?? []).slice(1)] : listing.gallery ?? [listing.image, photos.aptWarmWood, photos.bathroom];
  const applied = applicationFor(state, listing.id);
  const taken = isOccupied(listing);
  const verified = isVerified(state, listing.landlord);
  const terms = termsFor(listing);
  const d = listing.details;
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
  const beds = d ? (d.bedrooms ? count(d.bedrooms, 'bedroom') : 'Studio layout') : isHero ? '4 double beds' : '2 double beds';
  const baths = d ? count(d.bathrooms, 'bathroom') : isHero ? '2 shared bathrooms' : '1 private bathroom';
  const occupants = `Up to ${count(listing.maxOccupants ?? 4, 'occupant')}`;
  const offers = [...(d ? d.amenities.map((a) => `${emojiFor(a)} ${a}`) : amenities.filter((a) => !a.startsWith('👥')))];
  offers.splice(1, 0, `👥 ${occupants}`);

  const rooms = [
    { img: '/figma/room-furnishing.webp', title: 'Furnishing', sub: d ? (d.furnishing === 'Semi' ? 'Semi-furnished' : d.furnishing) : 'Fully furnished' },
    { img: '/figma/room-bedroom.webp', title: 'Bedroom', sub: beds },
    { img: '/figma/room-bathroom.webp', title: 'Bathroom', sub: baths },
    // Add Listing never asks for floor area, so a published draft shows its nearest landmark instead.
    d ? { img: '/figma/room-area.webp', title: 'Getting around', sub: d.transit } : { img: '/figma/room-area.webp', title: 'Floor area', sub: isHero ? '100 square meters' : '48 square meters' },
  ];

  return (
    <Screen
      tone="light"
      indicator="dark"
      footer={
        <div className="action-bar">
          <div className="action-bar__price">
            <p className="t-h3 underline">{peso(costsFor(listing).monthly)}/month</p>
            <p className="t-b2 c-grey">All-in · {peso(costsFor(listing).moveIn)} at move-in</p>
          </div>
          {owner ? (
            d ? (
              <motion.button type="button" className="pill-btn pill-btn--primary action-bar__cta" whileTap={{ scale: 0.96 }} onClick={() => nav.push('addListing5')}>
                Edit listing
              </motion.button>
            ) : (
              <span className="action-bar__state">{taken ? 'Occupied · rent on track' : 'Your listing'}</span>
            )
          ) : (
            <motion.button
              type="button"
              className="pill-btn pill-btn--primary action-bar__cta"
              disabled={taken && !applied}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                if (applied) return nav.push('applicationStatus', { params: { id: listing.id } });
                startApplication(listing.id);
                nav.push('apply1');
              }}
            >
              {applied ? 'View application' : taken ? 'Already rented' : 'Apply now'}
            </motion.button>
          )}
        </div>
      }
    >
      <div className="vl" ref={scrollRef}>
        <div className="vl__hero">
          <motion.div className="vl__track" style={{ scale: heroScale }}>
            <SwipeGallery images={gallery} width={440} page={page} onPage={setPage} />
          </motion.div>
          <div className="vl__hero-tags">
            <span className="vl__hero-left">
              <span className="glass-tag">{listing.location.split(' in ')[0]}</span>
              {listing.status && <span className={`vl__avail ${taken ? 'is-taken' : ''}`}>● {listing.status === 'Available now' ? 'Ready to move in' : listing.status}</span>}
            </span>
            <span className="glass-tag">
              {isHero && page >= gallery.length / 2 ? 20 - (gallery.length - 1 - page) : page + 1} / {isHero ? 20 : gallery.length}
            </span>
          </div>
        </div>

        <div className="vl__body">
          <motion.div className="vl__intro" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: spring, delay: 0.15 }}>
            <h1 className="vl__title">{isHero ? 'Cozy Loft in Uptown Center, Manila' : listing.title}</h1>
            <div className="vl__sub">
              <p className="t-b1-semibold">{listing.location}</p>
              <p className="vl__beds">
                {beds}
                <img src="/figma/dot-grey-4.svg" width={4} height={4} alt="" />
                {isHero ? 'Shared bathroom' : baths}
              </p>
            </div>
          </motion.div>

          <DualRating listing={listing} />

          <img src="/figma/divider-dashed.svg" width={385} height={1} alt="" />

          <div className="landlord-row">
            <div className="landlord-row__avatar">
              <div className="landlord-row__ring">
                <img src={isHero ? '/figma/landlord-shiela.webp' : listing.landlord.avatar} alt="" />
              </div>
              {verified && (
                <span className="landlord-row__check">
                  <img src="/figma/icon-check-white-12.svg" width={12} height={12} alt="" />
                </span>
              )}
            </div>
            <div className="landlord-row__text">
              <p className="landlord-row__meta">
                <span>
                  Host {listing.landlord.rating.toFixed(2)}
                  <img src="/figma/icon-star-yellow-12.svg" width={12} height={12} alt="" />
                </span>
                <img src="/figma/dot-grey-4.svg" width={4} height={4} alt="" />
                {verified ? 'Verified landlord' : 'ID not verified yet'}
              </p>
              <p className="landlord-row__name">{listing.landlord.name}</p>
            </div>
          </div>

          <img src="/figma/divider-dashed.svg" width={385} height={1} alt="" />

          <div className="vl__block">
            <h2 className="vl__h2">Where you’ll live</h2>
            <div className="rooms">
              {rooms.map((r, i) => (
                <motion.div key={r.title} className="room" initial={{ opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, root: scrollRef }} transition={{ delay: (i % 2) * 0.08, duration: 0.45, ease: spring }}>
                  <div className="room__img">
                    <img src={r.img} alt="" loading="lazy" />
                  </div>
                  <div className="room__text">
                    <p className="t-b1-semibold">{r.title}</p>
                    <p className="t-b2 room__sub">{r.sub}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>

          <img src="/figma/divider-dashed.svg" width={385} height={1} alt="" />

          <div className="vl__block">
            <h2 className="vl__h2">What this place offers</h2>
            <div className="amenities">
              {offers.map((a) => (
                <p key={a} className="amenity">
                  <Amenity item={a} />
                </p>
              ))}
              <AnimatePresence initial={false}>
                {moreOpen && !d &&
                  moreAmenities.map((a, i) => (
                    <motion.p key={a} className="amenity" initial={{ opacity: 0, x: -10, height: 0 }} animate={{ opacity: 1, x: 0, height: 24 }} exit={{ opacity: 0, height: 0 }} transition={{ delay: i * 0.03, duration: 0.25 }}>
                      <Amenity item={a} />
                    </motion.p>
                  ))}
              </AnimatePresence>
            </div>
            {!d && (
              <Button variant="primary" size="md" className="btn--dark" onClick={() => setMoreOpen((o) => !o)}>
                {moreOpen ? 'Show less' : '8 more amenities'}
              </Button>
            )}
          </div>

          <img src="/figma/divider-dashed.svg" width={385} height={1} alt="" />

          <div className="vl__block">
            <h2 className="vl__h2">What you’ll pay</h2>
            <CostBreakdown listing={listing} />
          </div>

          <img src="/figma/divider-dashed.svg" width={385} height={1} alt="" />

          <div className="vl__block">
            <h2 className="vl__h2">Lease terms and house rules</h2>
            <ul className="rules">
              <li>Minimum lease: {terms.minLease}</li>
              <li>Advance rent: {terms.advance} · Deposit: {terms.deposit}</li>
              <li>No smoking</li>
              <li>Keep noise down at night</li>
            </ul>
          </div>

          <img src="/figma/divider-dashed.svg" width={385} height={1} alt="" />

          <div className="vl__block vl__block--about">
            <h2 className="vl__h2">About this place</h2>
            <p className="vl__about">
              {isHero ? 'Explore this loft in Uptown Center, Manila.' : d ? `${listing.title}, ${d.city}. ${d.transit}.` : `${listing.title}. ${listing.location.replace(', Philippines', '')}.`} Review the amenities and lease terms, and ask the landlord about transport options and neighborhood conditions before applying.
            </p>
            <AnimatePresence initial={false}>
              {readMore && (
                <motion.div className="vl__about vl__about--more" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: spring }}>
                  <p>
                    The loft sits on the fourth floor of a secured building with 24/7 guards and keycard access. Inside you’ll find four double beds across two sleeping areas, two shared bathrooms with hot showers, and a full kitchen.
                  </p>
                  <p>Shiela lives nearby and typically responds within the day. Electricity and water are included in the rent.</p>
                </motion.div>
              )}
            </AnimatePresence>
            {isHero && (
              <Button variant="primary" size="md" className="btn--dark" onClick={() => setReadMore((r) => !r)}>
                {readMore ? 'Show less' : 'Read more'}
              </Button>
            )}
          </div>
        </div>
      </div>

      <motion.div className="vl__bar" style={{ opacity: headerBg }}>
        <p className="t-b1-semibold">{listing.title}</p>
      </motion.div>
      <div className="vl__top">
        <motion.button type="button" className="glass-round" whileTap={{ scale: 0.88 }} onClick={nav.back} aria-label="Back">
          <img src="/figma/glass-arrow-left-20.svg" width={20} height={20} alt="" />
        </motion.button>
        <div className="vl__top-right">
          <motion.button
            type="button"
            className="glass-round"
            whileTap={{ scale: 0.88 }}
            aria-label="Share"
            onClick={() => {
              navigator.clipboard?.writeText(`https://espas.you/l/${listing.id}`).catch(() => {});
              toast('Link copied to clipboard');
            }}
          >
            <img src="/figma/glass-share-20.svg" width={20} height={20} alt="" />
          </motion.button>
          {!owner && <GlassHeart id={listing.id} size={20} pad={10} />}
        </div>
      </div>
    </Screen>
  );
}

/** Jumper entry for the Filters frame: the map with the filter sheet already open. */
export function MapFiltersEntry() {
  return <MapView openFilters />;
}
