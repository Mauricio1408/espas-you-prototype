import { termsFor, type Listing } from './mock';

/** Double-blind reviews open this long after the lease ends, even if the other side never rates. */
const REVEAL_DAYS = 14;

const short = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

/** Last day of the home's minimum lease: Sep 1 + 6 months ends Feb 28. */
function leaseEnd(moveIn: string, l: Listing) {
  const start = new Date(moveIn);
  const months = parseInt(termsFor(l).minLease) || 6;
  const end = new Date(start.getFullYear(), start.getMonth() + months, start.getDate());
  // Aug 31 + 6 months has no matching day, so it ends on the month's last one.
  if (end.getDate() !== start.getDate()) end.setDate(0);
  else end.setDate(end.getDate() - 1);
  return end;
}

/** Every date the stay shows, from the move-in date and that home's terms. */
export function stayDates(moveIn: string, l: Listing) {
  const end = leaseEnd(moveIn, l);
  const reveal = new Date(end.getFullYear(), end.getMonth(), end.getDate() + REVEAL_DAYS);
  return { moveIn: short(new Date(moveIn)), ends: short(end), reveal: short(reveal) };
}
