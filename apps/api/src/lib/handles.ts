import { randomBytes } from 'node:crypto';

const ADJECTIVES = [
  'amber', 'arctic', 'brisk', 'calm', 'curious', 'dawn', 'dusk', 'electric',
  'fern', 'foggy', 'gilded', 'glass', 'humble', 'inkwell', 'iron', 'kindled',
  'linen', 'maple', 'misty', 'noble', 'oak', 'paper', 'quiet', 'river',
  'silver', 'slate', 'tide', 'umber', 'velvet', 'willow', 'zinc',
];
const NOUNS = [
  'traveler', 'wanderer', 'cartographer', 'pilgrim', 'sailor', 'scribe',
  'archivist', 'beacon', 'compass', 'drifter', 'navigator', 'voyager',
];

/**
 * Generate a friendly, deterministic-feeling handle for an anonymous identity.
 * Format: `{adjective}-{noun}-{4hex}` — readable but unique enough at our scale.
 */
export function generateAnonHandle(): string {
  const a = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const n = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const suffix = randomBytes(2).toString('hex');
  return `${a}-${n}-${suffix}`;
}
