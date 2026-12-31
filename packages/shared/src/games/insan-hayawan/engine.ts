import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import {
  getAvailableLetters,
  getDuplicateKey,
  startsWithTargetLetter,
} from './arabic.js';
import type {
  AnswerReviewItem,
  BestAnswerRecord,
  CategoryReviewState,
  InsanHayawanAction,
  InsanHayawanCategory,
  InsanHayawanRules,
  InsanHayawanState,
  RoundHistoryEntry,
  SanitizedInsanHayawanState,
} from './types.js';

export const CORE_CATEGORIES: InsanHayawanCategory[] = [
  { id: 'human', label: { ar: 'إنسان', en: 'Human' }, isCore: true },
  { id: 'animal', label: { ar: 'حيوان', en: 'Animal' }, isCore: true },
  { id: 'plant', label: { ar: 'نبات', en: 'Plant' }, isCore: true },
  { id: 'object', label: { ar: 'جماد', en: 'Object' }, isCore: true },
  { id: 'country', label: { ar: 'بلاد', en: 'Country' }, isCore: true },
];

export const OPTIONAL_CATEGORIES: Record<
  keyof Pick<
    InsanHayawanRules,
    'includeProfession' | 'includeFood' | 'includeBrand' | 'includeColor' | 'includeMedia'
  >,
  InsanHayawanCategory
> = {
  includeProfession: { id: 'profession', label: { ar: 'مهنة', en: 'Profession' }, isCore: false },
  includeFood: { id: 'food', label: { ar: 'أكلة', en: 'Food' }, isCore: false },
  includeBrand: { id: 'brand', label: { ar: 'ماركة', en: 'Brand' }, isCore: false },
  includeColor: { id: 'color', label: { ar: 'لون', en: 'Color' }, isCore: false },
  includeMedia: { id: 'media', label: { ar: 'فيلم / مسلسل', en: 'Movie / Show' }, isCore: false },
};

export const DEFAULT_INSAN_HAYAWAN_RULES: InsanHayawanRules = {
  roundCount: '5',
  roundDurationSeconds: '60',
  excludeRareLetters: true,
  excludeUsedLetters: true,
  lenientHamza: true,
  ignoreAlPrefix: true,
  includeProfession: false,
  includeFood: false,
  includeBrand: false,
  includeColor: false,
  includeMedia: false,
  reviewMode: 'vote',
  allowUndo: false,
};

export function normalizeInsanHayawanRules(raw: Record<string, unknown>): InsanHayawanRules {
  const roundCount =
    raw.roundCount === '5' || raw.roundCount === '7' || raw.roundCount === '10' || raw.roundCount === '12'
      ? raw.roundCount
      : DEFAULT_INSAN_HAYAWAN_RULES.roundCount;

  const roundDurationSeconds =
    raw.roundDurationSeconds === '45' ||
    raw.roundDurationSeconds === '60' ||
    raw.roundDurationSeconds === '90' ||
    raw.roundDurationSeconds === '120'
      ? raw.roundDurationSeconds
      : DEFAULT_INSAN_HAYAWAN_RULES.roundDurationSeconds;

  const reviewMode =
    raw.controlMode === 'host'
      ? 'host'
      : raw.reviewMode === 'host' && raw.controlMode !== 'all'
        ? 'host'
        : 'vote';

  return {
    roundCount,
    roundDurationSeconds,
    excludeRareLetters:
      typeof raw.excludeRareLetters === 'boolean'
        ? raw.excludeRareLetters
        : DEFAULT_INSAN_HAYAWAN_RULES.excludeRareLetters,
    excludeUsedLetters:
      typeof raw.excludeUsedLetters === 'boolean'
        ? raw.excludeUsedLetters
        : DEFAULT_INSAN_HAYAWAN_RULES.excludeUsedLetters,
    lenientHamza:
      typeof raw.lenientHamza === 'boolean' ? raw.lenientHamza : DEFAULT_INSAN_HAYAWAN_RULES.lenientHamza,
    ignoreAlPrefix:
      typeof raw.ignoreAlPrefix === 'boolean' ? raw.ignoreAlPrefix : DEFAULT_INSAN_HAYAWAN_RULES.ignoreAlPrefix,
    includeProfession:
      typeof raw.includeProfession === 'boolean' ? raw.includeProfession : DEFAULT_INSAN_HAYAWAN_RULES.includeProfession,
    includeFood: typeof raw.includeFood === 'boolean' ? raw.includeFood : DEFAULT_INSAN_HAYAWAN_RULES.includeFood,
    includeBrand: typeof raw.includeBrand === 'boolean' ? raw.includeBrand : DEFAULT_INSAN_HAYAWAN_RULES.includeBrand,
    includeColor: typeof raw.includeColor === 'boolean' ? raw.includeColor : DEFAULT_INSAN_HAYAWAN_RULES.includeColor,
    includeMedia: typeof raw.includeMedia === 'boolean' ? raw.includeMedia : DEFAULT_INSAN_HAYAWAN_RULES.includeMedia,
    reviewMode,
    allowUndo: false,
  };
}

export function buildActiveCategories(
  rules: InsanHayawanRules,
  customCategories: InsanHayawanCategory[] = [],
): InsanHayawanCategory[] {
  const list: InsanHayawanCategory[] = [...CORE_CATEGORIES];
  (Object.keys(OPTIONAL_CATEGORIES) as Array<keyof typeof OPTIONAL_CATEGORIES>).forEach((key) => {
    if (rules[key]) {
      list.push(OPTIONAL_CATEGORIES[key]);
    }
  });
  for (const custom of customCategories) {
    if (custom.id && custom.label.ar.trim()) {
      list.push({ ...custom, isCore: false, isCustom: true });
    }
  }
  return list;
}

function nextRandom(seed: number): { value: number; nextSeed: number } {
  const nextSeed = (seed * 1664525 + 1013904223) >>> 0;
  return { value: nextSeed / 4294967296, nextSeed };
}

function pickLetter(
  availableLetters: string[],
  seed: number,
  avoidLetter?: string,
): { letter: string; nextSeed: number } {
  const pool =
    avoidLetter && availableLetters.length > 1
      ? availableLetters.filter((l) => l !== avoidLetter)
      : availableLetters;
  const { value, nextSeed } = nextRandom(seed);
  const idx = Math.floor(value * pool.length) % pool.length;
  return { letter: pool[idx] ?? 'أ', nextSeed };
}

function createEmptyAnswers(
  players: Array<{ id: string }>,
  categories: InsanHayawanCategory[],
): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  for (const p of players) {
    out[p.id] = {};
    for (const c of categories) {
      out[p.id][c.id] = '';
    }
  }
  return out;
}

export function createInitialInsanHayawanState(params: {
  modeId: string;
  rules: InsanHayawanRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
  seed?: number;
}): InsanHayawanState {
  const rules = normalizeInsanHayawanRules(params.rules as unknown as Record<string, unknown>);
  const sortedPlayers = [...params.players]
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((p) => ({
      ...p,
      score: 0,
      roundScore: 0,
    }));

  const categories = buildActiveCategories(rules, []);
  const availableLetters = getAvailableLetters(rules, []);
  const initialSeed = (params.seed ?? Date.now()) >>> 0;
  const { letter, nextSeed } = pickLetter(availableLetters, initialSeed);
  const totalRounds = Number(rules.roundCount) || 5;

  return {
    phase: 'spinning',
    rules,
    players: sortedPlayers,
    categories,
    customCategories: [],
    currentRound: 1,
    totalRounds,
    currentLetter: letter,
    usedLetters: [],
    availableLetters,
    isPaused: false,
    remainingMsWhenPaused: null,
    roundEndsAt: null,
    answers: createEmptyAnswers(sortedPlayers, categories),
    stoppedByPlayerId: null,
    review: {},
    reviewCategoryIndex: 0,
    bestAnswerStars: {},
    roundHistory: [],
    seed: nextSeed,
  };
}

function resolveAnswerAcceptance(
  item: AnswerReviewItem,
  playerCount: number,
  reviewMode: InsanHayawanRules['reviewMode'],
): boolean {
  if (item.autoReason === 'empty') return false;
  if (item.hostOverride !== null) return item.hostOverride;
  if (reviewMode === 'host') return item.autoValid;

  const voteValues = Object.values(item.votes);
  if (voteValues.length === 0) return item.autoValid;

  const accepts = voteValues.filter(Boolean).length;
  const rejects = voteValues.length - accepts;
  if (accepts > rejects) return true;
  if (rejects > accepts) return false;
  // Tie: fall back to autoValid (or majority threshold if > half)
  return playerCount > 0 ? item.autoValid : false;
}

function recomputeReviewScores(state: InsanHayawanState): Record<string, CategoryReviewState> {
  const nextReview: Record<string, CategoryReviewState> = {};

  for (const cat of state.categories) {
    const catRev = state.review[cat.id];
    if (!catRev) continue;

    const updatedAnswers: Record<string, AnswerReviewItem> = {};
    const acceptedGroups = new Map<string, string[]>();

    for (const p of state.players) {
      const existing = catRev.answers[p.id];
      if (!existing) continue;
      const accepted = resolveAnswerAcceptance(existing, state.players.length, state.rules.reviewMode);
      const item: AnswerReviewItem = {
        ...existing,
        accepted,
        points: 0,
        isDuplicate: false,
      };
      updatedAnswers[p.id] = item;

      if (accepted && item.normalizedKey) {
        const list = acceptedGroups.get(item.normalizedKey) ?? [];
        list.push(p.id);
        acceptedGroups.set(item.normalizedKey, list);
      }
    }

    for (const [, pids] of acceptedGroups.entries()) {
      const isDuplicate = pids.length > 1;
      const pts = isDuplicate ? 5 : 10;
      for (const pid of pids) {
        if (updatedAnswers[pid]) {
          updatedAnswers[pid].isDuplicate = isDuplicate;
          updatedAnswers[pid].points = pts;
        }
      }
    }

    nextReview[cat.id] = {
      categoryId: cat.id,
      answers: updatedAnswers,
    };
  }

  return nextReview;
}

function enterReviewPhase(state: InsanHayawanState, stoppedByPlayerId: string | null): InsanHayawanState {
  const review: Record<string, CategoryReviewState> = {};

  for (const cat of state.categories) {
    const answersMap: Record<string, AnswerReviewItem> = {};
    for (const p of state.players) {
      const rawText = (state.answers[p.id]?.[cat.id] ?? '').trim();
      const normalizedKey = getDuplicateKey(rawText, state.rules);
      const isEmpty = rawText.length === 0;
      const validLetter = !isEmpty && startsWithTargetLetter(rawText, state.currentLetter, state.rules);
      const autoReason = isEmpty ? 'empty' : validLetter ? 'ok' : 'wrong_letter';
      const autoValid = autoReason === 'ok';

      answersMap[p.id] = {
        playerId: p.id,
        rawText,
        normalizedKey,
        autoValid,
        autoReason,
        votes: {},
        hostOverride: null,
        accepted: autoValid,
        points: 0,
        isDuplicate: false,
      };
    }
    review[cat.id] = { categoryId: cat.id, answers: answersMap };
  }

  const usedLetters = state.usedLetters.includes(state.currentLetter)
    ? state.usedLetters
    : [...state.usedLetters, state.currentLetter];

  const baseState: InsanHayawanState = {
    ...state,
    phase: 'review',
    isPaused: false,
    remainingMsWhenPaused: null,
    roundEndsAt: null,
    stoppedByPlayerId,
    usedLetters,
    review,
    reviewCategoryIndex: 0,
    bestAnswerStars: {},
  };

  return {
    ...baseState,
    review: recomputeReviewScores(baseState),
  };
}

function pickBestAnswerForRound(state: InsanHayawanState): BestAnswerRecord | null {
  const starCounts = new Map<string, number>();
  for (const star of Object.values(state.bestAnswerStars)) {
    const key = `${star.categoryId}::${star.targetPlayerId}`;
    starCounts.set(key, (starCounts.get(key) ?? 0) + 1);
  }

  let bestCandidate: BestAnswerRecord | null = null;
  let bestStarScore = -1;
  let bestPoints = -1;
  let bestLen = -1;

  for (const cat of state.categories) {
    const catRev = state.review[cat.id];
    if (!catRev) continue;
    for (const p of state.players) {
      const item = catRev.answers[p.id];
      if (!item || !item.accepted || item.points <= 0) continue;

      const key = `${cat.id}::${p.id}`;
      const stars = starCounts.get(key) ?? 0;
      const wordLen = item.rawText.trim().length;

      const isBetter =
        stars > bestStarScore ||
        (stars === bestStarScore && item.points > bestPoints) ||
        (stars === bestStarScore && item.points === bestPoints && wordLen > bestLen);

      if (isBetter) {
        bestStarScore = stars;
        bestPoints = item.points;
        bestLen = wordLen;
        bestCandidate = {
          roundNumber: state.currentRound,
          letter: state.currentLetter,
          playerId: p.id,
          playerName: p.name,
          categoryId: cat.id,
          categoryLabel: cat.label,
          word: item.rawText.trim(),
          points: item.points,
          starsCount: stars,
        };
      }
    }
  }

  return bestCandidate;
}

function finalizeRoundScoring(state: InsanHayawanState): {
  state: InsanHayawanState;
  events: GameEngineEvent[];
} {
  const finalizedReview = recomputeReviewScores(state);
  const stateWithFinalReview: InsanHayawanState = {
    ...state,
    review: finalizedReview,
  };

  const roundScores: Record<string, number> = {};
  for (const p of state.players) {
    roundScores[p.id] = 0;
  }

  for (const cat of state.categories) {
    const catRev = finalizedReview[cat.id];
    if (!catRev) continue;
    for (const p of state.players) {
      const item = catRev.answers[p.id];
      if (item) {
        roundScores[p.id] = (roundScores[p.id] ?? 0) + item.points;
      }
    }
  }

  const updatedPlayers = state.players.map((p) => ({
    ...p,
    roundScore: roundScores[p.id] ?? 0,
    score: p.score + (roundScores[p.id] ?? 0),
  }));

  const bestAnswer = pickBestAnswerForRound(stateWithFinalReview);
  const historyEntry: RoundHistoryEntry = {
    roundNumber: state.currentRound,
    letter: state.currentLetter,
    stoppedByPlayerId: state.stoppedByPlayerId,
    roundScores,
    bestAnswer,
  };

  const isFinalRound = state.currentRound >= state.totalRounds;
  const nextPhase = isFinalRound ? 'finished' : 'round_summary';

  const events: GameEngineEvent[] = [
    {
      type: isFinalRound ? 'win' : 'safe',
      message: isFinalRound
        ? { ar: 'انتهت اللعبة! تم احتساب النتائج النهائية.', en: 'Match complete! Final standings calculated.' }
        : {
            ar: `انتهت الجولة ${state.currentRound} وتم اعتماد النقاط.`,
            en: `Round ${state.currentRound} scored and saved.`,
          },
    },
  ];

  return {
    state: {
      ...stateWithFinalReview,
      players: updatedPlayers,
      roundHistory: [...state.roundHistory, historyEntry],
      phase: nextPhase,
    },
    events,
  };
}

export function applyInsanHayawanAction(
  state: InsanHayawanState,
  playerId: string,
  action: InsanHayawanAction,
): { state: InsanHayawanState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return {
      state,
      events: [],
      error: { ar: 'اللاعب غير موجود في الغرفة', en: 'Player not found in match' },
    };
  }

  switch (action.type) {
    case 'respin_letter': {
      if (state.phase !== 'spinning') {
        return { state, events: [] };
      }
      const available = getAvailableLetters(state.rules, state.usedLetters);
      const { letter, nextSeed } = pickLetter(available, state.seed, state.currentLetter);
      return {
        state: {
          ...state,
          availableLetters: available,
          currentLetter: letter,
          seed: nextSeed,
        },
        events: [
          {
            type: 'deal',
            actorId: playerId,
            message: { ar: `تم تدوير العجلة واختيار حرف (${letter})`, en: `Letter wheel landed on (${letter})` },
          },
        ],
      };
    }

    case 'begin_writing': {
      if (state.phase !== 'spinning') {
        return { state, events: [] };
      }
      const durationSec = Number(state.rules.roundDurationSeconds) || 60;
      return {
        state: {
          ...state,
          phase: 'writing',
          isPaused: false,
          remainingMsWhenPaused: null,
          roundEndsAt: Date.now() + durationSec * 1000,
          answers: createEmptyAnswers(state.players, state.categories),
          stoppedByPlayerId: null,
        },
        events: [
          {
            type: 'deal',
            actorId: playerId,
            message: {
              ar: `بدأت الجولة ${state.currentRound} بحرف (${state.currentLetter})!`,
              en: `Round ${state.currentRound} started with letter (${state.currentLetter})!`,
            },
          },
        ],
      };
    }

    case 'update_answers': {
      if (state.phase !== 'writing' || state.isPaused) {
        return { state, events: [] };
      }
      const sanitized: Record<string, string> = {};
      for (const cat of state.categories) {
        const val = action.answers[cat.id];
        sanitized[cat.id] = typeof val === 'string' ? val.slice(0, 60) : '';
      }
      return {
        state: {
          ...state,
          answers: {
            ...state.answers,
            [playerId]: sanitized,
          },
        },
        events: [],
      };
    }

    case 'stop_round': {
      if (state.phase !== 'writing' || state.isPaused) {
        return { state, events: [] };
      }
      const sanitized: Record<string, string> = {};
      for (const cat of state.categories) {
        const val = typeof action.answers[cat.id] === 'string' ? action.answers[cat.id].trim() : '';
        if (!val) {
          return {
            state,
            events: [],
            error: {
              ar: 'يجب تعبئة جميع الخانات قبل الضغط على "أتممت / إيقاف"!',
              en: 'Fill all categories before pressing Stop / Done!',
            },
          };
        }
        sanitized[cat.id] = val.slice(0, 60);
      }

      const stateWithAnswers: InsanHayawanState = {
        ...state,
        answers: {
          ...state.answers,
          [playerId]: sanitized,
        },
      };

      return {
        state: enterReviewPhase(stateWithAnswers, playerId),
        events: [
          {
            type: 'burn',
            actorId: playerId,
            message: {
              ar: `أتمّ ${player.name} جميع الخانات وأوقف الجولة!`,
              en: `${player.name} completed all categories and stopped the round!`,
            },
          },
        ],
      };
    }

    case 'toggle_pause': {
      if (state.phase !== 'writing') {
        return { state, events: [] };
      }
      if (!state.isPaused) {
        const remaining = state.roundEndsAt ? Math.max(1000, state.roundEndsAt - Date.now()) : 30000;
        return {
          state: {
            ...state,
            isPaused: true,
            remainingMsWhenPaused: remaining,
            roundEndsAt: null,
          },
          events: [
            {
              type: 'safe',
              actorId: playerId,
              message: { ar: 'تم إيقاف المؤقت مؤقتاً', en: 'Timer paused' },
            },
          ],
        };
      } else {
        const remaining = state.remainingMsWhenPaused ?? (Number(state.rules.roundDurationSeconds) || 60) * 1000;
        return {
          state: {
            ...state,
            isPaused: false,
            remainingMsWhenPaused: null,
            roundEndsAt: Date.now() + remaining,
          },
          events: [
            {
              type: 'safe',
              actorId: playerId,
              message: { ar: 'تم استئناف اللعب', en: 'Timer resumed' },
            },
          ],
        };
      }
    }

    case 'force_end_writing': {
      if (state.phase !== 'writing') {
        return { state, events: [] };
      }
      return {
        state: enterReviewPhase(state, null),
        events: [
          {
            type: 'safe',
            actorId: playerId,
            message: { ar: 'انتهى وقت الكتابة — بدأت المراجعة!', en: 'Time is up — review started!' },
          },
        ],
      };
    }

    case 'vote_answer': {
      if (state.phase !== 'review') return { state, events: [] };
      if (state.rules.reviewMode === 'host') {
        return {
          state,
          events: [],
          error: {
            ar: 'التحكيم للمضيف فقط في هذه الغرفة',
            en: 'Only the host judges answers in this room',
          },
        };
      }
      const catRev = state.review[action.categoryId];
      const item = catRev?.answers[action.targetPlayerId];
      if (!catRev || !item || item.autoReason === 'empty') {
        return { state, events: [] };
      }

      const nextVotes = { ...item.votes, [playerId]: action.accept };
      const nextState: InsanHayawanState = {
        ...state,
        review: {
          ...state.review,
          [action.categoryId]: {
            ...catRev,
            answers: {
              ...catRev.answers,
              [action.targetPlayerId]: {
                ...item,
                votes: nextVotes,
              },
            },
          },
        },
      };

      return {
        state: {
          ...nextState,
          review: recomputeReviewScores(nextState),
        },
        events: [],
      };
    }

    case 'host_override_answer': {
      if (state.phase !== 'review') return { state, events: [] };
      const catRev = state.review[action.categoryId];
      const item = catRev?.answers[action.targetPlayerId];
      if (!catRev || !item || item.autoReason === 'empty') {
        return { state, events: [] };
      }

      const nextState: InsanHayawanState = {
        ...state,
        review: {
          ...state.review,
          [action.categoryId]: {
            ...catRev,
            answers: {
              ...catRev.answers,
              [action.targetPlayerId]: {
                ...item,
                hostOverride: action.accept,
              },
            },
          },
        },
      };

      return {
        state: {
          ...nextState,
          review: recomputeReviewScores(nextState),
        },
        events: [],
      };
    }

    case 'star_best_answer': {
      if (state.phase !== 'review') return { state, events: [] };
      const catRev = state.review[action.categoryId];
      const item = catRev?.answers[action.targetPlayerId];
      if (!catRev || !item || !item.accepted) {
        return { state, events: [] };
      }

      const currentStar = state.bestAnswerStars[playerId];
      const isSame =
        currentStar?.categoryId === action.categoryId && currentStar?.targetPlayerId === action.targetPlayerId;

      const nextStars = { ...state.bestAnswerStars };
      if (isSame) {
        delete nextStars[playerId];
      } else {
        nextStars[playerId] = { categoryId: action.categoryId, targetPlayerId: action.targetPlayerId };
      }

      return {
        state: {
          ...state,
          bestAnswerStars: nextStars,
        },
        events: [],
      };
    }

    case 'prev_review_category': {
      if (state.phase !== 'review') return { state, events: [] };
      return {
        state: {
          ...state,
          reviewCategoryIndex: Math.max(0, state.reviewCategoryIndex - 1),
        },
        events: [],
      };
    }

    case 'next_review_category': {
      if (state.phase !== 'review') return { state, events: [] };
      if (state.reviewCategoryIndex < state.categories.length - 1) {
        return {
          state: {
            ...state,
            reviewCategoryIndex: state.reviewCategoryIndex + 1,
          },
          events: [],
        };
      }
      return finalizeRoundScoring(state);
    }

    case 'next_round': {
      if (state.phase !== 'round_summary') return { state, events: [] };
      const available = getAvailableLetters(state.rules, state.usedLetters);
      const { letter, nextSeed } = pickLetter(available, state.seed);
      return {
        state: {
          ...state,
          phase: 'spinning',
          currentRound: state.currentRound + 1,
          currentLetter: letter,
          availableLetters: available,
          isPaused: false,
          remainingMsWhenPaused: null,
          roundEndsAt: null,
          answers: createEmptyAnswers(state.players, state.categories),
          stoppedByPlayerId: null,
          review: {},
          reviewCategoryIndex: 0,
          bestAnswerStars: {},
          seed: nextSeed,
        },
        events: [
          {
            type: 'deal',
            actorId: playerId,
            message: {
              ar: `بدأت الجولة ${state.currentRound + 1}`,
              en: `Round ${state.currentRound + 1} ready`,
            },
          },
        ],
      };
    }

    case 'reset_scores': {
      const available = getAvailableLetters(state.rules, []);
      const { letter, nextSeed } = pickLetter(available, state.seed);
      return {
        state: {
          ...state,
          phase: 'spinning',
          currentRound: 1,
          currentLetter: letter,
          usedLetters: [],
          availableLetters: available,
          isPaused: false,
          remainingMsWhenPaused: null,
          roundEndsAt: null,
          players: state.players.map((p) => ({ ...p, score: 0, roundScore: 0 })),
          answers: createEmptyAnswers(state.players, state.categories),
          stoppedByPlayerId: null,
          review: {},
          reviewCategoryIndex: 0,
          bestAnswerStars: {},
          roundHistory: [],
          seed: nextSeed,
        },
        events: [
          {
            type: 'undo',
            actorId: playerId,
            message: { ar: 'تمت إعادة ضبط النتائج وبدء مباراة جديدة', en: 'Scores reset for a fresh match' },
          },
        ],
      };
    }

    case 'update_settings': {
      const mergedRules = normalizeInsanHayawanRules({
        ...(state.rules as unknown as Record<string, unknown>),
        ...(action.patch as unknown as Record<string, unknown>),
      });
      const customCategories = action.customCategories ?? state.customCategories;
      const nextCategories = buildActiveCategories(mergedRules, customCategories);
      const nextAvailable = getAvailableLetters(mergedRules, state.usedLetters);
      const nextTotalRounds = Math.max(state.currentRound, Number(mergedRules.roundCount) || 5);

      const nextAnswers = { ...state.answers };
      for (const p of state.players) {
        const existing = nextAnswers[p.id] ?? {};
        const updated: Record<string, string> = {};
        for (const c of nextCategories) {
          updated[c.id] = existing[c.id] ?? '';
        }
        nextAnswers[p.id] = updated;
      }

      return {
        state: {
          ...state,
          rules: mergedRules,
          customCategories,
          categories: nextCategories,
          availableLetters: nextAvailable,
          totalRounds: nextTotalRounds,
          answers: nextAnswers,
        },
        events: [
          {
            type: 'safe',
            actorId: playerId,
            message: { ar: 'تم تحديث إعدادات اللعبة', en: 'Game settings updated' },
          },
        ],
      };
    }
  }
}

export function resolveInsanHayawanTimeout(state: InsanHayawanState): {
  state: InsanHayawanState;
  events: GameEngineEvent[];
} {
  if (state.phase !== 'writing' || state.isPaused) {
    return { state, events: [] };
  }
  return {
    state: enterReviewPhase(state, null),
    events: [
      {
        type: 'safe',
        message: { ar: 'انتهى الوقت! حان وقت مراجعة الإجابات.', en: 'Time is up! Let us review the answers.' },
      },
    ],
  };
}

export function sanitizeInsanHayawanState(
  state: InsanHayawanState,
  viewerPlayerId: string | null,
): SanitizedInsanHayawanState {
  const myAnswers = viewerPlayerId ? state.answers[viewerPlayerId] ?? {} : {};
  const submittedCountByPlayer: Record<string, number> = {};
  for (const p of state.players) {
    const pAns = state.answers[p.id] ?? {};
    submittedCountByPlayer[p.id] = state.categories.filter((c) => (pAns[c.id] ?? '').trim().length > 0).length;
  }

  return {
    phase: state.phase,
    rules: state.rules,
    players: state.players,
    categories: state.categories,
    customCategories: state.customCategories,
    currentRound: state.currentRound,
    totalRounds: state.totalRounds,
    currentLetter: state.currentLetter,
    usedLetters: state.usedLetters,
    availableLetters: state.availableLetters,
    isPaused: state.isPaused,
    remainingMsWhenPaused: state.remainingMsWhenPaused,
    roundEndsAt: state.roundEndsAt,
    myAnswers,
    submittedCountByPlayer,
    stoppedByPlayerId: state.stoppedByPlayerId,
    review: state.review,
    reviewCategoryIndex: state.reviewCategoryIndex,
    bestAnswerStars: state.bestAnswerStars,
    roundHistory: state.roundHistory,
  };
}

export function getInsanHayawanMatchSummary(state: InsanHayawanState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;

  const maxScore = Math.max(...state.players.map((p) => p.score), 0);
  const winnerPlayerIds = state.players.filter((p) => p.score === maxScore).map((p) => p.id);

  const playerKills: Record<string, number> = {};
  const playerBurns: Record<string, number> = {};
  for (const p of state.players) {
    playerKills[p.id] = p.score;
    playerBurns[p.id] = 0;
  }
  for (const h of state.roundHistory) {
    if (h.stoppedByPlayerId) {
      playerBurns[h.stoppedByPlayerId] = (playerBurns[h.stoppedByPlayerId] ?? 0) + 1;
    }
  }

  return {
    winnerPlayerIds,
    winnerTeamIndex: null,
    playerKills,
    playerBurns,
  };
}
