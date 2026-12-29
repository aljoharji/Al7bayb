/**
 * Smart Arabic text normalization, fuzzy matching, and single-word hint validation
 * for Kalimat Al-Sir (كلمة السر).
 */

const DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;
const PUNCTUATION_REGEX = /[^\p{L}\p{N}\s]/gu;

function stripDefiniteArticle(word: string): string {
  if (
    word.length >= 5 &&
    (word.startsWith('وال') ||
      word.startsWith('بال') ||
      word.startsWith('كال') ||
      word.startsWith('فال'))
  ) {
    return word.slice(3);
  }
  if (word.length >= 4 && (word.startsWith('ال') || word.startsWith('لل'))) {
    return word.slice(2);
  }
  return word;
}

export function normalizeArabicText(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(DIACRITICS_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(PUNCTUATION_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  return cleaned
    .split(' ')
    .map(stripDefiniteArticle)
    .filter(Boolean)
    .join(' ');
}

/**
 * Light Arabic stemmer for close singular/plural matching (e.g. حرف / أحرف، شجرة / شجرات).
 */
export function lightArabicStem(normWord: string): string {
  let w = normWord.replace(/\s+/g, '');
  if (!w) return '';

  // Remove common plural/feminine suffixes if stem remains >= 3 chars
  if (w.length >= 5 && (w.endsWith('ون') || w.endsWith('ين') || w.endsWith('ات') || w.endsWith('ان'))) {
    w = w.slice(0, -2);
  } else if (w.length >= 4 && w.endsWith('ه')) {
    w = w.slice(0, -1);
  }

  // Remove broken plural prefix 'ا' (e.g. أحرف -> حرف, أقلام -> قلم)
  if (w.length >= 4 && w.startsWith('ا')) {
    const withoutAlef = w.slice(1);
    if (withoutAlef.length >= 3) {
      w = withoutAlef;
    }
  }

  return w;
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }

  return prev[b.length];
}

function maxAllowedTypos(len: number): number {
  if (len <= 3) return 0;
  if (len <= 7) return 1;
  return 2;
}

export function isSmartArabicMatch(
  guess: string,
  target: string,
  aliases: string[] = [],
): boolean {
  const normGuess = normalizeArabicText(guess);
  if (!normGuess) return false;

  const candidates = [target, ...aliases];

  for (const cand of candidates) {
    const normCand = normalizeArabicText(cand);
    if (!normCand) continue;

    if (normGuess === normCand) return true;

    const compactGuess = normGuess.replace(/\s+/g, '');
    const compactCand = normCand.replace(/\s+/g, '');
    if (compactGuess === compactCand) return true;

    // Singular / plural light stem match
    const stemGuess = lightArabicStem(compactGuess);
    const stemCand = lightArabicStem(compactCand);
    if (stemGuess.length >= 3 && stemGuess === stemCand) {
      return true;
    }

    // Broken plural with internal 'و' or 'ا' (e.g., حرف / حروف، قلم / أقلام)
    const skeletonGuess = stemGuess.replace(/[اوي]/g, '');
    const skeletonCand = stemCand.replace(/[اوي]/g, '');
    if (
      skeletonGuess.length >= 3 &&
      skeletonGuess === skeletonCand &&
      Math.abs(stemGuess.length - stemCand.length) <= 2
    ) {
      return true;
    }

    // Fuzzy typo tolerance
    const maxLen = Math.max(compactGuess.length, compactCand.length);
    const threshold = maxAllowedTypos(maxLen);
    if (threshold > 0 && Math.abs(compactGuess.length - compactCand.length) <= threshold) {
      if (levenshteinDistance(compactGuess, compactCand) <= threshold) {
        return true;
      }
    }
  }

  return false;
}

export interface HintValidationResult {
  valid: boolean;
  reason?: { ar: string; en: string };
}

/**
 * Validates that a clue-giver's hint is:
 * 1. Non-empty
 * 2. Strictly a single word (no spaces)
 * 3. Not identical to or derived from the secret sub-word or secret mother word
 */
export function validateSingleWordHint(
  rawHint: string,
  secretSubWord: string,
  secretMotherWord: string,
  subAliases: string[] = [],
  motherAliases: string[] = [],
): HintValidationResult {
  const trimmed = rawHint.trim().replace(/\s+/g, ' ');
  if (!trimmed) {
    return {
      valid: false,
      reason: { ar: 'يرجى كتابة تلميح من كلمة واحدة.', en: 'Please enter a single-word hint.' },
    };
  }

  if (trimmed.includes(' ')) {
    return {
      valid: false,
      reason: {
        ar: 'ممنوع! يجب أن يكون التلميح كلمة واحدة فقط بدون مسافات.',
        en: 'Invalid! Hint must be strictly one word with no spaces.',
      },
    };
  }

  const normHint = normalizeArabicText(trimmed);
  if (!normHint) {
    return {
      valid: false,
      reason: { ar: 'يرجى إدخال كلمة صالحة.', en: 'Please enter a valid word.' },
    };
  }

  const forbidden = [secretSubWord, ...subAliases, secretMotherWord, ...motherAliases];
  for (const word of forbidden) {
    const normTarget = normalizeArabicText(word);
    if (!normTarget) continue;

    if (
      normHint === normTarget ||
      isSmartArabicMatch(trimmed, word) ||
      (normHint.length >= 3 &&
        normTarget.length >= 3 &&
        (normTarget.includes(normHint) || normHint.includes(normTarget)))
    ) {
      return {
        valid: false,
        reason: {
          ar: 'ممنوع! التلميح مطابق أو مشتق من الكلمة السرية.',
          en: 'Invalid! Hint cannot match or be derived from the secret word.',
        },
      };
    }
  }

  return { valid: true };
}
