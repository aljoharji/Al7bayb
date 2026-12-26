import type { InsanHayawanRules } from './types.js';

export const ALL_ARABIC_LETTERS: readonly string[] = [
  'أ', 'ب', 'ت', 'ث', 'ج', 'ح', 'خ',
  'د', 'ذ', 'ر', 'ز', 'س', 'ش', 'ص',
  'ض', 'ط', 'ظ', 'ع', 'غ', 'ف', 'ق',
  'ك', 'ل', 'م', 'ن', 'ه', 'و', 'ي',
];

export const RARE_ARABIC_LETTERS: readonly string[] = ['ذ', 'ض', 'ظ', 'غ'];

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g;
const NON_WORD_RE = /[^\p{L}\p{N}\s]/gu;

/**
 * Normalizes a single Arabic character according to leniency rules.
 */
export function normalizeArabicChar(ch: string, lenientHamza: boolean): string {
  if (!lenientHamza) {
    // Even in strict mode, normalize ٱ (alef wasla) to ا
    return ch === 'ٱ' ? 'ا' : ch;
  }
  if (ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ٱ' || ch === 'ء' || ch === 'ؤ' || ch === 'ئ') {
    if (ch === 'أ' || ch === 'إ' || ch === 'آ' || ch === 'ٱ') return 'ا';
  }
  if (ch === 'ى') return 'ي';
  if (ch === 'ة') return 'ه';
  return ch;
}

/**
 * Strips diacritics, tatweel, punctuation, collapses whitespace, and optionally normalizes hamza/alef/taa marbuta/alef maqsura.
 */
export function normalizeArabicText(
  raw: string,
  options: Pick<InsanHayawanRules, 'lenientHamza' | 'ignoreAlPrefix'>,
): string {
  let s = raw
    .trim()
    .toLowerCase()
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(NON_WORD_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s) return '';

  if (options.lenientHamza) {
    s = s
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه');
  } else {
    s = s.replace(/ٱ/g, 'ا');
  }

  if (options.ignoreAlPrefix && s.length >= 3 && s.startsWith('ال')) {
    s = s.slice(2).trim();
  }

  return s;
}

/**
 * Checks whether a player's answer starts with the target round letter.
 */
export function startsWithTargetLetter(
  rawAnswer: string,
  targetLetter: string,
  options: Pick<InsanHayawanRules, 'lenientHamza' | 'ignoreAlPrefix'>,
): boolean {
  const normWord = normalizeArabicText(rawAnswer, options);
  if (!normWord) return false;

  const firstChar = normWord[0];
  const normTarget = normalizeArabicChar(targetLetter, options.lenientHamza);

  if (options.lenientHamza) {
    return normalizeArabicChar(firstChar, true) === normTarget;
  }

  // In strict mode, 'أ' in ALL_ARABIC_LETTERS should match 'أ' (or 'ا' only if lenientHamza is on, or exact 'أ')
  // Wait: if user typed 'اسد' for 'أ' in strict mode, strict means exact hamza!
  return firstChar === targetLetter;
}

/**
 * Produces a canonical key for duplicate detection across players.
 */
export function getDuplicateKey(
  rawAnswer: string,
  options: Pick<InsanHayawanRules, 'lenientHamza' | 'ignoreAlPrefix'>,
): string {
  return normalizeArabicText(rawAnswer, options);
}

/**
 * Computes available letters based on rules and already used letters.
 */
export function getAvailableLetters(
  rules: Pick<InsanHayawanRules, 'excludeRareLetters' | 'excludeUsedLetters'>,
  usedLetters: string[],
): string[] {
  let pool = [...ALL_ARABIC_LETTERS];
  if (rules.excludeRareLetters) {
    pool = pool.filter((l) => !RARE_ARABIC_LETTERS.includes(l));
  }
  if (rules.excludeUsedLetters && usedLetters.length > 0) {
    const remaining = pool.filter((l) => !usedLetters.includes(l));
    if (remaining.length > 0) {
      pool = remaining;
    }
  }
  return pool;
}
