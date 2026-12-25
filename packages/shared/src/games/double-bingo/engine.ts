import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import type {
  BingoLine,
  DoubleBingoAction,
  DoubleBingoColorPair,
  DoubleBingoPlayerState,
  DoubleBingoPrivacyMode,
  DoubleBingoRules,
  DoubleBingoState,
} from './types.js';

export const DOUBLE_BINGO_MODES: GameModeOption[] = [
  {
    id: '2p_1v1',
    label: { ar: 'لاعب ضد لاعب (1v1)', en: '1v1 Duel' },
    description: {
      ar: 'لوحة سرية لكل لاعب — أول من يكمل خطّين يفوز',
      en: 'Secret 5×5 boards — first to complete 2 lines wins',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
];

export const COLOR_PAIRS: Record<DoubleBingoColorPair, [string, string]> = {
  blue_red: ['#2563EB', '#E11D48'],
  emerald_amber: ['#059669', '#D97706'],
  purple_orange: ['#7C3AED', '#EA580C'],
  cyan_pink: ['#0891B2', '#DB2777'],
};

export const ALL_BINGO_LINES: BingoLine[] = [
  // 5 Rows
  { id: 'row-0', kind: 'row', indices: [0, 1, 2, 3, 4] },
  { id: 'row-1', kind: 'row', indices: [5, 6, 7, 8, 9] },
  { id: 'row-2', kind: 'row', indices: [10, 11, 12, 13, 14] },
  { id: 'row-3', kind: 'row', indices: [15, 16, 17, 18, 19] },
  { id: 'row-4', kind: 'row', indices: [20, 21, 22, 23, 24] },
  // 5 Columns
  { id: 'col-0', kind: 'col', indices: [0, 5, 10, 15, 20] },
  { id: 'col-1', kind: 'col', indices: [1, 6, 11, 16, 21] },
  { id: 'col-2', kind: 'col', indices: [2, 7, 12, 17, 22] },
  { id: 'col-3', kind: 'col', indices: [3, 8, 13, 18, 23] },
  { id: 'col-4', kind: 'col', indices: [4, 9, 14, 19, 24] },
  // 2 Diagonals
  { id: 'diag-main', kind: 'diag', indices: [0, 6, 12, 18, 24] },
  { id: 'diag-anti', kind: 'diag', indices: [4, 8, 12, 16, 20] },
];

export function getDefaultDoubleBingoRules(): DoubleBingoRules {
  return {
    winningLines: 2,
    colorPair: 'blue_red',
    privacyMode: 'curtain',
    turnTimerSeconds: 0,
    allowUndo: true,
  };
}

export function normalizeDoubleBingoRules(raw: Record<string, unknown>): DoubleBingoRules {
  const def = getDefaultDoubleBingoRules();
  const winningLinesRaw = Number(raw.winningLines);
  const winningLines = ([1, 2, 3, 5].includes(winningLinesRaw)
    ? winningLinesRaw
    : def.winningLines) as DoubleBingoRules['winningLines'];

  const colorPairRaw = String(raw.colorPair ?? def.colorPair);
  const colorPair = (colorPairRaw in COLOR_PAIRS
    ? colorPairRaw
    : def.colorPair) as DoubleBingoColorPair;

  const privacyRaw = String(raw.privacyMode ?? def.privacyMode);
  const privacyMode = (privacyRaw === 'curtain' || privacyRaw === 'manual'
    ? privacyRaw
    : def.privacyMode) as DoubleBingoPrivacyMode;

  const timerRaw = Number(raw.turnTimerSeconds);
  const turnTimerSeconds = [0, 15, 30, 45, 60].includes(timerRaw) ? timerRaw : def.turnTimerSeconds;

  const allowUndo = typeof raw.allowUndo === 'boolean' ? raw.allowUndo : def.allowUndo;

  return {
    winningLines,
    colorPair,
    privacyMode,
    turnTimerSeconds,
    allowUndo,
  };
}

function createRng(seed?: number): () => number {
  if (seed === undefined) return Math.random;
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function generateShuffledBoard(seed?: number): number[] {
  const nums = Array.from({ length: 25 }, (_, i) => i + 1);
  const rng = createRng(seed);
  for (let i = nums.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [nums[i], nums[j]] = [nums[j], nums[i]];
  }
  return nums;
}

export function computeCompletedLines(board: number[], pickedNumbers: number[]): BingoLine[] {
  const pickedSet = new Set(pickedNumbers);
  return ALL_BINGO_LINES.filter((line) =>
    line.indices.every((idx) => pickedSet.has(board[idx]))
  );
}

export function createDoubleBingoInitialState(params: {
  modeId: string;
  rules: DoubleBingoRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
  seed?: number;
}): DoubleBingoState {
  const rules = normalizeDoubleBingoRules(params.rules as unknown as Record<string, unknown>);
  const sorted = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const pair = COLOR_PAIRS[rules.colorPair];

  const makePlayer = (idx: 0 | 1): DoubleBingoPlayerState => {
    const p = sorted[idx];
    return {
      id: p?.id ?? `p${idx + 1}`,
      name: p?.name ?? (idx === 0 ? 'لاعب 1' : 'لاعب 2'),
      avatar: p?.avatar ?? (idx === 0 ? '🔵' : '🔴'),
      seatIndex: idx,
      color: pair[idx],
      board: generateShuffledBoard(params.seed !== undefined ? params.seed + idx * 997 : undefined),
      completedLines: [],
      hasPickedOnce: false,
      boardLocked: false,
    };
  };

  return {
    phase: 'playing',
    rules,
    players: [makePlayer(0), makePlayer(1)],
    currentTurnSeat: 0,
    turnNumber: 1,
    pickedNumbers: [],
    lastPick: null,
    winnerSeat: null,
    winnerPlayerIds: [],
    isDraw: false,
    firstBingoAnnouncedSeats: [],
  };
}

export function applyDoubleBingoAction(
  state: DoubleBingoState,
  playerId: string,
  action: DoubleBingoAction
): {
  state: DoubleBingoState;
  events: GameEngineEvent[];
  error?: { ar: string; en: string };
} {
  if (state.phase === 'finished') {
    return {
      state,
      events: [],
      error: { ar: 'انتهت المباراة بالفعل', en: 'The match has already finished' },
    };
  }

  const playerSeat = state.players.findIndex((p) => p.id === playerId) as 0 | 1 | -1;
  if (playerSeat === -1) {
    return {
      state,
      events: [],
      error: { ar: 'اللاعب غير موجود في هذه المباراة', en: 'Player not found in match' },
    };
  }

  if (action.type === 'reshuffle_board') {
    const player = state.players[playerSeat];
    if (player.boardLocked || player.hasPickedOnce) {
      return {
        state,
        events: [],
        error: {
          ar: 'لا يمكن إعادة توزيع اللوحة بعد بدء اختيارك للأرقام',
          en: 'Cannot reshuffle after you have started picking numbers',
        },
      };
    }

    // In online mode, P1 can reshuffle before their first pick; P2 can reshuffle before confirming/picking
    // (and if P1 already picked 1 number, P2 still hasn't seen it because sanitizeStateForPlayer hides it until boardLocked).
    const nextPlayers: [DoubleBingoPlayerState, DoubleBingoPlayerState] = [
      { ...state.players[0] },
      { ...state.players[1] },
    ];
    nextPlayers[playerSeat] = {
      ...player,
      board: generateShuffledBoard(),
    };

    return {
      state: {
        ...state,
        players: nextPlayers,
      },
      events: [
        {
          type: 'swap',
          actorId: playerId,
          message: {
            ar: `${player.name} أعاد توزيع لوحته`,
            en: `${player.name} reshuffled their board`,
          },
        },
      ],
    };
  }

  if (action.type === 'confirm_board') {
    if (playerSeat !== state.currentTurnSeat) {
      return {
        state,
        events: [],
        error: { ar: 'ليس دورك الآن', en: 'Not your turn' },
      };
    }
    const player = state.players[playerSeat];
    if (player.boardLocked) {
      return { state, events: [] };
    }
    const nextPlayers: [DoubleBingoPlayerState, DoubleBingoPlayerState] = [
      { ...state.players[0] },
      { ...state.players[1] },
    ];
    nextPlayers[playerSeat] = {
      ...player,
      boardLocked: true,
    };
    return {
      state: {
        ...state,
        players: nextPlayers,
      },
      events: [],
    };
  }

  if (action.type === 'pick_number') {
    if (playerSeat !== state.currentTurnSeat) {
      return {
        state,
        events: [],
        error: { ar: 'ليس دورك الآن', en: 'It is not your turn' },
      };
    }

    // If Player 2 hasn't confirmed/unlocked the first hidden pick yet, require confirm_board first
    // so they don't accidentally pick the hidden number Player 1 already chose.
    if (playerSeat === 1 && !state.players[1].boardLocked && state.pickedNumbers.length === 1) {
      return {
        state,
        events: [],
        error: {
          ar: 'أكّد لوحتك أولاً لكشف الرقم المختار قبل اختيار رقمك',
          en: 'Confirm your board first to reveal the first pick before choosing',
        },
      };
    }

    const num = action.number;
    if (!Number.isInteger(num) || num < 1 || num > 25) {
      return {
        state,
        events: [],
        error: { ar: 'رقم غير صالح (يجب أن يكون بين 1 و 25)', en: 'Invalid number (must be 1–25)' },
      };
    }

    if (state.pickedNumbers.includes(num)) {
      return {
        state,
        events: [],
        error: { ar: 'تم اختيار هذا الرقم مسبقاً', en: 'This number was already picked' },
      };
    }

    const nextPicked = [...state.pickedNumbers, num];
    const events: GameEngineEvent[] = [
      {
        type: 'move',
        actorId: playerId,
        message: {
          ar: `${state.players[playerSeat].name} اختار الرقم ${num}`,
          en: `${state.players[playerSeat].name} picked ${num}`,
        },
      },
    ];

    const p0Board = state.players[0].board ?? [];
    const p1Board = state.players[1].board ?? [];
    const p0Lines = computeCompletedLines(p0Board, nextPicked);
    const p1Lines = computeCompletedLines(p1Board, nextPicked);

    const nextAnnounced = [...state.firstBingoAnnouncedSeats];
    if (p0Lines.length >= 1 && state.players[0].completedLines.length === 0 && !nextAnnounced.includes(0)) {
      nextAnnounced.push(0);
      events.push({
        type: 'safe',
        actorId: state.players[0].id,
        message: {
          ar: `🔥 ${state.players[0].name} حقق بينغو 1!`,
          en: `🔥 ${state.players[0].name} scored BINGO 1!`,
        },
      });
    }
    if (p1Lines.length >= 1 && state.players[1].completedLines.length === 0 && !nextAnnounced.includes(1)) {
      nextAnnounced.push(1);
      events.push({
        type: 'safe',
        actorId: state.players[1].id,
        message: {
          ar: `🔥 ${state.players[1].name} حقق بينغو 1!`,
          en: `🔥 ${state.players[1].name} scored BINGO 1!`,
        },
      });
    }

    const nextPlayers: [DoubleBingoPlayerState, DoubleBingoPlayerState] = [
      {
        ...state.players[0],
        completedLines: p0Lines,
        hasPickedOnce: playerSeat === 0 ? true : state.players[0].hasPickedOnce,
        boardLocked: playerSeat === 0 ? true : state.players[0].boardLocked,
      },
      {
        ...state.players[1],
        completedLines: p1Lines,
        hasPickedOnce: playerSeat === 1 ? true : state.players[1].hasPickedOnce,
        boardLocked: playerSeat === 1 ? true : state.players[1].boardLocked,
      },
    ];

    const target = state.rules.winningLines;
    const p0Won = p0Lines.length >= target;
    const p1Won = p1Lines.length >= target;

    let phase: 'playing' | 'finished' = 'playing';
    let winnerSeat: 0 | 1 | null = null;
    let winnerPlayerIds: string[] = [];
    let isDraw = false;

    if (p0Won && p1Won) {
      phase = 'finished';
      isDraw = true;
      events.push({
        type: 'win',
        message: {
          ar: 'تعادل! أكمل اللاعبان الخطوط المطلوبة في نفس اللحظة!',
          en: 'Draw! Both players completed the target lines simultaneously!',
        },
      });
    } else if (p0Won) {
      phase = 'finished';
      winnerSeat = 0;
      winnerPlayerIds = [state.players[0].id];
      events.push({
        type: 'win',
        actorId: state.players[0].id,
        message: {
          ar: `🏆 ${state.players[0].name} فاز بتحدي البينغو المزدوج!`,
          en: `🏆 ${state.players[0].name} wins Double Bingo!`,
        },
      });
    } else if (p1Won) {
      phase = 'finished';
      winnerSeat = 1;
      winnerPlayerIds = [state.players[1].id];
      events.push({
        type: 'win',
        actorId: state.players[1].id,
        message: {
          ar: `🏆 ${state.players[1].name} فاز بتحدي البينغو المزدوج!`,
          en: `🏆 ${state.players[1].name} wins Double Bingo!`,
        },
      });
    }

    const nextSeat: 0 | 1 = playerSeat === 0 ? 1 : 0;

    return {
      state: {
        ...state,
        phase,
        players: nextPlayers,
        currentTurnSeat: phase === 'finished' ? state.currentTurnSeat : nextSeat,
        turnNumber: phase === 'finished' ? state.turnNumber : state.turnNumber + 1,
        pickedNumbers: nextPicked,
        lastPick: {
          number: num,
          byPlayerId: playerId,
          bySeat: playerSeat,
        },
        winnerSeat,
        winnerPlayerIds,
        isDraw,
        firstBingoAnnouncedSeats: nextAnnounced,
      },
      events,
    };
  }

  return {
    state,
    events: [],
    error: { ar: 'إجراء غير معروف', en: 'Unknown action' },
  };
}

export function sanitizeDoubleBingoState(
  state: DoubleBingoState,
  viewerPlayerId: string | null
): DoubleBingoState {
  if (state.phase === 'finished') {
    return state;
  }

  const viewerSeat = state.players.findIndex((p) => p.id === viewerPlayerId);

  // Hide opponent's board (and hide P1's first pick from P2 until P2 locks their board!)
  const hideFirstPickFromP2 =
    viewerSeat === 1 && !state.players[1].boardLocked && state.pickedNumbers.length === 1;

  const sanitizedPlayers: [DoubleBingoPlayerState, DoubleBingoPlayerState] = [
    {
      ...state.players[0],
      board: viewerSeat === 0 ? state.players[0].board : null,
    },
    {
      ...state.players[1],
      board: viewerSeat === 1 ? state.players[1].board : null,
    },
  ];

  return {
    ...state,
    players: sanitizedPlayers,
    pickedNumbers: hideFirstPickFromP2 ? [] : state.pickedNumbers,
    lastPick: hideFirstPickFromP2 ? null : state.lastPick,
  };
}

export function handleDoubleBingoTimeout(state: DoubleBingoState): {
  state: DoubleBingoState;
  events: GameEngineEvent[];
} {
  if (state.phase === 'finished') {
    return { state, events: [] };
  }

  const activePlayer = state.players[state.currentTurnSeat];
  let workingState = state;

  if (!activePlayer.boardLocked) {
    const confirmed = applyDoubleBingoAction(workingState, activePlayer.id, { type: 'confirm_board' });
    workingState = confirmed.state;
  }

  const pickedSet = new Set(workingState.pickedNumbers);
  const available = Array.from({ length: 25 }, (_, i) => i + 1).filter((n) => !pickedSet.has(n));
  if (available.length === 0) {
    return { state: workingState, events: [] };
  }

  const randomNum = available[Math.floor(Math.random() * available.length)];
  const res = applyDoubleBingoAction(workingState, activePlayer.id, {
    type: 'pick_number',
    number: randomNum,
  });

  return {
    state: res.state,
    events: res.events,
  };
}
