import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import type {
  NumberBoardCell,
  NumberRaceAction,
  NumberRacePlayer,
  NumberRaceRules,
  NumberRaceState,
} from './types.js';

export const NUMBER_RACE_GRID_COLS = 10;
export const NUMBER_RACE_GRID_ROWS = 6;
export const NUMBER_RACE_TOTAL_CELLS = NUMBER_RACE_GRID_COLS * NUMBER_RACE_GRID_ROWS; // 60
export const NUMBER_RACE_COUNTDOWN_MS = 3000;
export const NUMBER_RACE_FREEZE_MS = 800;

export const NUMBER_RACE_INK_COLORS = ['#c93b3b', '#2563eb']; // Red ink, Blue ink

export const NUMBER_RACE_MODES: GameModeOption[] = [
  {
    id: '1v1',
    label: { ar: '1 ضد 1', en: '1 vs 1' },
    description: {
      ar: 'مواجهة سرعة وتركيز ثنائية — أونلاين أو على نفس الشاشة',
      en: '2-player speed & focus duel — online or split-screen',
    },
    playerCount: 2,
    teamCount: 2,
    seatTeams: [0, 1],
  },
];

export function getDefaultNumberRaceRules(): NumberRaceRules {
  return {
    maxNumberPreset: '25',
    customMaxNumber: 25,
    reshuffleEachTurn: false,
    rotateNumbers: true,
    wrongTapFreeze: true,
  };
}

export function normalizeNumberRaceRules(raw: Record<string, unknown>): NumberRaceRules {
  const defaults = getDefaultNumberRaceRules();
  const presetRaw = raw.maxNumberPreset;
  const maxNumberPreset =
    presetRaw === '25' || presetRaw === '50' || presetRaw === '100' || presetRaw === 'custom'
      ? presetRaw
      : defaults.maxNumberPreset;

  const customRaw = Number(raw.customMaxNumber);
  const customMaxNumber = Number.isFinite(customRaw)
    ? Math.max(10, Math.min(150, Math.round(customRaw)))
    : defaults.customMaxNumber;

  return {
    maxNumberPreset,
    customMaxNumber,
    reshuffleEachTurn:
      typeof raw.reshuffleEachTurn === 'boolean' ? raw.reshuffleEachTurn : defaults.reshuffleEachTurn,
    rotateNumbers:
      typeof raw.rotateNumbers === 'boolean' ? raw.rotateNumbers : defaults.rotateNumbers,
    wrongTapFreeze:
      typeof raw.wrongTapFreeze === 'boolean' ? raw.wrongTapFreeze : defaults.wrongTapFreeze,
  };
}

export function resolveMaxNumber(rules: NumberRaceRules): number {
  switch (rules.maxNumberPreset) {
    case '25':
      return 25;
    case '50':
      return 50;
    case '100':
      return 100;
    case 'custom':
      return Math.max(10, Math.min(150, Math.round(rules.customMaxNumber)));
  }
}

function createRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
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

const ROTATION_ANGLES = [0, 0, 90, 180, 270] as const;

export function buildNumberBoard(
  maxNumber: number,
  rotateNumbers: boolean,
  seed: number
): NumberBoardCell[] {
  const rng = createRng(seed);
  const values = Array.from({ length: maxNumber }, (_, idx) => idx + 1);
  const shuffled = shuffleWithRng(values, rng);
  return shuffled.map((value) => ({
    value,
    rotation: rotateNumbers
      ? ROTATION_ANGLES[Math.floor(rng() * ROTATION_ANGLES.length)]
      : 0,
  }));
}

export function createNumberRaceInitialState(params: {
  modeId: string;
  rules: NumberRaceRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
  seed?: number;
}): NumberRaceState {
  const rules = normalizeNumberRaceRules(params.rules as unknown as Record<string, unknown>);
  const seed = params.seed ?? Math.floor(Math.random() * 1_000_000_000);
  const rng = createRng(seed);
  const maxNumber = resolveMaxNumber(rules);
  const numberBoard = buildNumberBoard(maxNumber, rules.rotateNumbers, seed + 17);

  // Randomly determine who starts searching vs filling X's
  const startingSeeker = rng() < 0.5 ? 0 : 1;
  const startingFiller = 1 - startingSeeker;

  const sortedPlayers = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex).slice(0, 2);
  const players: NumberRacePlayer[] = sortedPlayers.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    color: NUMBER_RACE_INK_COLORS[idx % NUMBER_RACE_INK_COLORS.length],
    seatIndex: idx,
    teamIndex: p.teamIndex ?? idx,
    xCount: 0,
    numbersFound: 0,
    wrongTaps: 0,
    frozenUntil: 0,
  }));

  return {
    gameId: 'number-race',
    modeId: params.modeId || '1v1',
    rules,
    phase: 'picking',
    maxNumber,
    numberBoard,
    crossedNumbers: {},
    seekerSeat: startingSeeker,
    fillerSeat: startingFiller,
    currentTarget: null,
    raceStartsAt: null,
    turnNumber: 1,
    lastSwap: null,
    players,
    winnerSeats: [],
    winnerTeamIndex: null,
    seed,
  };
}

function rebuildForFreshMatch(
  state: NumberRaceState,
  nextRules: NumberRaceRules,
  seed: number
): NumberRaceState {
  const rng = createRng(seed);
  const maxNumber = resolveMaxNumber(nextRules);
  const numberBoard = buildNumberBoard(maxNumber, nextRules.rotateNumbers, seed + 17);
  const startingSeeker = rng() < 0.5 ? 0 : 1;
  const startingFiller = 1 - startingSeeker;

  return {
    ...state,
    rules: nextRules,
    phase: 'picking',
    maxNumber,
    numberBoard,
    crossedNumbers: {},
    seekerSeat: startingSeeker,
    fillerSeat: startingFiller,
    currentTarget: null,
    raceStartsAt: null,
    turnNumber: 1,
    lastSwap: null,
    players: state.players.map((p) => ({
      ...p,
      xCount: 0,
      numbersFound: 0,
      wrongTaps: 0,
      frozenUntil: 0,
    })),
    winnerSeats: [],
    winnerTeamIndex: null,
    seed,
  };
}

export function applyNumberRaceAction(
  state: NumberRaceState,
  playerId: string,
  action: NumberRaceAction
): {
  state: NumberRaceState;
  events: GameEngineEvent[];
  error?: { ar: string; en: string };
} {
  const events: GameEngineEvent[] = [];

  if (action.type === 'new_match') {
    const seed = action.seed ?? state.seed + 997;
    return {
      state: rebuildForFreshMatch(state, state.rules, seed),
      events: [
        {
          type: 'deal',
          message: { ar: 'بدأت مباراة جديدة!', en: 'New match started!' },
        },
      ],
    };
  }

  if (action.type === 'update_settings') {
    const merged = normalizeNumberRaceRules({
      ...state.rules,
      ...action.rules,
    } as unknown as Record<string, unknown>);
    const seed = action.seed ?? state.seed + 503;
    return {
      state: rebuildForFreshMatch(state, merged, seed),
      events: [
        {
          type: 'deal',
          message: { ar: 'تم تحديث الإعدادات وبدء جولة جديدة', en: 'Settings updated — fresh match started' },
        },
      ],
    };
  }

  if (action.type === 'toggle_pause') {
    if (state.phase === 'finished') return { state, events };
    if (state.phase === 'paused') {
      const resumedPhase = state.currentTarget === null ? 'picking' : 'racing';
      return {
        state: { ...state, phase: resumedPhase, raceStartsAt: null },
        events,
      };
    }
    return {
      state: { ...state, phase: 'paused' },
      events,
    };
  }

  if (state.phase === 'finished' || state.phase === 'paused') {
    return { state, events };
  }

  const effectivePlayerId =
    'playerId' in action && typeof action.playerId === 'string' ? action.playerId : playerId;
  const actor = state.players.find((p) => p.id === effectivePlayerId);
  if (!actor) {
    return {
      state,
      events,
      error: { ar: 'اللاعب غير موجود في المباراة', en: 'Player not found in match' },
    };
  }

  const now = 'now' in action && typeof action.now === 'number' ? action.now : Date.now();

  // Phase 1: Opponent (fillerSeat) picks the target number from the scattered board
  if (action.type === 'pick_target') {
    if (state.phase !== 'picking') {
      return {
        state,
        events,
        error: { ar: 'ليس وقت اختيار الرقم الآن', en: 'Not in number picking phase' },
      };
    }
    if (actor.seatIndex !== state.fillerSeat) {
      return {
        state,
        events,
        error: { ar: 'فقط اللاعب المنافس يختار الرقم المطلوب', en: 'Only the opponent picks the target number' },
      };
    }
    if (action.number < 1 || action.number > state.maxNumber) {
      return {
        state,
        events,
        error: { ar: 'الرقم خارج النطاق المحدد', en: 'Number out of range' },
      };
    }
    if (state.crossedNumbers[action.number] !== undefined) {
      return {
        state,
        events,
        error: { ar: 'هذا الرقم تم شطبه بالفعل، اختر رقماً آخر', en: 'This number is already crossed out' },
      };
    }

    return {
      state: {
        ...state,
        phase: 'countdown',
        currentTarget: action.number,
        raceStartsAt: now + NUMBER_RACE_COUNTDOWN_MS,
      },
      events: [
        {
          type: 'deal',
          actorId: actor.id,
          message: {
            ar: `تم اختيار الرقم ${action.number} — استعدوا!`,
            en: `Target ${action.number} chosen — get ready!`,
          },
        },
      ],
    };
  }

  // Transition countdown -> racing
  if (action.type === 'begin_race') {
    if (state.phase !== 'countdown') {
      return { state, events };
    }
    return {
      state: {
        ...state,
        phase: 'racing',
        raceStartsAt: null,
      },
      events,
    };
  }

  // Auto-promote countdown -> racing if countdown timestamp elapsed
  let workingState = state;
  if (workingState.phase === 'countdown') {
    if (workingState.raceStartsAt !== null && now >= workingState.raceStartsAt) {
      workingState = {
        ...workingState,
        phase: 'racing',
        raceStartsAt: null,
      };
    } else {
      return { state, events };
    }
  }

  if (workingState.phase !== 'racing') {
    return { state: workingState, events };
  }

  // Quick Swap / Yield turn
  if (action.type === 'yield_turn') {
    const nextSeeker = workingState.fillerSeat;
    const nextFiller = workingState.seekerSeat;
    return {
      state: {
        ...workingState,
        phase: 'picking',
        seekerSeat: nextSeeker,
        fillerSeat: nextFiller,
        currentTarget: null,
        raceStartsAt: null,
        turnNumber: workingState.turnNumber + 1,
        lastSwap: {
          foundBySeat: actor.seatIndex,
          number: workingState.currentTarget ?? 0,
          turnNumber: workingState.turnNumber,
          yielded: true,
        },
        players: workingState.players.map((p) => ({ ...p, frozenUntil: 0 })),
      },
      events: [
        {
          type: 'swap',
          actorId: actor.id,
          message: { ar: 'تم تبديل الأدوار!', en: 'Roles swapped!' },
        },
      ],
    };
  }

  // Seeker taps a number on the scattered board
  if (action.type === 'tap_number') {
    if (actor.seatIndex !== workingState.seekerSeat) {
      return { state: workingState, events };
    }
    if (actor.frozenUntil > now) {
      return { state: workingState, events };
    }
    if (workingState.crossedNumbers[action.number] !== undefined) {
      return { state: workingState, events };
    }

    if (action.number === workingState.currentTarget) {
      // Found the target number! Cross it out and swap roles immediately
      const nextCrossed: Record<number, number> = {
        ...workingState.crossedNumbers,
        [action.number]: actor.seatIndex,
      };
      const allCrossed = Object.keys(nextCrossed).length >= workingState.maxNumber;
      const finalCrossed = allCrossed ? {} : nextCrossed;

      const shouldReshuffle = workingState.rules.reshuffleEachTurn || allCrossed;
      const nextBoard = shouldReshuffle
        ? buildNumberBoard(
            workingState.maxNumber,
            workingState.rules.rotateNumbers,
            workingState.seed + workingState.turnNumber * 131
          )
        : workingState.numberBoard;

      const nextSeeker = workingState.fillerSeat;
      const nextFiller = workingState.seekerSeat;

      return {
        state: {
          ...workingState,
          phase: 'picking',
          numberBoard: nextBoard,
          crossedNumbers: finalCrossed,
          seekerSeat: nextSeeker,
          fillerSeat: nextFiller,
          currentTarget: null,
          raceStartsAt: null,
          turnNumber: workingState.turnNumber + 1,
          lastSwap: {
            foundBySeat: actor.seatIndex,
            number: action.number,
            turnNumber: workingState.turnNumber,
          },
          players: workingState.players.map((p) =>
            p.seatIndex === actor.seatIndex
              ? { ...p, numbersFound: p.numbersFound + 1, frozenUntil: 0 }
              : { ...p, frozenUntil: 0 }
          ),
        },
        events: [
          {
            type: 'swap',
            actorId: actor.id,
            message: {
              ar: `تم العثور على ${action.number}! تبديل الدور!`,
              en: `Found ${action.number}! Switch roles!`,
            },
          },
        ],
      };
    }

    // Wrong number tapped
    const nextFrozenUntil = workingState.rules.wrongTapFreeze
      ? now + NUMBER_RACE_FREEZE_MS
      : 0;

    return {
      state: {
        ...workingState,
        players: workingState.players.map((p) =>
          p.seatIndex === actor.seatIndex
            ? { ...p, wrongTaps: p.wrongTaps + 1, frozenUntil: nextFrozenUntil }
            : p
        ),
      },
      events: [
        {
          type: 'burn',
          actorId: actor.id,
          message: { ar: 'رقم خاطئ!', en: 'Wrong number!' },
        },
      ],
    };
  }

  // Filler taps the next sequential cell (row by row) on their 10x6 X-grid
  if (action.type === 'mark_x') {
    if (actor.seatIndex !== workingState.fillerSeat) {
      return { state: workingState, events };
    }
    // Must tap the next cell in sequential order (0, 1, 2, ..., 59)
    if (action.cellIndex !== actor.xCount) {
      return { state: workingState, events };
    }

    const nextXCount = actor.xCount + 1;
    const won = nextXCount >= NUMBER_RACE_TOTAL_CELLS;
    const rowCompleted = nextXCount % NUMBER_RACE_GRID_COLS === 0;

    const updatedPlayers = workingState.players.map((p) =>
      p.seatIndex === actor.seatIndex ? { ...p, xCount: nextXCount } : p
    );

    if (won) {
      return {
        state: {
          ...workingState,
          phase: 'finished',
          players: updatedPlayers,
          winnerSeats: [actor.seatIndex],
          winnerTeamIndex: actor.teamIndex,
        },
        events: [
          {
            type: 'win',
            actorId: actor.id,
            message: {
              ar: `أكمل ${actor.name} شبكة الـ X وفاز بالسباق!`,
              en: `${actor.name} completed the X-grid and won!`,
            },
          },
        ],
      };
    }

    return {
      state: {
        ...workingState,
        players: updatedPlayers,
      },
      events: rowCompleted
        ? [
            {
              type: 'safe',
              actorId: actor.id,
              message: {
                ar: `اكتمل الصف ${nextXCount / NUMBER_RACE_GRID_COLS}!`,
                en: `Row ${nextXCount / NUMBER_RACE_GRID_COLS} completed!`,
              },
            },
          ]
        : [
            {
              type: 'move',
              actorId: actor.id,
              message: { ar: 'علامة X', en: 'X marked' },
            },
          ],
    };
  }

  return { state: workingState, events };
}
