import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import { evaluateClues, isGuessCorrect, isPureNumber, isSingleWord, matchesSecretWord } from './similarity.js';
import { TALMEEH_WORD_BANK } from './words.js';
import type {
  SanitizedTalmeehClue,
  SanitizedTalmeehState,
  TalmeehAction,
  TalmeehCard,
  TalmeehCategory,
  TalmeehGuessMode,
  TalmeehLanguage,
  TalmeehNumberSelection,
  TalmeehOutcome,
  TalmeehPlayer,
  TalmeehRoundRecord,
  TalmeehRules,
  TalmeehState,
  TalmeehStrictness,
} from './types.js';

export const DEFAULT_TALMEEH_RULES: TalmeehRules = {
  roundCount: '13',
  language: 'ar',
  category: 'all',
  numberSelection: 'guesser',
  guessMode: 'typed',
  strictness: 'standard',
  allowNumbersAndNames: false,
  helperManualReview: true,
  threePlayerTwoClues: true,
  wrongGuessExtraPenalty: true,
  clueTimerSeconds: '0',
  guessTimerSeconds: '0',
};

export function normalizeTalmeehRules(raw: Record<string, unknown>): TalmeehRules {
  const roundCount = ['7', '10', '13', '16'].includes(String(raw.roundCount))
    ? String(raw.roundCount)
    : DEFAULT_TALMEEH_RULES.roundCount;
  const language: TalmeehLanguage =
    raw.language === 'ar' || raw.language === 'en' || raw.language === 'mixed'
      ? raw.language
      : DEFAULT_TALMEEH_RULES.language;
  const validCategories: TalmeehCategory[] = ['all', 'general', 'food', 'places', 'objects', 'nature', 'culture'];
  const category: TalmeehCategory = validCategories.includes(raw.category as TalmeehCategory)
    ? (raw.category as TalmeehCategory)
    : DEFAULT_TALMEEH_RULES.category;
  const numberSelection: TalmeehNumberSelection =
    raw.numberSelection === 'guesser' || raw.numberSelection === 'random'
      ? raw.numberSelection
      : DEFAULT_TALMEEH_RULES.numberSelection;
  const guessMode: TalmeehGuessMode =
    raw.guessMode === 'typed' || raw.guessMode === 'verbal'
      ? raw.guessMode
      : DEFAULT_TALMEEH_RULES.guessMode;
  const strictness: TalmeehStrictness =
    raw.strictness === 'lenient' || raw.strictness === 'standard' || raw.strictness === 'strict'
      ? raw.strictness
      : DEFAULT_TALMEEH_RULES.strictness;

  const clueTimerSeconds = ['0', '30', '45', '60', '90'].includes(String(raw.clueTimerSeconds))
    ? String(raw.clueTimerSeconds)
    : DEFAULT_TALMEEH_RULES.clueTimerSeconds;
  const guessTimerSeconds = ['0', '30', '45', '60'].includes(String(raw.guessTimerSeconds))
    ? String(raw.guessTimerSeconds)
    : DEFAULT_TALMEEH_RULES.guessTimerSeconds;

  return {
    roundCount,
    language,
    category,
    numberSelection,
    guessMode,
    strictness,
    allowNumbersAndNames: Boolean(raw.allowNumbersAndNames ?? DEFAULT_TALMEEH_RULES.allowNumbersAndNames),
    helperManualReview: Boolean(raw.helperManualReview ?? DEFAULT_TALMEEH_RULES.helperManualReview),
    threePlayerTwoClues: Boolean(raw.threePlayerTwoClues ?? DEFAULT_TALMEEH_RULES.threePlayerTwoClues),
    wrongGuessExtraPenalty: Boolean(raw.wrongGuessExtraPenalty ?? DEFAULT_TALMEEH_RULES.wrongGuessExtraPenalty),
    clueTimerSeconds,
    guessTimerSeconds,
  };
}

function createRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getRequiredCluesPerHelper(state: Pick<TalmeehState, 'players' | 'rules'>): number {
  return state.players.length === 3 && state.rules.threePlayerTwoClues ? 2 : 1;
}

function getActiveCardWords(card: TalmeehCard, lang: 'ar' | 'en'): [string, string, string, string, string] {
  return lang === 'en' ? card.wordsEn : card.wordsAr;
}

function getAltCardWords(card: TalmeehCard, lang: 'ar' | 'en'): [string, string, string, string, string] {
  return lang === 'en' ? card.wordsAr : card.wordsEn;
}

function resolveRoundCardLang(rules: TalmeehRules, roundNumber: number): 'ar' | 'en' {
  if (rules.language === 'en') return 'en';
  if (rules.language === 'mixed') return roundNumber % 2 === 0 ? 'en' : 'ar';
  return 'ar';
}

function buildDeck(category: TalmeehCategory, seed: number): TalmeehCard[] {
  const filtered =
    category === 'all'
      ? TALMEEH_WORD_BANK
      : TALMEEH_WORD_BANK.filter((card) => card.category === category);
  const pool = filtered.length > 0 ? filtered : TALMEEH_WORD_BANK;
  return shuffleWithRng(pool, createRng(seed));
}

function drawNextCard(state: TalmeehState): { card: TalmeehCard; nextCursor: number; nextDeck: TalmeehCard[] } {
  if (state.deckCursor < state.deck.length) {
    return {
      card: state.deck[state.deckCursor],
      nextCursor: state.deckCursor + 1,
      nextDeck: state.deck,
    };
  }
  const reshuffled = shuffleWithRng(state.deck, createRng(state.seed + state.roundNumber * 97));
  return {
    card: reshuffled[0],
    nextCursor: 1,
    nextDeck: reshuffled,
  };
}

function startRound(state: TalmeehState, roundNumber: number, guesserSeatIndex: number): TalmeehState {
  const { card, nextCursor, nextDeck } = drawNextCard(state);
  const cardLang = resolveRoundCardLang(state.rules, roundNumber);
  const autoNumber = state.rules.numberSelection === 'random' ? ((state.seed + roundNumber * 31) % 5) + 1 : null;

  return {
    ...state,
    phase: autoNumber !== null ? 'writing_clues' : 'picking_number',
    roundNumber,
    guesserSeatIndex,
    deck: nextDeck,
    deckCursor: nextCursor,
    currentCard: card,
    currentCardLang: cardLang,
    chosenNumber: autoNumber,
    clues: [],
    lastGuessText: null,
    lastOutcome: null,
  };
}

export function createInitialTalmeehState(params: {
  modeId: string;
  rules: TalmeehRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
  seed?: number;
}): TalmeehState {
  const rules = normalizeTalmeehRules(params.rules as unknown as Record<string, unknown>);
  const seed = params.seed ?? Date.now();
  const totalRounds = Number(rules.roundCount) || 13;
  const players: TalmeehPlayer[] = [...params.players]
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      color: p.color,
    }));

  const deck = buildDeck(rules.category, seed);

  const rawRules = params.rules as unknown as Record<string, unknown>;
  const controlMode: 'host' | 'all' = rawRules.controlMode === 'all' ? 'all' : 'host';
  const hostId = typeof rawRules.hostId === 'string' && rawRules.hostId ? rawRules.hostId : players[0]?.id ?? '';

  const baseState: TalmeehState = {
    phase: 'picking_number',
    modeId: params.modeId,
    rules,
    controlMode,
    hostId,
    players,
    roundNumber: 1,
    totalRoundsTarget: totalRounds,
    cardsRemaining: totalRounds,
    score: 0,
    guesserSeatIndex: 0,
    deck,
    deckCursor: 0,
    currentCard: null,
    currentCardLang: 'ar',
    chosenNumber: null,
    clues: [],
    lastGuessText: null,
    lastOutcome: null,
    history: [],
    seed,
  };

  return startRound(baseState, 1, 0);
}

function getSecretWords(state: TalmeehState): { secretWord: string; secretWordAlt: string } {
  if (!state.currentCard || !state.chosenNumber) {
    return { secretWord: '', secretWordAlt: '' };
  }
  const idx = state.chosenNumber - 1;
  const words = getActiveCardWords(state.currentCard, state.currentCardLang);
  const altWords = getAltCardWords(state.currentCard, state.currentCardLang);
  return {
    secretWord: words[idx] ?? '',
    secretWordAlt: altWords[idx] ?? '',
  };
}

function finalizeRoundOutcome(
  state: TalmeehState,
  outcome: TalmeehOutcome,
  guessText?: string
): { state: TalmeehState; events: GameEngineEvent[] } {
  const guesser = state.players[state.guesserSeatIndex];
  const { secretWord, secretWordAlt } = getSecretWords(state);
  const cardWords = state.currentCard
    ? getActiveCardWords(state.currentCard, state.currentCardLang)
    : (['', '', '', '', ''] as [string, string, string, string, string]);

  let cardsUsed = 1;
  let extraPenalty = 0;
  if (outcome === 'wrong' && state.rules.wrongGuessExtraPenalty && state.cardsRemaining > 1) {
    extraPenalty = 1;
    cardsUsed = 2;
  }

  const nextCardsRemaining = Math.max(0, state.cardsRemaining - cardsUsed);
  const nextScore = outcome === 'correct' ? state.score + 1 : state.score;

  const record: TalmeehRoundRecord = {
    roundNumber: state.roundNumber,
    guesserId: guesser.id,
    cardId: state.currentCard?.id ?? 'unknown',
    category: state.currentCard?.category ?? 'general',
    cardWords,
    chosenNumber: state.chosenNumber ?? 1,
    secretWord,
    secretWordAlt,
    clues: state.clues,
    guessText,
    outcome,
    cardsPenalized: extraPenalty,
  };

  const nextPhase = nextCardsRemaining <= 0 ? 'finished' : 'round_result';

  const events: GameEngineEvent[] = [
    {
      type: outcome === 'correct' ? 'win' : outcome === 'wrong' ? 'burn' : 'move',
      actorId: guesser.id,
      message:
        outcome === 'correct'
          ? {
              ar: `أحسنت يا ${guesser.name}! خمّن "${secretWord}" بنجاح.`,
              en: `Nice! ${guesser.name} guessed "${secretWord}" correctly.`,
            }
          : outcome === 'wrong'
            ? {
                ar: `تخمين خاطئ من ${guesser.name}. الكلمة كانت "${secretWord}".`,
                en: `Wrong guess by ${guesser.name}. The word was "${secretWord}".`,
              }
            : {
                ar: `تم تخطّي الجولة. الكلمة كانت "${secretWord}".`,
                en: `Round skipped. The word was "${secretWord}".`,
              },
    },
  ];

  return {
    state: {
      ...state,
      phase: nextPhase,
      cardsRemaining: nextCardsRemaining,
      score: nextScore,
      lastGuessText: guessText ?? null,
      lastOutcome: outcome,
      history: [...state.history, record],
    },
    events,
  };
}

export function applyTalmeehAction(
  state: TalmeehState,
  playerId: string,
  action: TalmeehAction
): { state: TalmeehState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  const guesser = state.players[state.guesserSeatIndex];
  if (!guesser) {
    return { state, events: [], error: { ar: 'حالة غير صالحة', en: 'Invalid game state' } };
  }

  if (action.type === 'add_custom_cards') {
    if (!Array.isArray(action.cards) || action.cards.length === 0) {
      return { state, events: [], error: { ar: 'أضف بطاقة واحدة على الأقل', en: 'Add at least one card' } };
    }
    const customCards: TalmeehCard[] = action.cards.map((c, idx) => ({
      id: `custom_${state.seed}_${state.deck.length + idx + 1}`,
      category: c.category ?? 'general',
      wordsAr: c.words,
      wordsEn: c.words,
      isCustom: true,
    }));
    // Insert custom cards near the top of the remaining deck so players see them soon!
    const before = state.deck.slice(0, state.deckCursor);
    const after = state.deck.slice(state.deckCursor);
    const mergedAfter = shuffleWithRng([...customCards, ...after], createRng(state.seed + customCards.length * 13));
    return {
      state: {
        ...state,
        deck: [...before, ...mergedAfter],
      },
      events: [
        {
          type: 'deal',
          actorId: playerId,
          message: {
            ar: `تمت إضافة ${customCards.length} بطاقة مخصصة إلى السحب.`,
            en: `Added ${customCards.length} custom card(s) to the deck.`,
          },
        },
      ],
    };
  }

  if (state.phase === 'finished') {
    return { state, events: [], error: { ar: 'انتهت المباراة بالفعل', en: 'Match already finished' } };
  }

  switch (action.type) {
    case 'pick_number': {
      if (state.phase !== 'picking_number') {
        return { state, events: [], error: { ar: 'ليس وقت اختيار الرقم', en: 'Not in number selection phase' } };
      }
      if (playerId !== guesser.id) {
        return { state, events: [], error: { ar: 'المخمّن فقط يختار الرقم', en: 'Only the guesser picks the number' } };
      }
      const num = Number(action.number);
      if (!Number.isInteger(num) || num < 1 || num > 5) {
        return { state, events: [], error: { ar: 'اختر رقماً من 1 إلى 5', en: 'Pick a number from 1 to 5' } };
      }
      return {
        state: {
          ...state,
          chosenNumber: num,
          phase: 'writing_clues',
        },
        events: [
          {
            type: 'deal',
            actorId: playerId,
            message: {
              ar: `اختار ${guesser.name} الرقم ${num}. دور المساعدين لكتابة التلميحات!`,
              en: `${guesser.name} picked #${num}. Helpers, write your clues!`,
            },
          },
        ],
      };
    }

    case 'submit_clue': {
      if (state.phase !== 'writing_clues') {
        return { state, events: [], error: { ar: 'ليس وقت كتابة التلميحات', en: 'Not in clue writing phase' } };
      }
      if (playerId === guesser.id) {
        return { state, events: [], error: { ar: 'المخمّن لا يكتب تلميحات', en: 'Guesser cannot submit clues' } };
      }
      const trimmed = action.text.trim();
      if (!isSingleWord(trimmed)) {
        return {
          state,
          events: [],
          error: { ar: 'التلميح يجب أن يكون كلمة واحدة فقط بدون مسافات', en: 'Clue must be a single word without spaces' },
        };
      }
      if (!state.rules.allowNumbersAndNames && isPureNumber(trimmed)) {
        return {
          state,
          events: [],
          error: { ar: 'الأرقام غير مسموحة في التلميحات حسب الإعدادات', en: 'Numbers are disabled by room rules' },
        };
      }

      const { secretWord, secretWordAlt } = getSecretWords(state);
      if (matchesSecretWord(trimmed, secretWord, secretWordAlt, state.rules.strictness)) {
        return {
          state,
          events: [],
          error: {
            ar: 'ممنوع استخدام الكلمة السرية أو جذرها أو ترجمتها كتلميح!',
            en: 'Cannot use the secret word, its root, or its translation as a clue!',
          },
        };
      }

      const requiredPerHelper = getRequiredCluesPerHelper(state);
      const slotIndex = action.slotIndex ?? state.clues.filter((c) => c.playerId === playerId).length;
      if (slotIndex < 0 || slotIndex >= requiredPerHelper) {
        return { state, events: [], error: { ar: 'أرسلت جميع تلميحاتك لهذه الجولة', en: 'Already submitted all clues' } };
      }

      const existingIdx = state.clues.findIndex((c) => c.playerId === playerId && c.slotIndex === slotIndex);
      const newClue = {
        id: `clue_${state.roundNumber}_${playerId}_${slotIndex}`,
        playerId,
        slotIndex,
        text: trimmed,
        autoCancelled: false,
        isCancelled: false,
      };

      const nextClues =
        existingIdx >= 0
          ? state.clues.map((c, idx) => (idx === existingIdx ? newClue : c))
          : [...state.clues, newClue];

      const helperCount = state.players.length - 1;
      const allSubmitted = nextClues.length >= helperCount * requiredPerHelper;

      if (!allSubmitted) {
        return {
          state: { ...state, clues: nextClues },
          events: [
            {
              type: 'safe',
              actorId: playerId,
              message: { ar: 'تم قفل التلميح سراً.', en: 'Clue locked in secretly.' },
            },
          ],
        };
      }

      // All helpers submitted! Run automatic Just One duplicate filter
      const evaluated = evaluateClues(nextClues, secretWord, secretWordAlt, state.rules);
      const nextPhase = state.rules.helperManualReview ? 'review_clues' : 'guessing';

      return {
        state: {
          ...state,
          clues: evaluated,
          phase: nextPhase,
        },
        events: [
          {
            type: 'exchange',
            message: {
              ar: state.rules.helperManualReview
                ? 'تم جمع التلميحات وتصفيتها! راجعوها قبل كشفها للمخمّن.'
                : 'تم كشف التلميحات المتبقية للمخمّن!',
              en: state.rules.helperManualReview
                ? 'All clues collected & filtered! Review before revealing to the guesser.'
                : 'Remaining clues revealed to the guesser!',
            },
          },
        ],
      };
    }

    case 'toggle_clue_cancel': {
      if (state.phase !== 'review_clues') {
        return { state, events: [], error: { ar: 'المراجعة متاحة فقط في مرحلة التصفية', en: 'Review is only available in review phase' } };
      }
      if (playerId === guesser.id) {
        return { state, events: [], error: { ar: 'المخمّن لا يراجع التلميحات', en: 'Guesser cannot review clues' } };
      }
      if (state.controlMode === 'host' && state.hostId !== guesser.id && playerId !== state.hostId) {
        return { state, events: [], error: { ar: 'فقط المضيف يقدر يخفي أو يظهر التلميحات', en: 'Only the host can hide or show clues' } };
      }
      const nextClues = state.clues.map((c) => {
        if (c.id !== action.clueId) return c;
        const nextCancelled = !c.isCancelled;
        return {
          ...c,
          isCancelled: nextCancelled,
          cancelReason: nextCancelled ? c.cancelReason ?? 'manual' : undefined,
        };
      });
      return {
        state: { ...state, clues: nextClues },
        events: [],
      };
    }

    case 'reveal_to_guesser': {
      if (state.phase !== 'review_clues') {
        return { state, events: [], error: { ar: 'ليس في مرحلة المراجعة', en: 'Not in review phase' } };
      }
      if (playerId === guesser.id) {
        return { state, events: [], error: { ar: 'المخمّن لا يكشف التلميحات', en: 'Guesser cannot reveal clues' } };
      }
      if (state.controlMode === 'host' && state.hostId !== guesser.id && playerId !== state.hostId) {
        return { state, events: [], error: { ar: 'فقط المضيف يقدر يكشف التلميحات للمخمّن', en: 'Only the host can reveal clues to the guesser' } };
      }
      return {
        state: { ...state, phase: 'guessing' },
        events: [
          {
            type: 'deal',
            actorId: playerId,
            message: {
              ar: `حانت لحظة الحقيقة! خمن الكلمة يا ${guesser.name}.`,
              en: `Time to guess, ${guesser.name}!`,
            },
          },
        ],
      };
    }

    case 'submit_guess': {
      if (state.phase !== 'guessing') {
        return { state, events: [], error: { ar: 'ليس وقت التخمين', en: 'Not in guessing phase' } };
      }
      if (playerId !== guesser.id) {
        return { state, events: [], error: { ar: 'المخمّن فقط يرسل التخمين', en: 'Only the guesser can submit a guess' } };
      }
      const guessText = action.text.trim();
      if (!guessText) {
        return { state, events: [], error: { ar: 'اكتب تخمينك أولاً', en: 'Enter your guess first' } };
      }
      const { secretWord, secretWordAlt } = getSecretWords(state);
      const correct = isGuessCorrect(guessText, secretWord, state.rules.language === 'mixed' ? secretWordAlt : undefined);
      return finalizeRoundOutcome(state, correct ? 'correct' : 'wrong', guessText);
    }

    case 'mark_verbal_result': {
      if (state.phase !== 'guessing') {
        return { state, events: [], error: { ar: 'ليس وقت التخمين', en: 'Not in guessing phase' } };
      }
      if (state.controlMode === 'host' && playerId !== state.hostId) {
        return { state, events: [], error: { ar: 'فقط المضيف يقيّم الإجابة في هذه الغرفة', en: 'Only the host can judge the answer' } };
      }
      if (state.rules.guessMode !== 'verbal' && playerId === guesser.id && action.outcome !== 'skipped') {
        return { state, events: [], error: { ar: 'التقييم اليدوي في وضع التخمين الشفهي فقط', en: 'Manual marking is for verbal mode' } };
      }
      return finalizeRoundOutcome(state, action.outcome);
    }

    case 'skip_round': {
      if (state.phase === 'round_result') {
        return { state, events: [], error: { ar: 'الجولة انتهت بالفعل', en: 'Round already ended' } };
      }
      if (state.controlMode === 'host' && playerId !== state.hostId) {
        return { state, events: [], error: { ar: 'فقط المضيف يقدر يتخطى الجولة', en: 'Only the host can skip the round' } };
      }
      return finalizeRoundOutcome(state, 'skipped');
    }

    case 'next_round': {
      if (state.phase !== 'round_result') {
        return { state, events: [], error: { ar: 'الجولة الحالية لم تنتهِ بعد', en: 'Current round is not finished' } };
      }
      if (state.controlMode === 'host' && playerId !== state.hostId) {
        return { state, events: [], error: { ar: 'فقط المضيف يبدأ الجولة التالية', en: 'Only the host can start the next round' } };
      }
      if (state.cardsRemaining <= 0) {
        return { state: { ...state, phase: 'finished' }, events: [] };
      }
      const nextSeat = (state.guesserSeatIndex + 1) % state.players.length;
      const nextState = startRound(state, state.roundNumber + 1, nextSeat);
      const nextGuesser = nextState.players[nextSeat];
      return {
        state: nextState,
        events: [
          {
            type: 'deal',
            message: {
              ar: `بدأت الجولة ${nextState.roundNumber} — المخمّن: ${nextGuesser?.name ?? ''}`,
              en: `Round ${nextState.roundNumber} started — Guesser: ${nextGuesser?.name ?? ''}`,
            },
          },
        ],
      };
    }

    default:
      return { state, events: [] };
  }
}

export function sanitizeTalmeehState(state: TalmeehState, viewerPlayerId: string | null): SanitizedTalmeehState {
  const guesser = state.players[state.guesserSeatIndex];
  const guesserId = guesser?.id ?? '';
  const viewerIsGuesser = viewerPlayerId === guesserId;
  const showSecretToViewer = !viewerIsGuesser || state.phase === 'round_result' || state.phase === 'finished';

  const cardWords =
    showSecretToViewer && state.currentCard
      ? getActiveCardWords(state.currentCard, state.currentCardLang)
      : null;

  const { secretWord } = getSecretWords(state);

  const submittedClueCounts: Record<string, number> = {};
  for (const clue of state.clues) {
    submittedClueCounts[clue.playerId] = (submittedClueCounts[clue.playerId] ?? 0) + 1;
  }

  const sanitizedClues: SanitizedTalmeehClue[] = state.clues.map((clue) => {
    const isOwnClue = clue.playerId === viewerPlayerId;
    let visible = false;

    if (state.phase === 'round_result' || state.phase === 'finished') {
      visible = true;
    } else if (state.phase === 'review_clues') {
      visible = !viewerIsGuesser;
    } else if (state.phase === 'guessing') {
      visible = !viewerIsGuesser || !clue.isCancelled;
    } else if (state.phase === 'writing_clues') {
      visible = isOwnClue;
    }

    return {
      id: clue.id,
      playerId: clue.playerId,
      slotIndex: clue.slotIndex,
      text: visible ? clue.text : '•••',
      revealed: visible,
      autoCancelled: clue.autoCancelled,
      cancelReason: visible ? clue.cancelReason : undefined,
      isCancelled: clue.isCancelled,
    };
  });

  return {
    phase: state.phase,
    modeId: state.modeId,
    rules: state.rules,
    controlMode: state.controlMode ?? 'host',
    hostId: state.hostId ?? '',
    players: state.players,
    roundNumber: state.roundNumber,
    totalRoundsTarget: state.totalRoundsTarget,
    cardsRemaining: state.cardsRemaining,
    score: state.score,
    guesserSeatIndex: state.guesserSeatIndex,
    guesserId,
    viewerIsGuesser,
    currentCardLang: state.currentCardLang,
    currentCardCategory: state.currentCard?.category ?? null,
    cardWords,
    chosenNumber: state.chosenNumber,
    secretWord: showSecretToViewer && state.chosenNumber ? secretWord : null,
    clues: sanitizedClues,
    submittedClueCounts,
    requiredCluesPerHelper: getRequiredCluesPerHelper(state),
    lastGuessText: state.lastGuessText,
    lastOutcome: state.lastOutcome,
    history: state.history,
  };
}

export function resolveTalmeehTimeout(state: TalmeehState): { state: TalmeehState; events: GameEngineEvent[] } {
  if (state.phase === 'picking_number') {
    const randomNum = ((state.seed + state.roundNumber * 17) % 5) + 1;
    return applyTalmeehAction(state, state.players[state.guesserSeatIndex]?.id ?? '', {
      type: 'pick_number',
      number: randomNum,
    });
  }
  if (state.phase === 'writing_clues') {
    if (state.clues.length === 0) {
      return finalizeRoundOutcome(state, 'skipped');
    }
    const { secretWord, secretWordAlt } = getSecretWords(state);
    const evaluated = evaluateClues(state.clues, secretWord, secretWordAlt, state.rules);
    return {
      state: {
        ...state,
        clues: evaluated,
        phase: state.rules.helperManualReview ? 'review_clues' : 'guessing',
      },
      events: [
        {
          type: 'exchange',
          message: {
            ar: 'انتهى وقت التلميحات! جاري الانتقال للتصفية.',
            en: 'Clue timer ended! Moving to filtering.',
          },
        },
      ],
    };
  }
  if (state.phase === 'guessing') {
    return finalizeRoundOutcome(state, 'skipped');
  }
  return { state, events: [] };
}

export function getTalmeehMatchSummary(state: TalmeehState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;
  // Cooperative game: all players win together if score >= 50% of target rounds
  const ratio = state.totalRoundsTarget > 0 ? state.score / state.totalRoundsTarget : 0;
  return {
    winnerPlayerIds: ratio >= 0.5 ? state.players.map((p) => p.id) : [],
    winnerTeamIndex: null,
    playerKills: {},
    playerBurns: {},
  };
}

export function getCooperativeRating(score: number, totalRounds: number): {
  title: { ar: string; en: string };
  description: { ar: string; en: string };
  badge: string;
} {
  const ratio = totalRounds > 0 ? score / totalRounds : 0;
  if (ratio >= 0.95) {
    return {
      badge: '🏆',
      title: { ar: 'أساطير التلميح!', en: 'Telepathic Legends!' },
      description: {
        ar: 'تناغم خارق! قراءة أفكار شبه كاملة.',
        en: 'Pure telepathy! Nearly flawless teamwork.',
      },
    };
  }
  if (ratio >= 0.75) {
    return {
      badge: '🌟',
      title: { ar: 'فريق عبقري', en: 'Brilliant Squad' },
      description: {
        ar: 'أداء ممتاز وتفاهم رائع بين المساعدين والمخمّن.',
        en: 'Outstanding synergy between helpers and guessers!',
      },
    };
  }
  if (ratio >= 0.55) {
    return {
      badge: '👏',
      title: { ar: 'نتيجة طيبة', en: 'Solid Teamwork' },
      description: {
        ar: 'جلسة جميلة! بعض التلميحات المتشابهة أربكتكم قليلاً.',
        en: 'Good session! A few cancelled clues kept things spicy.',
      },
    };
  }
  return {
    badge: '🎲',
    title: { ar: 'تحتاجون جولة ثانية', en: 'Warm-Up Round' },
    description: {
      ar: 'كانت التلميحات متقاربة أو غامضة — جرّبوا جولة جديدة!',
      en: 'Clues collided a bit — ready for a rematch!',
    },
  };
}
