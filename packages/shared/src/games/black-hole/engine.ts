import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import { PLAYER_COLOR_PALETTE } from '../../types/platform.js';
import type {
  BlackHoleAction,
  BlackHoleCell,
  BlackHoleOrderMode,
  BlackHolePlayer,
  BlackHoleRules,
  BlackHoleState,
  BlackHoleWinCondition,
} from './types.js';

export const PYRAMID_ROWS = 6;
export const TOTAL_CELLS = (PYRAMID_ROWS * (PYRAMID_ROWS + 1)) / 2; // 21
export const INITIAL_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export const BLACK_HOLE_MODES: GameModeOption[] = [
  {
    id: '2p_1v1',
    label: { ar: 'لاعب ضد لاعب (1v1)', en: '1v1 Duel' },
    description: {
      ar: 'تحدٍ ثنائي على هرم من 21 خانة — يتناوب اللاعبان على وضع الأرقام من 1 إلى 10',
      en: 'Two-player strategy duel on a 21-cell pyramid — alternate placing numbers 1 to 10',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
];

export function getDefaultBlackHoleRules(): BlackHoleRules {
  return {
    orderMode: 'sequential',
    winCondition: 'highest',
    confirmPlacement: false,
    turnTimerSeconds: 30,
    allowUndo: true,
  };
}

export function normalizeBlackHoleRules(raw: Record<string, unknown>): BlackHoleRules {
  const defaults = getDefaultBlackHoleRules();

  const orderMode: BlackHoleOrderMode =
    raw.orderMode === 'free' || raw.orderMode === 'sequential'
      ? raw.orderMode
      : defaults.orderMode;

  const winCondition: BlackHoleWinCondition =
    raw.winCondition === 'lowest' || raw.winCondition === 'highest'
      ? raw.winCondition
      : defaults.winCondition;

  const confirmPlacement =
    typeof raw.confirmPlacement === 'boolean' ? raw.confirmPlacement : defaults.confirmPlacement;

  const timerRaw = Number(raw.turnTimerSeconds);
  const turnTimerSeconds = [0, 15, 30, 45, 60].includes(timerRaw)
    ? timerRaw
    : defaults.turnTimerSeconds;

  const allowUndo = typeof raw.allowUndo === 'boolean' ? raw.allowUndo : defaults.allowUndo;

  return {
    orderMode,
    winCondition,
    confirmPlacement,
    turnTimerSeconds,
    allowUndo,
  };
}

export function rowColToIndex(row: number, col: number): number {
  return (row * (row + 1)) / 2 + col;
}

export function indexToRowCol(index: number): { row: number; col: number } {
  let row = 0;
  let remaining = index;
  while (remaining > row) {
    remaining -= row + 1;
    row++;
  }
  return { row, col: remaining };
}

export function getAdjacentCellIndices(cellIndex: number): number[] {
  if (cellIndex < 0 || cellIndex >= TOTAL_CELLS) return [];
  const { row, col } = indexToRowCol(cellIndex);
  const deltas: Array<[number, number]> = [
    [-1, -1],
    [-1, 0],
    [0, -1],
    [0, 1],
    [1, 0],
    [1, 1],
  ];
  const neighbors: number[] = [];
  for (const [dr, dc] of deltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr >= 0 && nr < PYRAMID_ROWS && nc >= 0 && nc <= nr) {
      neighbors.push(rowColToIndex(nr, nc));
    }
  }
  return neighbors.sort((a, b) => a - b);
}

function createEmptyBoard(): BlackHoleCell[] {
  const board: BlackHoleCell[] = [];
  for (let row = 0; row < PYRAMID_ROWS; row++) {
    for (let col = 0; col <= row; col++) {
      board.push({
        index: rowColToIndex(row, col),
        row,
        col,
        ownerSeat: null,
        value: null,
      });
    }
  }
  return board;
}

export function createBlackHoleInitialState(params: {
  modeId: string;
  rules: BlackHoleRules;
  players: Array<{
    id: string;
    name: string;
    avatar: string;
    seatIndex: number;
    teamIndex: number;
    color?: string;
  }>;
}): BlackHoleState {
  const mode = BLACK_HOLE_MODES.find((m) => m.id === params.modeId) ?? BLACK_HOLE_MODES[0];
  const sorted = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);

  const usedColors = new Set<string>();
  const players: BlackHolePlayer[] = sorted.map((p, idx) => {
    let colorId = p.color;
    if (!colorId || usedColors.has(colorId)) {
      const free = PLAYER_COLOR_PALETTE.find((opt) => !usedColors.has(opt.id));
      colorId = free ? free.id : PLAYER_COLOR_PALETTE[idx % PLAYER_COLOR_PALETTE.length].id;
    }
    usedColors.add(colorId);

    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: idx,
      teamIndex: mode.seatTeams[idx] ?? idx,
      color: colorId,
      remainingNumbers: [...INITIAL_NUMBERS],
      score: 0,
      adjacentNumbers: [],
    };
  });

  return {
    gameId: 'black-hole',
    modeId: mode.id,
    teamCount: mode.teamCount,
    rules: normalizeBlackHoleRules(params.rules as unknown as Record<string, unknown>),
    players,
    board: createEmptyBoard(),
    currentTurnSeat: 0,
    turnNumber: 1,
    phase: 'playing',
    blackHoleIndex: null,
    adjacentCellIndices: [],
    winnerSeats: [],
    winnerTeamIndex: null,
    isDraw: false,
    lastMove: null,
  };
}

export function applyBlackHoleAction(
  state: BlackHoleState,
  playerId: string,
  action: BlackHoleAction
): { state: BlackHoleState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  if (state.phase === 'finished') {
    return {
      state,
      events: [],
      error: { ar: 'انتهت الجولة بالفعل', en: 'The round has already finished' },
    };
  }

  const activePlayer = state.players[state.currentTurnSeat];
  if (!activePlayer || activePlayer.id !== playerId) {
    return {
      state,
      events: [],
      error: { ar: 'ليس دورك الآن', en: 'It is not your turn' },
    };
  }

  if (action.type !== 'place_number') {
    return {
      state,
      events: [],
      error: { ar: 'إجراء غير صالح', en: 'Invalid action' },
    };
  }

  const { cellIndex } = action;
  if (!Number.isInteger(cellIndex) || cellIndex < 0 || cellIndex >= TOTAL_CELLS) {
    return {
      state,
      events: [],
      error: { ar: 'الخانة المختارة غير صالحة', en: 'Invalid cell selected' },
    };
  }

  const targetCell = state.board[cellIndex];
  if (!targetCell || targetCell.ownerSeat !== null) {
    return {
      state,
      events: [],
      error: { ar: 'هذه الخانة ممتلئة بالفعل', en: 'This cell is already occupied' },
    };
  }

  if (activePlayer.remainingNumbers.length === 0) {
    return {
      state,
      events: [],
      error: { ar: 'لا توجد أرقام متبقية لديك', en: 'No remaining numbers left' },
    };
  }

  let chosenValue: number;
  if (state.rules.orderMode === 'sequential') {
    const nextSequential = activePlayer.remainingNumbers[0];
    if (action.value !== undefined && action.value !== nextSequential) {
      return {
        state,
        events: [],
        error: {
          ar: `في الوضع التسلسلي يجب وضع الرقم ${nextSequential} أولاً`,
          en: `In sequential mode you must place ${nextSequential} next`,
        },
      };
    }
    chosenValue = nextSequential;
  } else {
    if (action.value === undefined || !activePlayer.remainingNumbers.includes(action.value)) {
      return {
        state,
        events: [],
        error: {
          ar: 'الرقم المختار غير متاح في أرقامك المتبقية',
          en: 'Selected number is not in your remaining numbers',
        },
      };
    }
    chosenValue = action.value;
  }

  const nextBoard = state.board.map((cell) =>
    cell.index === cellIndex
      ? { ...cell, ownerSeat: activePlayer.seatIndex, value: chosenValue }
      : cell
  );

  const nextPlayers = state.players.map((p) =>
    p.seatIndex === activePlayer.seatIndex
      ? {
          ...p,
          remainingNumbers: p.remainingNumbers.filter((n) => n !== chosenValue),
        }
      : p
  );

  const events: GameEngineEvent[] = [
    {
      type: 'move',
      actorId: activePlayer.id,
      message: {
        ar: `وضع ${activePlayer.name} الرقم ${chosenValue}`,
        en: `${activePlayer.name} placed ${chosenValue}`,
      },
    },
  ];

  const emptyCells = nextBoard.filter((c) => c.ownerSeat === null);
  const lastMove = {
    seatIndex: activePlayer.seatIndex,
    cellIndex,
    value: chosenValue,
  };

  // Check if only 1 cell remains empty (the Black Hole!)
  if (emptyCells.length === 1) {
    const blackHoleIndex = emptyCells[0].index;
    const adjacentCellIndices = getAdjacentCellIndices(blackHoleIndex);

    const scoredPlayers = nextPlayers.map((p) => {
      const adjacentNumbers: number[] = [];
      let sum = 0;
      for (const adjIdx of adjacentCellIndices) {
        const adjCell = nextBoard[adjIdx];
        if (adjCell && adjCell.ownerSeat === p.seatIndex && adjCell.value !== null) {
          adjacentNumbers.push(adjCell.value);
          sum += adjCell.value;
        }
      }
      return {
        ...p,
        score: sum,
        adjacentNumbers,
      };
    });

    const p0Score = scoredPlayers[0]?.score ?? 0;
    const p1Score = scoredPlayers[1]?.score ?? 0;
    let winnerSeats: number[] = [];
    let isDraw = false;

    if (p0Score === p1Score) {
      isDraw = true;
    } else if (state.rules.winCondition === 'highest') {
      winnerSeats = [p0Score > p1Score ? 0 : 1];
    } else {
      winnerSeats = [p0Score < p1Score ? 0 : 1];
    }

    const winnerTeamIndex = winnerSeats.length === 1 ? winnerSeats[0] : null;

    if (isDraw) {
      events.push({
        type: 'win',
        message: {
          ar: `انتهت الجولة بالتعادل (${p0Score} - ${p1Score}) حول الثقب الأسود!`,
          en: `Round ended in a draw (${p0Score} - ${p1Score}) around the Black Hole!`,
        },
      });
    } else {
      const winner = scoredPlayers[winnerSeats[0]];
      events.push({
        type: 'win',
        actorId: winner?.id,
        message: {
          ar: `فاز ${winner?.name} بمجموع ${winner?.score} حول الثقب الأسود!`,
          en: `${winner?.name} won with a sum of ${winner?.score} around the Black Hole!`,
        },
      });
    }

    return {
      state: {
        ...state,
        players: scoredPlayers,
        board: nextBoard,
        turnNumber: state.turnNumber + 1,
        phase: 'finished',
        blackHoleIndex,
        adjacentCellIndices,
        winnerSeats,
        winnerTeamIndex,
        isDraw,
        lastMove,
      },
      events,
    };
  }

  const nextTurnSeat = (state.currentTurnSeat + 1) % state.players.length;
  return {
    state: {
      ...state,
      players: nextPlayers,
      board: nextBoard,
      currentTurnSeat: nextTurnSeat,
      turnNumber: state.turnNumber + 1,
      lastMove,
    },
    events,
  };
}

export function handleBlackHoleTimeout(state: BlackHoleState): {
  state: BlackHoleState;
  events: GameEngineEvent[];
} {
  if (state.phase !== 'playing') return { state, events: [] };
  const activePlayer = state.players[state.currentTurnSeat];
  if (!activePlayer || activePlayer.remainingNumbers.length === 0) {
    return { state, events: [] };
  }

  const emptyCells = state.board.filter((c) => c.ownerSeat === null);
  if (emptyCells.length === 0) return { state, events: [] };

  const randomCell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  const nextValue = activePlayer.remainingNumbers[0];

  const res = applyBlackHoleAction(state, activePlayer.id, {
    type: 'place_number',
    cellIndex: randomCell.index,
    value: nextValue,
  });

  return { state: res.state, events: res.events };
}
