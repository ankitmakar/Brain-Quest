import { CONFIG } from './config';
import { createRng } from './rng';

const ADJECTIVES = [
  'Comet',
  'Astral',
  'Solar',
  'Prism',
  'Cipher',
  'Quill',
  'Chrono',
  'Amber',
  'Vector',
  'Nova',
  'Cobalt',
  'Lumen',
] as const;

const NOUNS = [
  'Lynx',
  'Falcon',
  'Atlas',
  'Vanguard',
  'Scribe',
  'Phoenix',
  'Beacon',
  'Compass',
  'Sentinel',
  'Scholar',
  'Voyager',
  'Catalyst',
] as const;

export function generateCallsign(seed: number): string {
  const r = createRng(seed);
  const adj = r.pick(ADJECTIVES);
  const noun = r.pick(NOUNS);
  const num = r.int(10, 99);
  return `${adj}-${noun}-${num}`;
}

/**
 * PRD §13.3 S08: Callsign 1-24 chars, Unicode letters/digits/space/hyphen only,
 * NFC-normalised, bidi control characters stripped.
 */
export function sanitizeAndValidateCallsign(raw: string): {
  valid: boolean;
  value: string;
  error?: string;
} {
  // Strip bidi control characters (U+202A..U+202E, U+2066..U+2069, U+200E, U+200F)
  const stripped = raw
    .normalize('NFC')
    .replace(/[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .trim()
    .replace(/\s+/g, ' ');

  if (stripped.length < 1 || stripped.length > CONFIG.CALLSIGN_MAX) {
    return {
      valid: false,
      value: stripped,
      error: `Callsign must be 1 to ${CONFIG.CALLSIGN_MAX} characters.`,
    };
  }

  // Strictly Unicode letters, numbers, space, hyphen
  if (!/^[\p{L}\p{N} -]+$/u.test(stripped)) {
    return {
      valid: false,
      value: stripped,
      error: 'Use only letters, numbers, spaces, or hyphens.',
    };
  }

  return { valid: true, value: stripped };
}
