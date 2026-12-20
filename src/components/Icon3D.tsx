import './icon-3d.css';

/** Emoji in the data → the matching Microsoft Fluent 3D illustration in public/icons3d (MIT). */
const FILES: Record<string, string> = {
  '✨': 'sparkles',
  '⚡': 'high-voltage',
  '📉': 'chart-decreasing',
  '📬': 'open-mailbox-with-raised-flag',
  '📝': 'memo',
  '✏️': 'pencil',
  '📅': 'calendar',
  '🛏️': 'bed',
  '🏢': 'office-building',
  '🏠': 'house',
  '🚪': 'door',
  '🚆': 'metro',
  '🏙️': 'cityscape',
  '🏋️': 'person-lifting-weights',
  '🛒': 'shopping-cart',
  '🤫': 'shushing-face',
  '🌃': 'night-with-stars',
  '🛡️': 'shield',
  '🛋️': 'couch-and-lamp',
  '🪑': 'chair',
  '📦': 'package',
  '❄️': 'snowflake',
  '📶': 'antenna-bars',
  '🧺': 'basket',
  '🅿️': 'p-button',
  '🐾': 'paw-prints',
  '💧': 'droplet',
  '🌐': 'globe-with-meridians',
  '💍': 'ring',
  '👪': 'people-hugging',
  '👥': 'busts-in-silhouette',
  '🤝': 'handshake',
  '💸': 'money-with-wings',
  '✅': 'check-mark-button',
  '🌳': 'deciduous-tree',
  '🏭': 'factory',
  '🏰': 'castle',
  '🚜': 'tractor',
  '🟢': 'green-circle',
  '🟡': 'yellow-circle',
  '📩': 'envelope-with-arrow',
  '⚠️': 'warning',
  '🤏': 'pinching-hand',
  '🍳': 'cooking',
  '🧹': 'broom',
  '🚗': 'automobile',
  '🔐': 'locked-with-key',
  '📺': 'television',
  '🛗': 'elevator',
  '🚿': 'shower',
  '🌿': 'herb',
  '🔒': 'locked',
  '🔑': 'key',
  '📍': 'round-pushpin',
};

/** Decorative: every use sits beside a text label. Sized in em, so it follows the label's font size. */
export function Icon3D({ emoji }: { emoji: string }) {
  const file = FILES[emoji];
  return file ? <img className="icon3d" src={`/icons3d/${file}.svg`} alt="" draggable={false} /> : null;
}

/** For strings that carry their own emoji, like "🚆 Near Transit". */
export function IconLabel({ text }: { text: string }) {
  const at = text.indexOf(' ');
  return (
    <>
      <Icon3D emoji={text.slice(0, at)} />
      {text.slice(at + 1)}
    </>
  );
}
