/**
 * Tenant Reliability Score — the model from the case study, as running code.
 *
 * The score is derived, never stored: it is recomputed from a payment ledger.
 *   score = 85 × on-time ratio
 *         + 15 × streak (capped at 12 months)
 *         − Σ late penalties, each 12 pts halving every 6 months (time decay)
 *
 * Fewer than MIN_PAYMENTS on record → no number at all, just "Building history",
 * so being new never reads as being risky. Income is deliberately NOT an input:
 * landlords see it beside the score, never inside it.
 */

export type Payment = { month: string; onTime: boolean };

export const MIN_PAYMENTS = 3;
const LATE_PENALTY = 12;
const HALF_LIFE_MONTHS = 6;
const STREAK_CAP = 12;

/** Juan's linked history: 14 months of rent, one late payment in Nov 2025. */
export const juanLedger: Payment[] = [
  'Jul 2025', 'Aug 2025', 'Sep 2025', 'Oct 2025', 'Nov 2025', 'Dec 2025', 'Jan 2026',
  'Feb 2026', 'Mar 2026', 'Apr 2026', 'May 2026', 'Jun 2026', 'Jul 2026', 'Aug 2026',
].map((month) => ({ month, onTime: month !== 'Nov 2025' }));

export type ScoreBand = 'Strong' | 'Good' | 'Fair' | 'Low';

export type ScoreResult =
  | { kind: 'building'; payments: number; needed: number }
  | {
      kind: 'scored';
      score: number;
      band: ScoreBand;
      onTime: number;
      total: number;
      streak: number;
      lates: { month: string; monthsAgo: number; weight: number }[];
      parts: { ratio: number; streak: number; penalty: number };
    };

export function band(score: number): ScoreBand {
  if (score >= 85) return 'Strong';
  if (score >= 70) return 'Good';
  if (score >= 50) return 'Fair';
  return 'Low';
}

/** Scores a ledger as of its last month. */
export function computeScore(ledger: Payment[]): ScoreResult {
  if (ledger.length < MIN_PAYMENTS) return { kind: 'building', payments: ledger.length, needed: MIN_PAYMENTS };
  const total = ledger.length;
  const onTime = ledger.filter((p) => p.onTime).length;
  let streak = 0;
  for (let i = ledger.length - 1; i >= 0 && ledger[i].onTime; i--) streak++;
  const lates = ledger
    .map((p, i) => ({ p, monthsAgo: ledger.length - 1 - i }))
    .filter(({ p }) => !p.onTime)
    .map(({ p, monthsAgo }) => ({ month: p.month, monthsAgo, weight: Math.pow(0.5, monthsAgo / HALF_LIFE_MONTHS) }));
  const ratio = 85 * (onTime / total);
  const streakPts = 15 * (Math.min(streak, STREAK_CAP) / STREAK_CAP);
  const penalty = lates.reduce((sum, l) => sum + LATE_PENALTY * l.weight, 0);
  const score = Math.max(0, Math.min(100, Math.round(ratio + streakPts - penalty)));
  return { kind: 'scored', score, band: band(score), onTime, total, streak, lates, parts: { ratio, streak: streakPts, penalty } };
}

export type ScoreEvent = { month: string; delta: number; score: number; reason: string };

/**
 * Event log: the score after each month and why it moved. This is what lets a
 * tenant see *why* their number changed (the case study's "event-sourced" rule).
 */
export function scoreHistory(ledger: Payment[], last = 6): ScoreEvent[] {
  const events: ScoreEvent[] = [];
  let prev: number | null = null;
  for (let i = MIN_PAYMENTS; i <= ledger.length; i++) {
    const r = computeScore(ledger.slice(0, i));
    if (r.kind !== 'scored') continue;
    const p = ledger[i - 1];
    const delta = prev === null ? 0 : r.score - prev;
    const reason = prev === null
      ? 'First score: 3 months of rent on record'
      : !p.onTime
        ? 'Late payment, streak reset'
        : r.lates.length && delta > 0 && r.streak < STREAK_CAP
          ? 'On time · streak grows, the late payment fades'
          : 'Paid on time';
    events.push({ month: p.month, delta, score: r.score, reason });
    prev = r.score;
  }
  return events.slice(-last).reverse();
}

/** Short label for chips: "88 · Strong" or "Building history". */
export function scoreLabel(r: ScoreResult) {
  return r.kind === 'building' ? 'Building history' : `${r.score} · ${r.band}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** n consecutive months ending Aug 2026, with the given months-ago marked late. */
function ledger(n: number, lateMonthsAgo: number[]): Payment[] {
  return Array.from({ length: n }, (_, i) => {
    const ago = n - 1 - i;
    const idx = 7 - ago; // Aug 2026 = index 7
    const y = 2026 + Math.floor(idx / 12);
    const m = MONTHS[((idx % 12) + 12) % 12];
    return { month: `${m} ${y}`, onTime: !lateMonthsAgo.includes(ago) };
  });
}

/** Demo ledgers for the other applicants on Shiela's dashboard. */
export const applicantLedgers: Record<string, Payment[]> = {
  juan: juanLedger,
  sofia: ledger(10, [1, 6]),
  maryjoy: ledger(12, [7]),
  bryan: ledger(20, [16]),
  ella: [],
};
