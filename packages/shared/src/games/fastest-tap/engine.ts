import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import { getPlayerColorHex } from '../../types/platform.js';
import type {
  FastestTapAction,
  FastestTapGridSize,
  FastestTapNumberPool,
  FastestTapPenalty,
  FastestTapPlayer,
  FastestTapRules,
  FastestTapState,
  FastestTapWinCondition,
} from './types.js';

export const FASTEST_TAP_MODES: GameModeOption[] = [
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (كل واحد لحاله)', en: '4 Players (FFA)' },
    description: {
      ar: '4 لاعبين في 4 زوايا/أرباع متنافسين على نفس الرقم في المنتصف',
      en: '4 players in 4 corners racing to tap the center number first',
    },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '2p_1v1',
    label: { ar: 'لاعبين (1 ضد 1)', en: '2 Players (1v1)' },
    description: {
      ar: 'تحدي سرعة وجهاً لوجه بين لاعبين (أعلى وأسفل الشاشة)',
      en: 'Head-to-head speed duel between 2 players (top vs bottom)',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
];

// Default colors requested: Red, Blue, Green, Yellow/Amber
const DEFAULT_SEAT_COLORS = ['#E11D48', '#2563EB', '#059669', '#D97706'];

export function getDefaultFastestTapRules(): FastestTapRules {
  return {
    gridSize: '4x4',
    numberPool: 'wide_random',
    winCondition: 'all_numbers',
    targetScore: 10,
    wrongTapPenalty: 'freeze',
  };
}

export function normalizeFastestTapRules(raw: Record<string, unknown>): FastestTapRules {
  const defaults = getDefaultFastestTapRules();
  const gridSize: FastestTapGridSize = raw.gridSize === '5x5' ? '5x5' : '4x4';
  const numberPool: FastestTapNumberPool =
    raw.numberPool === 'sequential' ? 'sequential' : 'wide_random';
  const winCondition: FastestTapWinCondition =
    raw.winCondition === 'target_score' ? 'target_score' : 'all_numbers';
  const validTargets = [5, 8, 10, 12, 15, 20];
  const rawTarget = Number(raw.targetScore);
  const targetScore = validTargets.includes(rawTarget) ? rawTarget : defaults.targetScore;
  const wrongTapPenalty: FastestTapPenalty =
    raw.wrongTapPenalty === 'deduct' || raw.wrongTapPenalty === 'none'
      ? raw.wrongTapPenalty
      : 'freeze';

  return {
    gridSize,
    numberPool,
    winCondition,
    targetScore,
    wrongTapPenalty,
  };
}

/** Simple deterministic Mulberry32 PRNG */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateNumberPool(rules: FastestTapRules, rng: () => number): number[] {
  const count = rules.gridSize === '5x5' ? 25 : 16;
  if (rules.numberPool === 'sequential') {
    return Array.from({ length: count }, (_, i) => i + 1);
  }
  // Wide random range: 1..25 for 4x4, 1..40 for 5x5
  const maxNum = rules.gridSize === '5x5' ? 40 : 25;
  const all = Array.from({ length: maxNum }, (_, i) => i + 1);
  return shuffleWithRng(all, rng).slice(0, count);
}

function buildRoundBoards(
  rules: FastestTapRules,
  players: Array<{
    id: string;
    name: string;
    avatar: string;
    seatIndex: number;
    teamIndex: number;
    color?: string;
  }>,
  seed: number
): {
  gridRows: number;
  numberPool: number[];
  targetQueue: number[];
  boards: number[][];
} {
  const rng = createRng(seed);
  const gridRows = rules.gridSize === '5x5' ? 5 : 4;
  const numberPool = generateNumberPool(rules, rng);
  const targetQueue = shuffleWithRng(numberPool, rng);

  const boards: number[][] = [];
  for (let i = 0; i < players.length; i++) {
    let candidate = shuffleWithRng(numberPool, rng);
    // Ensure boards are not identical to previous boards
    if (i > 0 && boards.some((b) => b.every((v, idx) => v === candidate[idx]))) {
      candidate = shuffleWithRng(numberPool, rng);
    }
    boards.push(candidate);
  }

  return { gridRows, numberPool, targetQueue, boards };
}

export function createFastestTapInitialState(params: {
  modeId: string;
  rules: FastestTapRules;
  players: Array<{
    id: string;
    name: string;
    avatar: string;
    seatIndex: number;
    teamIndex: number;
    color?: string;
  }>;
  seed?: number;
}): FastestTapState {
  const rules = normalizeFastestTapRules(params.rules as unknown as Record<string, unknown>);
  const seed = params.seed ?? Math.floor(Math.random() * 2147483647);
  const { gridRows, numberPool, targetQueue, boards } = buildRoundBoards(
    rules,
    params.players,
    seed
  );

  const players: FastestTapPlayer[] = params.players.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    color: p.color ? getPlayerColorHex(p.color, idx) : DEFAULT_SEAT_COLORS[idx % DEFAULT_SEAT_COLORS.length],
    seatIndex: p.seatIndex,
    teamIndex: p.teamIndex,
    board: boards[idx],
    score: 0,
    wrongTaps: 0,
    frozenUntil: 0,
  }));

  return {
    gameId: 'fastest-tap',
    modeId: params.modeId,
    rules,
    phase: 'playing',
    gridRows,
    numberPool,
    targetQueue,
    currentTarget: targetQueue[0] ?? null,
    roundNumber: 1,
    totalRounds: targetQueue.length,
    foundBy: {},
    lastRoundWinner: null,
    players,
    winnerSeats: [],
    winnerTeamIndex: null,
    seed,
  };
}

function computeWinners(players: FastestTapPlayer[]): number[] {
  if (players.length === 0) return [];
  const maxScore = Math.max(...players.map((p) => p.score));
  return players.filter((p) => p.score === maxScore).map((p) => p.seatIndex);
}

function rebuildStateForFreshMatch(
  state: FastestTapState,
  nextRules: FastestTapRules,
  seed: number,
  keepColors: boolean
): FastestTapState {
  const { gridRows, numberPool, targetQueue, boards } = buildRoundBoards(
    nextRules,
    state.players,
    seed
  );

  const players: FastestTapPlayer[] = state.players.map((p, idx) => ({
    ...p,
    color: keepColors ? p.color : DEFAULT_SEAT_COLORS[idx % DEFAULT_SEAT_COLORS.length],
    board: boards[idx],
    score: 0,
    wrongTaps: 0,
    frozenUntil: 0,
  }));

  return {
    ...state,
    rules: nextRules,
    phase: 'playing',
    gridRows,
    numberPool,
    targetQueue,
    currentTarget: targetQueue[0] ?? null,
    roundNumber: 1,
    totalRounds: targetQueue.length,
    foundBy: {},
    lastRoundWinner: null,
    players,
    winnerSeats: [],
    winnerTeamIndex: null,
    seed,
  };
}

export function applyFastestTapAction(
  state: FastestTapState,
  playerId: string,
  action: FastestTapAction
): {
  state: FastestTapState;
  events: GameEngineEvent[];
  error?: { ar: string; en: string };
} {
  if (action.type === 'toggle_pause') {
    if (state.phase === 'finished') {
      return { state, events: [] };
    }
    const nextPhase = state.phase === 'paused' ? 'playing' : 'paused';
    return {
      state: { ...state, phase: nextPhase },
      events: [],
    };
  }

  if (action.type === 'reset_scores' || action.type === 'new_match') {
    const nextSeed = action.seed ?? ((state.seed + 7919) >>> 0);
    return {
      state: rebuildStateForFreshMatch(state, state.rules, nextSeed, true),
      events: [
        {
          type: 'deal',
          message: { ar: 'بدأت مباراة جديدة!', en: 'New match started!' },
        },
      ],
    };
  }

  if (action.type === 'update_player_color') {
    const hex = getPlayerColorHex(action.color, action.seatIndex);
    const nextPlayers = state.players.map((p) =>
      p.seatIndex === action.seatIndex ? { ...p, color: hex } : p
    );
    return {
      state: { ...state, players: nextPlayers },
      events: [],
    };
  }

  if (action.type === 'update_settings') {
    const mergedRules = normalizeFastestTapRules({
      ...state.rules,
      ...action.rules,
    } as unknown as Record<string, unknown>);
    const needsRebuild =
      mergedRules.gridSize !== state.rules.gridSize ||
      mergedRules.numberPool !== state.rules.numberPool;

    if (needsRebuild) {
      const nextSeed = action.seed ?? ((state.seed + 104729) >>> 0);
      return {
        state: rebuildStateForFreshMatch(state, mergedRules, nextSeed, true),
        events: [
          {
            type: 'deal',
            message: { ar: 'تم تحديث الإعدادات وبدء لوحة جديدة', en: 'Settings updated & board refreshed' },
          },
        ],
      };
    }

    return {
      state: { ...state, rules: mergedRules },
      events: [],
    };
  }

  if (action.type !== 'tap_number') {
    return {
      state,
      events: [],
      error: { ar: 'إجراء غير معروف', en: 'Unknown action' },
    };
  }

  if (state.phase === 'paused') {
    return {
      state,
      events: [],
      error: { ar: 'اللعبة متوقفة مؤقتاً', en: 'Game is paused' },
    };
  }

  if (state.phase === 'finished' || state.currentTarget === null) {
    return {
      state,
      events: [],
      error: { ar: 'المباراة انتهت بالفعل', en: 'Match already finished' },
    };
  }

  const playerIdx = state.players.findIndex((p) => p.id === playerId);
  if (playerIdx === -1) {
    return {
      state,
      events: [],
      error: { ar: 'اللاعب غير موجود في المباراة', en: 'Player not in match' },
    };
  }

  const player = state.players[playerIdx];
  const now = action.now ?? Date.now();

  if (now < player.frozenUntil) {
    return {
      state,
      events: [],
      error: { ar: 'لوحتك مجمدة مؤقتاً!', en: 'Your board is frozen!' },
    };
  }

  const tappedNumber = action.number;

  // Correct tap!
  if (tappedNumber === state.currentTarget) {
    const nextFoundBy = {
      ...state.foundBy,
      [tappedNumber]: player.seatIndex,
    };
    const nextScore = player.score + 1;
    const nextPlayers = state.players.map((p, idx) =>
      idx === playerIdx ? { ...p, score: nextScore } : p
    );

    const lastRoundWinner = {
      seatIndex: player.seatIndex,
      number: tappedNumber,
      roundNumber: state.roundNumber,
    };

    const reachedTargetScore =
      state.rules.winCondition === 'target_score' && nextScore >= state.rules.targetScore;
    const completedAllRounds = state.roundNumber >= state.totalRounds;

    if (reachedTargetScore || completedAllRounds) {
      const winnerSeats = computeWinners(nextPlayers);
      return {
        state: {
          ...state,
          phase: 'finished',
          currentTarget: null,
          foundBy: nextFoundBy,
          lastRoundWinner,
          players: nextPlayers,
          winnerSeats,
          winnerTeamIndex: winnerSeats.length === 1 ? winnerSeats[0] : null,
        },
        events: [
          {
            type: 'win',
            actorId: player.id,
            message: {
              ar: `فاز ${player.name} بالمباراة!`,
              en: `${player.name} wins the match!`,
            },
          },
        ],
      };
    }

    const nextRound = state.roundNumber + 1;
    const nextTarget = state.targetQueue[nextRound - 1] ?? null;

    return {
      state: {
        ...state,
        roundNumber: nextRound,
        currentTarget: nextTarget,
        foundBy: nextFoundBy,
        lastRoundWinner,
        players: nextPlayers,
      },
      events: [
        {
          type: 'safe',
          actorId: player.id,
          message: {
            ar: `أصاب ${player.name} الرقم ${tappedNumber}!`,
            en: `${player.name} tapped ${tappedNumber}!`,
          },
        },
      ],
    };
  }

  // If the number was already won in a previous round (e.g. two players tapped nearly simultaneously),
  // ignore gracefully without penalizing the slightly slower player.
  if (state.foundBy[tappedNumber] !== undefined) {
    return { state, events: [] };
  }

  // Wrong tap!
  const penalty = state.rules.wrongTapPenalty;
  const nextPlayers = state.players.map((p, idx) => {
    if (idx !== playerIdx) return p;
    return {
      ...p,
      wrongTaps: p.wrongTaps + 1,
      frozenUntil: penalty === 'freeze' ? now + 1000 : p.frozenUntil,
      score: penalty === 'deduct' ? Math.max(0, p.score - 1) : p.score,
    };
  });

  return {
    state: {
      ...state,
      players: nextPlayers,
    },
    events: [
      {
        type: 'burn',
        actorId: player.id,
        message: {
          ar: `ضغطة خاطئة من ${player.name}`,
          en: `Wrong tap by ${player.name}`,
        },
      },
    ],
  };
}
