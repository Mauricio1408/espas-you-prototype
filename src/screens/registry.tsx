import type { ComponentType } from 'react';
import { LogIn, SignInOptions, SignUp, Splash, Start } from './auth/Auth';
import {
  EndOfOnboarding,
  TenantReliabilityScore,
  LandlordEndOfOnboarding,
  RoleSelection,
  RoleSelectionLandlord,
  TenantBasicInfo,
  TenantLocation,
  TenantNotifications,
  TenantPreferences,
} from './onboarding/Onboarding';
import { TenantIdScan, TenantVerify } from './onboarding/IdStep';
import { Apply1, Apply2, Apply3, Apply4, Apply5 } from './apply/Apply';
import { Account, ApplicationList, ApplicationStatus, ChatThread, Favorites, Messages } from './inbox/Inbox';
import { AddListing1, AddListing2, AddListing3, AddListing4, AddListing5, AddListingPublished } from './landlord/AddListing';
import { IdScanBack, LandlordApproved, LandlordBasicInfo, LandlordDashboard, LandlordEmergency, LandlordListings, LandlordMessages, LandlordNotifications, LandlordVerify, ReviewApplicant, TrustedTenants } from './landlord/Landlord';
import { RateStay, ScoreDetails } from './trust/Trust';
import { ActiveListing, MapFiltersEntry, MapView, TenantDashboard, ViewListing } from './tenant/Discovery';

export type Journey = 'tenant' | 'landlord';

export type ScreenMeta = {
  title: string;
  section: string;
  journey: Journey | 'shared';
  /** Figma frame on page 94:14 this screen is built from. */
  figma: string;
  /** Canonical previous screen — lets the jumper rebuild a stack so Back works. */
  parent?: ScreenId;
  component: ComponentType;
  /** Short design note shown in the case-study panel. */
  note?: string;
};

const screens = {
  splash: { title: 'Splash', section: '01 Auth & Entry', journey: 'shared', figma: '2882:8495', component: Splash, note: 'Logo spins in, wordmark wipes left→right, then auto-dissolves after 2.2s (tap to skip).' },
  start: { title: 'Start', section: '01 Auth & Entry', journey: 'shared', figma: '2337:6569', component: Start, note: 'Staggered rise for the headline lines; slow Ken Burns on the photo.' },
  signInOptions: { title: 'Sign In Options', section: '01 Auth & Entry', journey: 'shared', figma: '2788:16143', parent: 'start', component: SignInOptions, note: 'Social sign-in shows an in-button spinner before pushing to Role Selection.' },
  logIn: { title: 'Log In', section: '01 Auth & Entry', journey: 'shared', figma: '2800:15452', parent: 'signInOptions', component: LogIn, note: 'Floating labels, inline validation, password visibility toggle (eye ↔ eye-off).' },
  signUp: { title: 'Sign Up', section: '01 Auth & Entry', journey: 'shared', figma: '2800:15530', parent: 'logIn', component: SignUp, note: 'Confirms the password matches before continuing.' },

  roleSelection: { title: 'Role Selection', section: '02 Tenant Onboarding', journey: 'tenant', figma: '2349:8442', parent: 'signInOptions', component: RoleSelection, note: 'The role fork. Figma needed a duplicate frame per radio state; here it is one screen with state. Next with nothing picked shakes the options.' },
  tenantLocation: { title: 'Location', section: '02 Tenant Onboarding', journey: 'tenant', figma: '2349:8516', parent: 'roleSelection', component: TenantLocation, note: 'Triggers an iOS permission prompt; allowing drops a pulsing location chip before advancing.' },
  tenantBasicInfo: { title: 'Preferences & Needs', section: '02 Tenant Onboarding', journey: 'tenant', figma: '2349:8588', parent: 'tenantLocation', component: TenantBasicInfo, note: 'Working dual-thumb budget slider (drag, tap or arrow keys), a month-paging date sheet and an expanding lease dropdown.' },
  tenantPreferences: { title: 'Interests', section: '02 Tenant Onboarding', journey: 'tenant', figma: '2361:15092', parent: 'tenantBasicInfo', component: TenantPreferences, note: 'Chips toggle Default ↔ Active (plus rotates into ×). Next stays disabled until at least one is chosen.' },
  tenantNotifications: { title: 'Allow Notifications', section: '02 Tenant Onboarding', journey: 'tenant', figma: '2386:15849', parent: 'tenantPreferences', component: TenantNotifications, note: 'A preview push notification drops in to show the value before the system prompt asks.' },
  tenantVerify: { title: 'Verify Identity', section: '02 Tenant Onboarding', journey: 'tenant', figma: '3306:11260', parent: 'tenantNotifications', component: TenantVerify, note: 'The same check Shiela does, just before the score that carries the badge. Skipping is allowed: Juan can browse and fill in an application, but the last step becomes Verify ID to send.' },
  tenantIdScan: { title: 'ID Scan — Front / Back', section: '02 Tenant Onboarding', journey: 'tenant', figma: '3306:11282', parent: 'tenantVerify', component: TenantIdScan, note: 'One camera for both roles: front, then back.' },
  reliabilityScore: { title: 'Reliability Score', section: '02 Tenant Onboarding', journey: 'tenant', figma: '3264:10709', parent: 'tenantVerify', component: TenantReliabilityScore, note: 'The Trust Stack loops what verification earns every 4s: your score, places that fit, reliable landlords. Tap the cards to skip ahead. The gradient drifts behind it; both hold still under reduced motion.' },
  endOfOnboarding: { title: 'End of Onboarding', section: '02 Tenant Onboarding', journey: 'tenant', figma: '2524:14640', parent: 'reliabilityScore', component: EndOfOnboarding, note: 'A short brand-coloured confetti burst; Continue dissolves into the dashboard and clears the onboarding stack.' },

  tenantDashboard: { title: 'Dashboard', section: '03 Tenant Discovery', journey: 'tenant', figma: '2406:18516', component: TenantDashboard, note: 'Lifestyle chips really filter the feed (cards re-flow with layout animation). Hearts save to Favorites with a pop and a toast; the badge on the tab bar updates live.' },
  mapView: { title: 'Map View', section: '03 Tenant Discovery', journey: 'tenant', figma: '2456:12391', parent: 'tenantDashboard', component: MapView, note: 'A real, draggable OpenStreetMap map (MapLibre + OpenFreeMap) around U.P. Town Center replaces the Figma screenshot; pins sit where Figma draws them. The search bar morphs from the dashboard; tap a pin to raise its listing sheet. Struck-out pins are taken.' },
  mapFilters: { title: 'Map View · Filters', section: '03 Tenant Discovery', journey: 'tenant', figma: '2662:12774', parent: 'tenantDashboard', component: MapFiltersEntry, note: 'Segmented move-in toggle with a sliding thumb, inline calendar, a monthly-rent price range (₱0–40,000+) and switches. The result count updates as you tweak; applied filters grey out non-matching pins.' },
  activeListing: { title: 'Active Listing', section: '03 Tenant Discovery', journey: 'tenant', figma: '2859:15264', parent: 'mapView', component: ActiveListing, note: 'Sheet / Map Listing View: swipe the gallery either way (it loops), drag the sheet down to dismiss, Apply now starts the application.' },
  viewListing: { title: 'View Listing', section: '03 Tenant Discovery', journey: 'tenant', figma: '3259:9491', parent: 'tenantDashboard', component: ViewListing, note: 'REMADE. Property and Host are rated separately, and a required cost block shows the all-in monthly and move-in total. Swipeable hero with stretch-on-overscroll, a compact header that fades in on scroll, and working “8 more amenities” / “Read more” (dead taps in the Flutter build).' },

  favorites: { title: 'Favorites', section: '06 Tenant Inbox & Account', journey: 'tenant', figma: '2610:7103', component: Favorites, note: 'Reads live from saved hearts. Un-heart a card and it slides out while the rest re-flow; the tabs filter with a sliding thumb.' },
  applicationList: { title: 'Application List', section: '06 Tenant Inbox & Account', journey: 'tenant', figma: '2828:16545', parent: 'account', component: ApplicationList, note: 'The first row reflects the real application status — draft, under review, approved or declined.' },
  messages: { title: 'Messages', section: '06 Tenant Inbox & Account', journey: 'tenant', figma: '2610:7284', component: Messages, note: 'Unread dots clear when opened; search expands inline; Shiela’s preview updates once she approves you.' },
  chatThread: { title: 'Chat thread', section: '06 Tenant Inbox & Account', journey: 'tenant', figma: '2610:7284', parent: 'messages', component: ChatThread, note: 'Not in the Figma file (Messages was a leaf) — added so the inbox has somewhere to go. Send a message to see a typing indicator and reply.' },
  scoreDetails: { title: 'Score details', section: '06 Tenant Inbox & Account', journey: 'tenant', figma: '3259:9895', parent: 'account', component: ScoreDetails, note: 'NEW. The score model running for real (data/score.ts): factors, a fading late payment, and a “What changed” log so the tenant can see why the number moved.' },
  rateStay: { title: 'Rate your stay', section: '06 Tenant Inbox & Account', journey: 'tenant', figma: '3259:9935', parent: 'applicationStatus', component: RateStay, note: 'Opens when the lease ends. Property and Host rated separately, sealed until both sides submit or 14 days pass (double-blind).' },
  account: { title: 'Account', section: '06 Tenant Inbox & Account', journey: 'tenant', figma: '2611:7416', component: Account, note: 'Rows are wired: Identity → Reliability Score (or the ID step if it was skipped), My Applications → list (dissolve), Notifications toggles in place.' },
  apply1: { title: 'Apply 1 · About you', section: '04 Tenant Application', journey: 'tenant', figma: '2496:15319', parent: 'viewListing', component: Apply1, note: 'Pre-filled from the verified profile, editable, with inline validation. The listing card and progress stay pinned while the form scrolls.' },
  apply2: { title: 'Apply 2 · Work & Income', section: '04 Tenant Application', journey: 'tenant', figma: '2507:10942', parent: 'apply1', component: Apply2, note: 'Affordability meter (Mobbin: Redfin calculator + Realtor.com tiers): type an income and the knob slides across Tight / Stretch / Comfortable zones against the 3× guideline.' },
  apply3: { title: 'Apply 3 · Documents', section: '04 Tenant Application', journey: 'tenant', figma: '2496:16396', parent: 'apply2', component: Apply3, note: 'Tap a dashed row to “upload”: a progress ring fills, then a check draws itself. The ID comes from the profile, so it is never asked for twice.' },
  apply4: { title: 'Apply 4 · Review & Submit', section: '04 Tenant Application', journey: 'tenant', figma: '2496:16959', parent: 'apply3', component: Apply4, note: 'Edit jumps back to a step and returns here. Submit is gated on consent and a verified ID (skip that step in onboarding and the button becomes Verify ID to send), and shows a loading state before the smart-animate to the success screen.' },
  apply5: { title: 'Apply 5 · Application Sent', section: '04 Tenant Application', journey: 'tenant', figma: '2512:12312', parent: 'apply4', component: Apply5, note: 'The shared 3D success badge spins in with a confetti burst, and a timeline whose connectors grow in sequence. The application now appears on the landlord dashboard.' },
  applicationStatus: { title: 'Approved Application', section: '06 Tenant Inbox & Account', journey: 'tenant', figma: '2828:16431', parent: 'tenantDashboard', component: ApplicationStatus, note: 'Follows the whole stay: under review, approved, moved in, lease ended. Rating opens only at the end; use Stay in the side panel to move time along.' },

  roleSelectionLandlord: { title: 'Role Selection · Landlord', section: '07 Landlord Onboarding', journey: 'landlord', figma: '2897:8628', parent: 'signInOptions', component: RoleSelectionLandlord, note: 'Same screen as the tenant fork, pre-selected to the landlord option.' },
  landlordBasicInfo: { title: 'Basic Info', section: '07 Landlord Onboarding', journey: 'landlord', figma: '2892:8452', parent: 'roleSelectionLandlord', component: LandlordBasicInfo, note: 'Form scrolls under a pinned CTA (the fix the vault recorded for LL/Basic Info). Submit enables once name, number and address are valid.' },
  landlordEmergency: { title: 'Emergency Contact', section: '07 Landlord Onboarding', journey: 'landlord', figma: '2892:8504', parent: 'landlordBasicInfo', component: LandlordEmergency, note: 'Ramon Joseph Smith pre-filled from the Content Data stub, plus a relationship chip group.' },
  landlordVerify: { title: 'Verify Identity', section: '07 Landlord Onboarding', journey: 'landlord', figma: '2893:8503', parent: 'landlordEmergency', component: LandlordVerify, note: 'Picking an ID type opens the scan modal (DISSOLVE). Scanning sweeps a laser, flashes, ticks, then flips to the back side automatically. Skipping is allowed, but it removes the Verified badge and holds publishing.' },
  idScan: { title: 'ID Scan — Front / Back', section: '07 Landlord Onboarding', journey: 'landlord', figma: '2898:8668', parent: 'landlordVerify', component: IdScanBack, note: 'The scan modal on its own: front, then back, with a mock ID card sliding into the viewfinder.' },
  landlordNotifications: { title: 'Allow Notifications', section: '07 Landlord Onboarding', journey: 'landlord', figma: '2893:8555', parent: 'landlordVerify', component: LandlordNotifications, note: 'Same pattern as the tenant step, with a landlord-flavoured preview notification.' },
  trustedTenants: { title: 'Trusted Tenants', section: '07 Landlord Onboarding', journey: 'landlord', figma: '3259:9794', parent: 'landlordNotifications', component: TrustedTenants, note: 'Mirror of the tenant Reliability Score: the Trust Stack loops three applicants, including a first-time renter shown as Building history, not a low number. List my property opens Add Listing; Skip for now finishes onboarding.' },
  landlordEndOfOnboarding: { title: 'End of Onboarding', section: '07 Landlord Onboarding', journey: 'landlord', figma: '2524:14640', parent: 'trustedTenants', component: LandlordEndOfOnboarding, note: 'The tenant end screen with landlord copy. If the ID step was skipped it says so instead of promising a Verified badge. Continue dissolves into the landlord dashboard.' },

  landlordDashboard: { title: 'Landlord Dashboard', section: '05 Landlord', journey: 'landlord', figma: '2518:12816', component: LandlordDashboard, note: 'Live search and quick filters. If Juan applied in the tenant journey he appears with a pulsing “New” badge; tab bar scrolls to sections.' },
  landlordListings: { title: 'Listings', section: '05 Landlord', journey: 'landlord', figma: '3017:8629', component: LandlordListings, note: 'Full Listings tab (hi-fi build of WF “Listings”): All / Available Now / Drafts. The unpublished Add Listing draft shows its progress and resumes where you left off; a published listing appears here as New · Vacant.' },
  landlordMessages: { title: 'Messages', section: '05 Landlord', journey: 'landlord', figma: '3016:8562', component: LandlordMessages, note: 'Full Messages tab (hi-fi build of WF “Landlord / Messages”): applicant Reliability Scores beside each name; Juan’s thread is the same conversation he sees on the tenant side.' },
  reviewApplicant: { title: 'Review Applicant', section: '05 Landlord', journey: 'landlord', figma: '3259:9669', parent: 'landlordDashboard', component: ReviewApplicant, note: 'REMADE. The score sits inside a decision summary with income and documents, and “Why this score?” shows the same factors the tenant sees. Merges “Review Applicants” and the 1490px form into one scroll with a pinned decision bar. View Profile opens an animated score breakdown; Approve/Decline confirm first and can be undone.' },
  addListing1: { title: 'Add Listing 1 · Location', section: '08 Add Listing', journey: 'landlord', figma: '3307:15790', parent: 'landlordDashboard', component: AddListing1, note: 'Property type uses the Figma Toggle / Option component.' },
  addListing2: { title: 'Add Listing 2 · Space', section: '08 Add Listing', journey: 'landlord', figma: '3307:15829', parent: 'addListing1', component: AddListing2, note: 'Steppers roll their numbers; furnishing is single-select, amenities multi-select.' },
  addListing3: { title: 'Add Listing 3 · Photos', section: '08 Add Listing', journey: 'landlord', figma: '3307:15868', parent: 'addListing2', component: AddListing3, note: 'Tap empty slots to add photos (they pop in), × removes one; the counter updates live.' },
  addListing4: { title: 'Add Listing 4 · Price & Terms', section: '08 Add Listing', journey: 'landlord', figma: '3307:15907', parent: 'addListing3', component: AddListing4, note: 'Formatted rent input, dropdowns for deposit / advance / lease and a date sheet for availability.' },
  addListing5: { title: 'Add Listing 5 · Review', section: '08 Add Listing', journey: 'landlord', figma: '3307:15946', parent: 'addListing4', component: AddListing5, note: 'Live preview card; Edit jumps back to a step and returns. Publish is gated on the confirmation checkbox, and on a verified ID: skip that step in onboarding and the button becomes Verify ID to publish.' },
  addListingPublished: { title: 'Listing Published', section: '08 Add Listing', journey: 'landlord', figma: '3307:16024', parent: 'addListing5', component: AddListingPublished, note: 'Same layout as Approved Application: the shared success badge over the cover photo, a live renter count and the listing card. The new listing appears first under Your Listings.' },
  landlordApproved: { title: 'Approved Application', section: '05 Landlord', journey: 'landlord', figma: '2596:9127', parent: 'reviewApplicant', component: LandlordApproved, note: 'The decision writes to shared state — switch to the tenant journey and Juan’s status and inbox have updated.' },
} satisfies Record<string, Omit<ScreenMeta, 'parent'> & { parent?: string }>;

export type ScreenId = keyof typeof screens;
export const registry = screens as Record<ScreenId, ScreenMeta>;
export const screenIds = Object.keys(screens) as ScreenId[];

/** Walks `parent` links to build a stack ending at `id`. */
export function pathTo(id: ScreenId): ScreenId[] {
  const out: ScreenId[] = [];
  let cur: ScreenId | undefined = id;
  while (cur && registry[cur] && out.length < 30) {
    out.unshift(cur);
    cur = registry[cur].parent;
  }
  return out;
}
