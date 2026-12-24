import type { KeyboardEvent } from 'react';

/** Enter and Space for cards that act as buttons. Keys pressed on a button inside the card (heart, share) stay with that button. */
export const onActivate = (fn?: () => void) => (e: KeyboardEvent) => {
  if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  fn?.();
};
