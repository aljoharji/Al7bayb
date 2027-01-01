import type {
  GameEngineEvent,
  GameMatchSummary,
  GameModeOption,
} from '../../types/game-plugin.js';
import { THREE_IN_FIVE_CATEGORIES, THREE_IN_FIVE_QUESTIONS } from './questions.js';
import type {
  ThreeInFiveAction,
  ThreeInFiveCategory,
  ThreeInFivePlayer,
  ThreeInFiveQuestion,
  ThreeInFiveRules,
  ThreeInFiveState,
  ThreeInFiveTurnRecord,
} from './types.js';

export const THREE_IN_FIVE_MODES: GameModeOption[] = [
  {
    id: '2p_ffa',
    label: { ar: 'لاعبان', en: '2 Players' },
    description: { ar: 'تحدي إقصاء سريع بين لاعبين', en: 'Fast 2-player elimination duel' },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين', en: '3 Players' },
    description: { ar: 'تحدي إقصاء لـ 3 لاعبين حتى آخر ناجٍ', en: '3-player last-survivor elimination' },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين', en: '4 Players' },
    description: { ar: 'تحدي إقصاء لـ 4 لاعبين حتى آخر ناجٍ', en: '4-player last-survivor elimination' },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '5p_ffa',
    label: { ar: '5 لاعبين', en: '5 Players' },
    description: { ar: 'تحدي إقصاء لـ 5 لاعبين حتى آخر ناجٍ', en: '5-player last-survivor elimination' },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_ffa',
    label: { ar: '6 لاعبين', en: '6 Players' },
    description: { ar: 'تحدي إقصاء لـ 6 لاعبين حتى آخر ناجٍ', en: '6-player last-survivor elimination' },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
  {
    id: '7p_ffa',
    label: { ar: '7 لاعبين', en: '7 Players' },
    description: { ar: 'تحدي إقصاء لـ 7 لاعبين حتى آخر ناجٍ', en: '7-player last-survivor elimination' },
    playerCount: 7,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    id: '8p_ffa',
    label: { ar: '8 لاعبين', en: '8 Players' },
    description: { ar: 'تحدي إقصاء لـ 8 لاعبين حتى آخر ناجٍ', en: '8-player last-survivor elimination' },
    playerCount: 8,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6, 7],
  },
];

export const DEFAULT_THREE_IN_FIVE_RULES: ThreeInFiveRules = {
  cat_animals: true,
  cat_food: true,
  cat_places: true,
  cat_sports: true,
  cat_tech: true,
  cat_jobs: true,
  cat_colors: true,
  cat_entertainment: true,
  cat_daily: true,
  customOnly: false,
  customPrompts: [],
  allowUndo: true,
};

function sanitizeCustomPrompts(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

export function normalizeThreeInFiveRules(raw: Record<string, unknown>): ThreeInFiveRules {
  return {
    cat_animals: raw.cat_animals !== false,
    cat_food: raw.cat_food !== false,
    cat_places: raw.cat_places !== false,
    cat_sports: raw.cat_sports !== false,
    cat_tech: raw.cat_tech !== false,
    cat_jobs: raw.cat_jobs !== false,
    cat_colors: raw.cat_colors !== false,
    cat_entertainment: raw.cat_entertainment !== false,
    cat_daily: raw.cat_daily !== false,
    customOnly: raw.customOnly === true,
    customPrompts: sanitizeCustomPrompts(raw.customPrompts),
    allowUndo: raw.allowUndo !== false,
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildCustomQuestions(prompts: string[]): ThreeInFiveQuestion[] {
  return prompts.map((text, idx) => ({
    id: `custom_${idx + 1}`,
    category: 'custom',
    text,
    isCustom: true,
  }));
}

function buildFilteredDeck(rules: ThreeInFiveRules, seed: number): ThreeInFiveQuestion[] {
  const customQuestions = buildCustomQuestions(rules.customPrompts);
  if (rules.customOnly && customQuestions.length > 0) {
    return shuffleWithSeed(customQuestions, seed);
  }

  const enabledCats = new Set<ThreeInFiveCategory>();
  for (const cat of THREE_IN_FIVE_CATEGORIES) {
    if (rules[cat.ruleKey]) {
      enabledCats.add(cat.id);
    }
  }

  const builtinPool =
    enabledCats.size > 0
      ? THREE_IN_FIVE_QUESTIONS.filter((q) => enabledCats.has(q.category))
      : customQuestions.length > 0
        ? []
        : THREE_IN_FIVE_QUESTIONS;

  const combined = [...builtinPool, ...customQuestions];
  const finalPool = combined.length > 0 ? combined : THREE_IN_FIVE_QUESTIONS;
  return shuffleWithSeed(finalPool, seed);
}

function drawNextQuestion(
  deck: ThreeInFiveQuestion[],
  usedIds: string[],
  rules: ThreeInFiveRules,
  seed: number,
): { question: ThreeInFiveQuestion; deck: ThreeInFiveQuestion[]; usedIds: string[] } {
  const usedSet = new Set(usedIds);
  const available = deck.filter((q) => !usedSet.has(q.id));
  if (available.length > 0) {
    const [first, ...rest] = available;
    return {
      question: first,
      deck: rest,
      usedIds: [...usedIds, first.id],
    };
  }

  const rebuilt = buildFilteredDeck(rules, seed + usedIds.length + 1);
  const [first, ...rest] = rebuilt;
  return {
    question: first,
    deck: rest,
    usedIds: [first.id],
  };
}

function getNextAlivePlayerId(players: ThreeInFivePlayer[], currentPlayerId: string): string {
  const sorted = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  const currentIdx = sorted.findIndex((p) => p.id === currentPlayerId);
  if (currentIdx === -1) {
    return sorted.find((p) => p.status === 'alive')?.id ?? sorted[0]?.id ?? '';
  }
  for (let offset = 1; offset <= sorted.length; offset++) {
    const candidate = sorted[(currentIdx + offset) % sorted.length];
    if (candidate && candidate.status === 'alive') {
      return candidate.id;
    }
  }
  return currentPlayerId;
}

export function createInitialThreeInFiveState(params: {
  modeId: string;
  rules: ThreeInFiveRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
  seed?: number;
}): ThreeInFiveState {
  const seed = params.seed ?? Math.floor(Math.random() * 1_000_000);
  const rules = normalizeThreeInFiveRules(params.rules as unknown as Record<string, unknown>);
  const players: ThreeInFivePlayer[] = [...params.players]
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      color: p.color ?? '#C89B54',
      status: 'alive',
      survivedCount: 0,
      eliminatedAtTurn: null,
    }));

  const initialDeck = buildFilteredDeck(rules, seed);
  const drawn = drawNextQuestion(initialDeck, [], rules, seed);
  const firstPlayer = players[0];

  return {
    phase: 'ready',
    modeId: params.modeId,
    rules,
    players,
    activePlayerId: firstPlayer?.id ?? '',
    turnNumber: 1,
    currentQuestion: drawn.question,
    usedQuestionIds: drawn.usedIds,
    questionDeck: drawn.deck,
    countingEndsAt: 0,
    timerStoppedAt: 0,
    history: [],
    winnerPlayerIds: [],
    statusMessage: {
      ar: `دور ${firstPlayer?.name ?? ''} — اضغط ابدأ لتشغيل مؤقت الـ 5 ثوانٍ!`,
      en: `${firstPlayer?.name ?? ''}'s turn — press Start for the 5-second timer!`,
    },
    seed,
  };
}

export function applyThreeInFiveAction(
  state: ThreeInFiveState,
  _playerId: string,
  action: ThreeInFiveAction,
): { state: ThreeInFiveState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  if (state.phase === 'finished') {
    return {
      state,
      events: [],
      error: { ar: 'المباراة انتهت بالفعل', en: 'The match has already finished' },
    };
  }

  const activePlayer = state.players.find((p) => p.id === state.activePlayerId) ?? state.players[0];

  if (action.type === 'start_timer') {
    if (state.phase !== 'ready') {
      return {
        state,
        events: [],
        error: { ar: 'المؤقت يعمل بالفعل أو في مرحلة التحكيم', en: 'Timer is already running or judging' },
      };
    }
    const now = Date.now();
    return {
      state: {
        ...state,
        phase: 'counting',
        countingEndsAt: now + 5000,
        timerStoppedAt: 0,
        statusMessage: {
          ar: `انطلق! سمّ 3 أشياء خلال 5 ثوانٍ يا ${activePlayer?.name ?? ''}!`,
          en: `Go! Name 3 things in 5 seconds, ${activePlayer?.name ?? ''}!`,
        },
      },
      events: [
        {
          type: 'move',
          actorId: activePlayer?.id,
          message: {
            ar: `بدأ مؤقت الـ 5 ثوانٍ للاعب ${activePlayer?.name ?? ''}`,
            en: `5-second timer started for ${activePlayer?.name ?? ''}`,
          },
        },
      ],
    };
  }

  if (action.type === 'stop_timer') {
    if (state.phase !== 'counting') {
      return {
        state,
        events: [],
        error: { ar: 'المؤقت لا يعمل حالياً', en: 'Timer is not currently running' },
      };
    }
    return {
      state: {
        ...state,
        countingEndsAt: 0,
        timerStoppedAt: Date.now(),
        statusMessage: {
          ar: 'توقف المؤقت! انتقل للتحكيم لحسم النتيجة.',
          en: 'Timer stopped! Proceed to judging.',
        },
      },
      events: [],
    };
  }

  if (action.type === 'go_to_judging') {
    if (state.phase !== 'counting') {
      return {
        state,
        events: [],
        error: { ar: 'لا يمكن الانتقال للتحكيم في هذه المرحلة', en: 'Cannot move to judging in this phase' },
      };
    }
    return {
      state: {
        ...state,
        phase: 'judging',
        countingEndsAt: 0,
        timerStoppedAt: 0,
        statusMessage: {
          ar: `هل أجاب ${activePlayer?.name ?? ''} بشكل صحيح؟`,
          en: `Did ${activePlayer?.name ?? ''} answer correctly?`,
        },
      },
      events: [],
    };
  }

  if (action.type === 'skip_question') {
    if (state.phase !== 'ready') {
      return {
        state,
        events: [],
        error: { ar: 'يمكن تغيير التحدي فقط قبل بدء المؤقت', en: 'Can only skip challenge before timer starts' },
      };
    }
    const drawn = drawNextQuestion(state.questionDeck, state.usedQuestionIds, state.rules, state.seed);
    return {
      state: {
        ...state,
        currentQuestion: drawn.question,
        questionDeck: drawn.deck,
        usedQuestionIds: drawn.usedIds,
      },
      events: [
        {
          type: 'deal',
          message: { ar: 'تم تبديل التحدي بتحدٍ جديد', en: 'Swapped to a new challenge' },
        },
      ],
    };
  }

  if (action.type === 'add_custom_prompts') {
    const incoming = sanitizeCustomPrompts(action.prompts);
    if (incoming.length === 0) {
      return { state, events: [] };
    }
    const existingSet = new Set(state.rules.customPrompts);
    const newlyAdded = incoming.filter((p) => !existingSet.has(p));
    if (newlyAdded.length === 0) {
      return { state, events: [] };
    }

    const updatedCustomPrompts = [...state.rules.customPrompts, ...newlyAdded];
    const startIdx = state.rules.customPrompts.length;
    const newQuestions: ThreeInFiveQuestion[] = newlyAdded.map((text, idx) => ({
      id: `custom_${startIdx + idx + 1}`,
      category: 'custom',
      text,
      isCustom: true,
    }));

    const nextRules: ThreeInFiveRules = {
      ...state.rules,
      customPrompts: updatedCustomPrompts,
    };

    const nextDeck = shuffleWithSeed([...state.questionDeck, ...newQuestions], state.seed + state.turnNumber + updatedCustomPrompts.length);

    return {
      state: {
        ...state,
        rules: nextRules,
        questionDeck: nextDeck,
      },
      events: [
        {
          type: 'deal',
          message: {
            ar: `تمت إضافة ${newlyAdded.length} تحدٍ مخصص للجلسة`,
            en: `Added ${newlyAdded.length} custom challenge(s) to the session`,
          },
        },
      ],
    };
  }

  if (action.type === 'judge_turn') {
    if (state.phase !== 'judging') {
      return {
        state,
        events: [],
        error: { ar: 'التحكيم متاح فقط بعد انتهاء التحدي', en: 'Judging is only available after the challenge' },
      };
    }

    const nextPlayers = state.players.map((p) => ({ ...p }));
    const target = nextPlayers.find((p) => p.id === state.activePlayerId);
    if (!target) {
      return { state, events: [] };
    }

    const record: ThreeInFiveTurnRecord = {
      turnNumber: state.turnNumber,
      playerId: target.id,
      playerName: target.name,
      question: state.currentQuestion,
      survived: action.survived,
    };

    const events: GameEngineEvent[] = [];

    if (action.survived) {
      target.survivedCount += 1;
      events.push({
        type: 'safe',
        actorId: target.id,
        message: {
          ar: `نجا ${target.name} واستمر في التحدي!`,
          en: `${target.name} survived and stays in!`,
        },
      });
    } else {
      target.status = 'eliminated';
      target.eliminatedAtTurn = state.turnNumber;
      events.push({
        type: 'burn',
        actorId: target.id,
        message: {
          ar: `خرج ${target.name} من التحدي!`,
          en: `${target.name} is eliminated!`,
        },
      });
    }

    const alivePlayers = nextPlayers.filter((p) => p.status === 'alive');
    if (alivePlayers.length <= 1) {
      const winner = alivePlayers[0] ?? target;
      events.push({
        type: 'win',
        actorId: winner.id,
        message: {
          ar: `فاز ${winner.name} بلعبة 3 في 5!`,
          en: `${winner.name} wins 3 in 5!`,
        },
      });
      return {
        state: {
          ...state,
          phase: 'finished',
          players: nextPlayers,
          history: [...state.history, record],
          winnerPlayerIds: [winner.id],
          countingEndsAt: 0,
          timerStoppedAt: 0,
          statusMessage: {
            ar: `انتهت اللعبة! الفائز الأخير هو ${winner.name} 🏆`,
            en: `Game over! Last survivor is ${winner.name} 🏆`,
          },
        },
        events,
      };
    }

    const nextActiveId = getNextAlivePlayerId(nextPlayers, target.id);
    const nextActive = nextPlayers.find((p) => p.id === nextActiveId);
    const drawn = drawNextQuestion(state.questionDeck, state.usedQuestionIds, state.rules, state.seed);

    return {
      state: {
        ...state,
        phase: 'ready',
        players: nextPlayers,
        activePlayerId: nextActiveId,
        turnNumber: state.turnNumber + 1,
        currentQuestion: drawn.question,
        questionDeck: drawn.deck,
        usedQuestionIds: drawn.usedIds,
        countingEndsAt: 0,
        timerStoppedAt: 0,
        history: [...state.history, record],
        statusMessage: {
          ar: `دور ${nextActive?.name ?? ''} — استعد لتحدي الـ 5 ثوانٍ!`,
          en: `${nextActive?.name ?? ''}'s turn — get ready!`,
        },
      },
      events,
    };
  }

  return { state, events: [] };
}

export function sanitizeThreeInFiveState(state: ThreeInFiveState, _viewerPlayerId: string | null): ThreeInFiveState {
  return state;
}

export function getThreeInFiveTurnTimerSeconds(_rules: ThreeInFiveRules, _state?: ThreeInFiveState): number {
  return 0;
}

export function getThreeInFiveMatchSummary(state: ThreeInFiveState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;
  return {
    winnerPlayerIds: state.winnerPlayerIds,
    winnerTeamIndex: null,
    playerKills: {},
    playerBurns: {},
  };
}
