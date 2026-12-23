/** Shared motion values. Keep in step with the Motion section of src/styles/tokens.css. */
export const EASE = [0.32, 0.72, 0, 1] as const;

export const DUR = { push: 0.45, smart: 0.4, dissolve: 0.4, glide: 0.9 } as const;

/** Scrolls a chip fully into view inside its sideways-scrolling row, without moving the page. */
export function revealInRow(el: HTMLElement) {
  const row = el.parentElement;
  if (!row) return;
  const edge = 24;
  const left = el.offsetLeft - row.offsetLeft;
  const right = left + el.offsetWidth;
  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  if (left - edge < row.scrollLeft) row.scrollTo({ left: left - edge, behavior });
  else if (right + edge > row.scrollLeft + row.clientWidth) row.scrollTo({ left: right + edge - row.clientWidth, behavior });
}
