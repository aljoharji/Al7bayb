import type { KhammenQuestion } from './types.js';

const DIACRITICS_RE = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL_RE = /\u0640/g;
const PUNCT_RE = /[^\p{L}\p{N}\s]/gu;

/**
 * Normalize Arabic & English text for resilient answer matching:
 * - Lowercase
 * - Remove Arabic diacritics (tashkeel) and tatweel
 * - Normalize Alef forms (أ إ آ ٱ -> ا)
 * - Normalize Teh Marbuta (ة -> ه) and Alef Maksura (ى -> ي)
 * - Normalize Hamza-on-seat (ؤ -> و, ئ -> ي)
 * - Normalize Persian/borrowed letters (ڤ -> ف, پ -> ب, گ -> ك, چ -> ج)
 * - Collapse whitespace and strip punctuation
 */
export function normalizeGuessText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(DIACRITICS_RE, '')
    .replace(TATWEEL_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ڤ/g, 'ف')
    .replace(/پ/g, 'ب')
    .replace(/گ/g, 'ك')
    .replace(/چ/g, 'ج')
    .replace(PUNCT_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strip leading definite article "ال" from Arabic tokens longer than 3 chars.
 */
export function stripAlPrefix(normalized: string): string {
  return normalized
    .split(' ')
    .map((word) => {
      if (word.startsWith('ال') && word.length > 3) {
        return word.slice(2);
      }
      return word;
    })
    .join(' ')
    .trim();
}

/**
 * Compute Levenshtein edit distance between two strings.
 */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    const chA = a[i - 1];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = chA === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        curr[j - 1] + 1,
        prev[j] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j += 1) {
      prev[j] = curr[j];
    }
  }

  return prev[b.length];
}

export interface MatchResult {
  matchedIndex: number;
  matchType: 'exact' | 'normalized' | 'fuzzy';
}

function getCandidateForms(text: string): string[] {
  const norm = normalizeGuessText(text);
  const stripped = stripAlPrefix(norm);
  if (!norm) return [];
  if (stripped && stripped !== norm) return [norm, stripped];
  return [norm];
}

/**
 * Match a player's guess against the 10 answers (and their aliases) of a question.
 * Returns the 0-based index of the matched answer, or null if no match.
 */
export function matchQuestionAnswer(
  rawGuess: string,
  question: KhammenQuestion
): MatchResult | null {
  const guessForms = getCandidateForms(rawGuess);
  if (guessForms.length === 0) return null;

  // 1. Exact / normalized match (including ال-stripped)
  for (let idx = 0; idx < question.answers.length; idx += 1) {
    const ans = question.answers[idx];
    const targets = [ans.display, ...ans.aliases];
    for (const target of targets) {
      const targetForms = getCandidateForms(target);
      for (const gf of guessForms) {
        if (targetForms.includes(gf)) {
          return {
            matchedIndex: idx,
            matchType: gf === normalizeGuessText(ans.display) ? 'exact' : 'normalized',
          };
        }
      }
    }
  }

  // 2. Fuzzy typo-tolerant match (for inputs >= 4 chars)
  const primaryGuess = guessForms[guessForms.length - 1]; // stripped if available
  if (primaryGuess.length < 4) return null;

  const maxDist = primaryGuess.length >= 8 ? 2 : 1;
  let bestIdx = -1;
  let bestDist = Infinity;

  for (let idx = 0; idx < question.answers.length; idx += 1) {
    const ans = question.answers[idx];
    const targets = [ans.display, ...ans.aliases];
    for (const target of targets) {
      const targetForms = getCandidateForms(target);
      for (const tf of targetForms) {
        if (tf.length < 4) continue;
        // Quick length-difference bound
        if (Math.abs(tf.length - primaryGuess.length) > maxDist) continue;
        const dist = levenshtein(primaryGuess, tf);
        if (dist <= maxDist && dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      }
    }
  }

  if (bestIdx >= 0) {
    return { matchedIndex: bestIdx, matchType: 'fuzzy' };
  }

  return null;
}
