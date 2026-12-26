import type { ClueCancelReason, TalmeehClue, TalmeehRules, TalmeehStrictness } from './types.js';

const ARABIC_DIACRITICS_RE = /[\u064B-\u065F\u0670\u0640]/g;
const PUNCTUATION_RE = /[^\p{L}\p{N}\s]/gu;
const PURE_NUMBER_RE = /^[0-9\u0660-\u0669]+$/;

export function normalizeWord(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(ARABIC_DIACRITICS_RE, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(PUNCTUATION_RE, '')
    .trim();
}

export function isSingleWord(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.length > 0 && !/\s/.test(trimmed);
}

export function isPureNumber(raw: string): boolean {
  return PURE_NUMBER_RE.test(raw.trim());
}

function isArabicWord(norm: string): boolean {
  return /[\u0600-\u06FF]/.test(norm);
}

export function stemWord(norm: string): string {
  if (!norm) return '';
  if (isArabicWord(norm)) {
    let s = norm;
    // Strip common Arabic proclitics + definite article
    if (s.length >= 5 && (s.startsWith('وال') || s.startsWith('بال') || s.startsWith('كال') || s.startsWith('فال'))) {
      s = s.slice(3);
    } else if (s.length >= 4 && (s.startsWith('ال') || s.startsWith('لل'))) {
      s = s.slice(2);
    }
    // Strip common Arabic plural/dual suffixes
    if (s.length >= 5 && (s.endsWith('تان') || s.endsWith('تين'))) {
      s = s.slice(0, -3);
    } else if (s.length >= 4 && (s.endsWith('ات') || s.endsWith('ون') || s.endsWith('ين') || s.endsWith('ان'))) {
      s = s.slice(0, -2);
    } else if (s.length >= 4 && s.endsWith('ه')) {
      s = s.slice(0, -1);
    }
    return s;
  }

  // English light stemming
  let s = norm;
  if (s.length >= 5 && s.endsWith('ies')) {
    s = s.slice(0, -3) + 'y';
  } else if (s.length >= 5 && s.endsWith('ing')) {
    s = s.slice(0, -3);
  } else if (s.length >= 4 && s.endsWith('ed')) {
    s = s.slice(0, -2);
  } else if (s.length >= 4 && s.endsWith('es')) {
    s = s.slice(0, -2);
  } else if (s.length >= 4 && s.endsWith('s') && !s.endsWith('ss')) {
    s = s.slice(0, -1);
  }
  return s;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  const curr = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

export function areWordsSimilar(
  rawA: string,
  rawB: string,
  strictness: TalmeehStrictness
): { similar: boolean; exact: boolean } {
  const a = normalizeWord(rawA);
  const b = normalizeWord(rawB);
  if (!a || !b) return { similar: false, exact: false };
  if (a === b) return { similar: true, exact: true };

  // Strip only 'ال' for lenient check
  const stripAl = (w: string) => (isArabicWord(w) && w.length >= 4 && w.startsWith('ال') ? w.slice(2) : w);
  if (stripAl(a) === stripAl(b)) {
    return { similar: true, exact: true };
  }

  if (strictness === 'lenient') {
    return { similar: false, exact: false };
  }

  const stemA = stemWord(a);
  const stemB = stemWord(b);
  if (stemA === stemB) {
    return { similar: true, exact: false };
  }

  if (strictness === 'strict') {
    const minLen = Math.min(stemA.length, stemB.length);
    if (minLen >= 3 && (stemA.includes(stemB) || stemB.includes(stemA))) {
      return { similar: true, exact: false };
    }
    const maxLen = Math.max(a.length, b.length);
    const dist = levenshtein(a, b);
    if ((maxLen >= 4 && dist <= 1) || (maxLen >= 7 && dist <= 2)) {
      return { similar: true, exact: false };
    }
  }

  return { similar: false, exact: false };
}

export function matchesSecretWord(
  clueText: string,
  secretWord: string,
  secretWordAlt: string,
  strictness: TalmeehStrictness
): boolean {
  const checkMain = areWordsSimilar(clueText, secretWord, strictness === 'lenient' ? 'standard' : strictness);
  if (checkMain.similar) return true;
  if (secretWordAlt) {
    const checkAlt = areWordsSimilar(clueText, secretWordAlt, strictness === 'lenient' ? 'standard' : strictness);
    if (checkAlt.similar) return true;
  }
  return false;
}

export function evaluateClues(
  clues: TalmeehClue[],
  secretWord: string,
  secretWordAlt: string,
  rules: TalmeehRules
): TalmeehClue[] {
  const reasons = new Map<number, ClueCancelReason>();

  for (let i = 0; i < clues.length; i++) {
    const clue = clues[i];
    if (!rules.allowNumbersAndNames && isPureNumber(clue.text)) {
      reasons.set(i, 'invalid_number');
      continue;
    }
    if (matchesSecretWord(clue.text, secretWord, secretWordAlt, rules.strictness)) {
      reasons.set(i, 'secret_match');
    }
  }

  for (let i = 0; i < clues.length; i++) {
    for (let j = i + 1; j < clues.length; j++) {
      const { similar, exact } = areWordsSimilar(clues[i].text, clues[j].text, rules.strictness);
      if (similar) {
        const reason: ClueCancelReason = exact ? 'duplicate' : 'similar';
        if (!reasons.has(i)) reasons.set(i, reason);
        if (!reasons.has(j)) reasons.set(j, reason);
      }
    }
  }

  return clues.map((clue, idx) => {
    const reason = reasons.get(idx);
    const autoCancelled = Boolean(reason);
    return {
      ...clue,
      autoCancelled,
      cancelReason: reason,
      isCancelled: autoCancelled,
    };
  });
}

export function isGuessCorrect(guess: string, secretWord: string, secretWordAlt?: string): boolean {
  const g = normalizeWord(guess);
  const s = normalizeWord(secretWord);
  if (!g || !s) return false;
  if (g === s || stemWord(g) === stemWord(s)) return true;
  if (Math.max(g.length, s.length) >= 5 && levenshtein(g, s) <= 1) return true;

  if (secretWordAlt) {
    const alt = normalizeWord(secretWordAlt);
    if (alt && (g === alt || stemWord(g) === stemWord(alt))) return true;
  }
  return false;
}
