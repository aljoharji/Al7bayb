/**
 * Smart Arabic & bilingual text normalization and fuzzy answer matching for Family Feud.
 * Handles:
 * - Diacritics (تشكيل) & tatweel (ـ)
 * - Alef variants (أ إ آ ٱ -> ا), taa marbuta (ة -> ه), alef maqsura (ى -> ي), hamza on waw/ya
 * - Definite article "ال" (and prefixes وال / بال / كال / فال / لل)
 * - Minor spelling typos via Levenshtein distance
 * - Built-in synonyms per answer
 */

const DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u0640]/g;
const PUNCTUATION_REGEX = /[^\p{L}\p{N}\s]/gu;

function stripDefiniteArticle(word: string): string {
  if (word.length >= 5 && (word.startsWith('وال') || word.startsWith('بال') || word.startsWith('كال') || word.startsWith('فال'))) {
    return word.slice(3);
  }
  if (word.length >= 4 && word.startsWith('ال')) {
    return word.slice(2);
  }
  if (word.length >= 4 && word.startsWith('لل')) {
    return word.slice(2);
  }
  return word;
}

export function normalizeFeudArabicText(raw: string): string {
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
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }

  return prev[b.length];
}

function maxAllowedTypos(len: number): number {
  if (len <= 2) return 0;
  if (len <= 5) return 1;
  if (len <= 9) return 2;
  return 3;
}

function isCandidateMatch(normGuess: string, normCandidate: string): boolean {
  if (!normGuess || !normCandidate) return false;
  if (normGuess === normCandidate) return true;

  // Compact comparison (handles missing spaces like "كوب ماء" vs "كوبماء")
  const compactGuess = normGuess.replace(/\s+/g, '');
  const compactCand = normCandidate.replace(/\s+/g, '');
  if (compactGuess === compactCand) return true;

  // Substring match for meaningful words (>= 3 chars) when ratio is reasonable
  if (compactGuess.length >= 3 && compactCand.length >= 3) {
    if (compactCand.includes(compactGuess) && compactGuess.length / compactCand.length >= 0.55) {
      return true;
    }
    if (compactGuess.includes(compactCand) && compactCand.length / compactGuess.length >= 0.55) {
      return true;
    }
  }

  // Token-level match: if multi-word candidate contains exact/fuzzy token matching single-word guess
  const guessTokens = normGuess.split(' ');
  const candTokens = normCandidate.split(' ');
  if (guessTokens.length === 1 && candTokens.length > 1 && compactGuess.length >= 3) {
    for (const tok of candTokens) {
      if (tok.length >= 3 && levenshteinDistance(compactGuess, tok) <= maxAllowedTypos(Math.max(compactGuess.length, tok.length))) {
        return true;
      }
    }
  }

  // Full-string Levenshtein fuzzy match
  const maxLen = Math.max(compactGuess.length, compactCand.length);
  const dist = levenshteinDistance(compactGuess, compactCand);
  if (dist <= maxAllowedTypos(maxLen) && dist / maxLen <= 0.34) {
    return true;
  }

  return false;
}

export function findMatchingAnswerIndex(
  guess: string,
  answers: Array<{ text: string; synonyms?: string[]; revealed?: boolean }>
): number {
  const normGuess = normalizeFeudArabicText(guess);
  if (normGuess.length < 2) return -1;

  // First pass: exact normalized match on unrevealed answers
  for (let i = 0; i < answers.length; i++) {
    if (answers[i].revealed) continue;
    const candidates = [answers[i].text, ...(answers[i].synonyms ?? [])];
    for (const cand of candidates) {
      if (normalizeFeudArabicText(cand) === normGuess) {
        return i;
      }
    }
  }

  // Second pass: fuzzy / synonym / partial match on unrevealed answers
  for (let i = 0; i < answers.length; i++) {
    if (answers[i].revealed) continue;
    const candidates = [answers[i].text, ...(answers[i].synonyms ?? [])];
    for (const cand of candidates) {
      if (isCandidateMatch(normGuess, normalizeFeudArabicText(cand))) {
        return i;
      }
    }
  }

  return -1;
}
