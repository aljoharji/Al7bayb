import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import { getPlayerColorHex } from '../../types/platform.js';
import type {
  ShapeHuntAction,
  ShapeHuntBoardSize,
  ShapeHuntCell,
  ShapeHuntDiceResult,
  ShapeHuntPlayer,
  ShapeHuntPlayStyle,
  ShapeHuntRules,
  ShapeHuntState,
  ShapeType,
  TileColor,
} from './types.js';

export const SHAPE_TYPES: ShapeType[] = [
  'circle',
  'triangle',
  'star',
  'diamond',
  'hexagon',
  'heart',
];

export const TILE_COLORS: TileColor[] = [
  'red',
  'blue',
  'green',
  'yellow',
  'purple',
  'orange',
];

export const WRONG_TAP_FREEZE_MS = 900;

const DEFAULT_PAWN_COLORS = [
  '#E11D48', // Red
  '#2563EB', // Blue
  '#16A34A', // Green
  '#EAB308', // Yellow
  '#9333EA', // Purple
  '#EA580C', // Orange
  '#0D9488', // Teal
  '#DB2777', // Pink
];

export const SHAPE_HUNT_MODES: GameModeOption[] = [
  {
    id: '2p_ffa',
    label: { ar: 'لاعبان (2)', en: '2 Players' },
    description: { ar: 'تحدي سرعة بين لاعبين', en: '2-player speed race' },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين', en: '3 Players' },
    description: { ar: 'سباق ثلاثي لجمع العملات', en: '3-player coin race' },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين', en: '4 Players' },
    description: { ar: 'الوضع الكلاسيكي لـ 4 لاعبين', en: 'Classic 4-player board race' },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '5p_ffa',
    label: { ar: '5 لاعبين', en: '5 Players' },
    description: { ar: 'سباق جماعي لـ 5 لاعبين', en: '5-player group race' },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_ffa',
    label: { ar: '6 لاعبين', en: '6 Players' },
    description: { ar: 'سباق جماعي لـ 6 لاعبين', en: '6-player group race' },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
  {
    id: '7p_ffa',
    label: { ar: '7 لاعبين', en: '7 Players' },
    description: { ar: 'سباق جماعي لـ 7 لاعبين', en: '7-player group race' },
    playerCount: 7,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    id: '8p_ffa',
    label: { ar: '8 لاعبين', en: '8 Players' },
    description: { ar: 'أكبر تحدي لـ 8 لاعبين', en: 'Mega 8-player group race' },
    playerCount: 8,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6, 7],
  },
];

export function getDefaultShapeHuntRules(): ShapeHuntRules {
  return {
    boardSize: '8x6',
    totalRounds: 10,
    playStyle: 'race',
    autoRoll: false,
  };
}

export function normalizeShapeHuntRules(raw: Record<string, unknown>): ShapeHuntRules {
  const defaults = getDefaultShapeHuntRules();
  const boardSize: ShapeHuntBoardSize =
    raw.boardSize === '6x6' || raw.boardSize === '8x8' ? raw.boardSize : '8x6';
  const validRounds = [5, 10, 15, 20];
  const parsedRounds = Number(raw.totalRounds);
  const totalRounds = validRounds.includes(parsedRounds) ? parsedRounds : defaults.totalRounds;
  const playStyle: ShapeHuntPlayStyle =
    raw.playStyle === 'turn_based' ? 'turn_based' : 'race';
  const autoRoll = Boolean(raw.autoRoll);

  return {
    boardSize,
    totalRounds,
    playStyle,
    autoRoll,
  };
}

function getDimensions(boardSize: ShapeHuntBoardSize): { rows: number; cols: number } {
  switch (boardSize) {
    case '6x6':
      return { rows: 6, cols: 6 };
    case '8x8':
      return { rows: 8, cols: 8 };
    case '8x6':
    default:
      return { rows: 6, cols: 8 };
  }
}

/** Deterministic Mulberry32 PRNG */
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

/**
 * Generates a grid of unique (shape, color, number) tiles so every dice roll
 * maps unambiguously to an existing square on the board.
 */
export function generateBoard(
  boardSize: ShapeHuntBoardSize,
  seed: number,
): { rows: number; cols: number; board: ShapeHuntCell[] } {
  const { rows, cols } = getDimensions(boardSize);
  const total = rows * cols;
  const rng = createRng(seed);

  const allCombos: ShapeHuntDiceResult[] = [];
  for (const shape of SHAPE_TYPES) {
    for (const color of TILE_COLORS) {
      for (let number = 1; number <= 6; number++) {
        allCombos.push({ shape, color, number });
      }
    }
  }

  const picked = shuffleWithRng(allCombos, rng).slice(0, total);
  const board: ShapeHuntCell[] = picked.map((combo, index) => ({
    index,
    row: Math.floor(index / cols),
    col: index % cols,
    shape: combo.shape,
    color: combo.color,
    number: combo.number,
  }));

  return { rows, cols, board };
}

function pickNextDice(state: ShapeHuntState): ShapeHuntDiceResult {
  const rng = createRng((state.seed + state.rollCount * 7919 + state.roundNumber * 104729) >>> 0);
  const candidates = state.board.filter((cell) => {
    if (!state.dice) return true;
    return !(
      cell.shape === state.dice.shape &&
      cell.color === state.dice.color &&
      cell.number === state.dice.number
    );
  });
  const pool = candidates.length > 0 ? candidates : state.board;
  const chosen = pool[Math.floor(rng() * pool.length)];
  return {
    shape: chosen.shape,
    color: chosen.color,
    number: chosen.number,
  };
}

function computeWinners(players: ShapeHuntPlayer[]): number[] {
  if (players.length === 0) return [];
  const maxCoins = Math.max(...players.map((p) => p.coins));
  return players.filter((p) => p.coins === maxCoins).map((p) => p.seatIndex);
}

function finalizeRoundWin(
  state: ShapeHuntState,
  winnerSeat: number,
  cellIndex: number,
  dice: ShapeHuntDiceResult,
): { state: ShapeHuntState; events: GameEngineEvent[] } {
  const winner = state.players[winnerSeat];
  const updatedPlayers = state.players.map((p) =>
    p.seatIndex === winnerSeat
      ? {
          ...p,
          coins: p.coins + 1,
          pawnCellIndex: cellIndex,
          frozenUntil: 0,
        }
      : { ...p, frozenUntil: 0 },
  );

  const isFinished = state.roundNumber >= state.rules.totalRounds;
  const nextTurnSeat = (state.currentTurnSeat + 1) % state.players.length;

  const events: GameEngineEvent[] = [
    {
      type: 'move',
      actorId: winner.id,
      message: {
        ar: `${winner.name} وجد الشكل وحصل على عملة ذهبية!`,
        en: `${winner.name} found the shape and earned a gold coin!`,
      },
    },
  ];

  if (isFinished) {
    const winnerSeats = computeWinners(updatedPlayers);
    const firstWinner = updatedPlayers[winnerSeats[0]];
    events.push({
      type: 'win',
      actorId: firstWinner?.id,
      message: {
        ar: `انتهت اللعبة! الفائز: ${winnerSeats.map((s) => updatedPlayers[s].name).join(' و ')}`,
        en: `Game over! Winner: ${winnerSeats.map((s) => updatedPlayers[s].name).join(' & ')}`,
      },
    });

    return {
      state: {
        ...state,
        phase: 'finished',
        players: updatedPlayers,
        pendingClaimCellIndex: null,
        sharedFrozenUntil: 0,
        lastRoundWinner: {
          roundNumber: state.roundNumber,
          seatIndex: winnerSeat,
          playerId: winner.id,
          cellIndex,
          dice,
        },
        winnerSeats,
        winnerTeamIndex: null,
      },
      events,
    };
  }

  return {
    state: {
      ...state,
      phase: 'waiting_roll',
      players: updatedPlayers,
      roundNumber: state.roundNumber + 1,
      currentTurnSeat: nextTurnSeat,
      pendingClaimCellIndex: null,
      sharedFrozenUntil: 0,
      lastRoundWinner: {
        roundNumber: state.roundNumber,
        seatIndex: winnerSeat,
        playerId: winner.id,
        cellIndex,
        dice,
      },
    },
    events,
  };
}

export function createShapeHuntInitialState(params: {
  modeId: string;
  rules: ShapeHuntRules;
  players: Array<{
    id: string;
    name: string;
    avatar: string;
    seatIndex: number;
    teamIndex: number;
    color?: string;
  }>;
  seed?: number;
}): ShapeHuntState {
  const seed = params.seed ?? Date.now();
  const { rows, cols, board } = generateBoard(params.rules.boardSize, seed);

  const players: ShapeHuntPlayer[] = [...params.players]
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((p, idx) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      color: p.color ? getPlayerColorHex(p.color, idx) : DEFAULT_PAWN_COLORS[idx % DEFAULT_PAWN_COLORS.length],
      coins: 0,
      wrongTaps: 0,
      frozenUntil: 0,
      pawnCellIndex: null,
    }));

  return {
    gameId: 'shape-hunt',
    modeId: params.modeId,
    rules: params.rules,
    phase: 'waiting_roll',
    rows,
    cols,
    board,
    players,
    roundNumber: 1,
    currentTurnSeat: 0,
    dice: null,
    pendingClaimCellIndex: null,
    sharedFrozenUntil: 0,
    lastRoundWinner: null,
    winnerSeats: [],
    winnerTeamIndex: null,
    seed,
    rollCount: 0,
  };
}

export function applyShapeHuntAction(
  state: ShapeHuntState,
  playerId: string,
  action: ShapeHuntAction,
): { state: ShapeHuntState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  switch (action.type) {
    case 'toggle_auto_roll': {
      const nextAuto = action.enabled !== undefined ? action.enabled : !state.rules.autoRoll;
      return {
        state: {
          ...state,
          rules: {
            ...state.rules,
            autoRoll: nextAuto,
          },
        },
        events: [],
      };
    }

    case 'reset_scores': {
      const nextSeed = (state.seed + 1337) >>> 0;
      const { rows, cols, board } = generateBoard(state.rules.boardSize, nextSeed);
      return {
        state: {
          ...state,
          phase: 'waiting_roll',
          rows,
          cols,
          board,
          players: state.players.map((p) => ({
            ...p,
            coins: 0,
            wrongTaps: 0,
            frozenUntil: 0,
            pawnCellIndex: null,
          })),
          roundNumber: 1,
          currentTurnSeat: 0,
          dice: null,
          pendingClaimCellIndex: null,
          sharedFrozenUntil: 0,
          lastRoundWinner: null,
          winnerSeats: [],
          winnerTeamIndex: null,
          seed: nextSeed,
          rollCount: 0,
        },
        events: [
          {
            type: 'deal',
            message: { ar: 'تمت إعادة ضبط النتائج وبدء لوحة جديدة', en: 'Scores reset & fresh board dealt' },
          },
        ],
      };
    }

    case 'roll_dice': {
      if (state.phase !== 'waiting_roll') {
        return {
          state,
          events: [],
          error: { ar: 'النرد مرمي بالفعل لهذه الجولة', en: 'Dice already rolled for this round' },
        };
      }
      if (state.rules.playStyle === 'turn_based') {
        const activePlayer = state.players[state.currentTurnSeat];
        const actorId = action.playerId ?? playerId;
        if (activePlayer && actorId !== activePlayer.id) {
          return {
            state,
            events: [],
            error: { ar: 'ليس دورك لرمي النرد', en: 'Not your turn to roll' },
          };
        }
      }

      const nextDice = pickNextDice(state);
      return {
        state: {
          ...state,
          phase: 'searching',
          dice: nextDice,
          rollCount: state.rollCount + 1,
          pendingClaimCellIndex: null,
          sharedFrozenUntil: 0,
          players: state.players.map((p) => ({ ...p, frozenUntil: 0 })),
        },
        events: [
          {
            type: 'deal',
            actorId: action.playerId ?? playerId,
            message: {
              ar: `تم رمي النرد — ابحثوا عن الشكل المطابق!`,
              en: `Dice rolled — find the matching tile!`,
            },
          },
        ],
      };
    }

    case 'tap_cell': {
      if (state.phase !== 'searching' || !state.dice) {
        return { state, events: [] };
      }
      const cell = state.board[action.cellIndex];
      if (!cell) {
        return {
          state,
          events: [],
          error: { ar: 'مربع غير صالح', en: 'Invalid board cell' },
        };
      }

      const now = Date.now();
      const isMatch =
        cell.shape === state.dice.shape &&
        cell.color === state.dice.color &&
        cell.number === state.dice.number;

      // Local shared screen race: anyone taps -> wrong freezes board 0.9s, right opens player picker
      if (action.isLocalShared && state.rules.playStyle === 'race') {
        if (now < state.sharedFrozenUntil) {
          return { state, events: [] };
        }
        if (!isMatch) {
          return {
            state: {
              ...state,
              sharedFrozenUntil: now + WRONG_TAP_FREEZE_MS,
            },
            events: [
              {
                type: 'burn',
                message: { ar: 'اختيار خاطئ! تجميد 0.9 ثانية', en: 'Wrong tile! 0.9s freeze' },
              },
            ],
          };
        }

        return {
          state: {
            ...state,
            phase: 'claiming_local',
            pendingClaimCellIndex: cell.index,
            sharedFrozenUntil: 0,
          },
          events: [],
        };
      }

      // Online or Turn-based tap
      const effectivePlayerId =
        state.rules.playStyle === 'turn_based'
          ? state.players[state.currentTurnSeat]?.id ?? playerId
          : action.playerId ?? playerId;

      const playerIdx = state.players.findIndex((p) => p.id === effectivePlayerId);
      if (playerIdx === -1) {
        return {
          state,
          events: [],
          error: { ar: 'اللاعب غير موجود', en: 'Player not found' },
        };
      }

      if (state.rules.playStyle === 'turn_based' && playerIdx !== state.currentTurnSeat) {
        return {
          state,
          events: [],
          error: { ar: 'ليس دورك الآن', en: 'Not your turn' },
        };
      }

      const player = state.players[playerIdx];
      if (now < player.frozenUntil) {
        return { state, events: [] };
      }

      if (!isMatch) {
        const updatedPlayers = state.players.map((p, idx) =>
          idx === playerIdx
            ? {
                ...p,
                wrongTaps: p.wrongTaps + 1,
                frozenUntil: now + WRONG_TAP_FREEZE_MS,
              }
            : p,
        );
        return {
          state: {
            ...state,
            players: updatedPlayers,
          },
          events: [
            {
              type: 'burn',
              actorId: player.id,
              message: {
                ar: `${player.name} ضغط مربعاً خاطئاً (تجميد 0.9 ثانية)`,
                en: `${player.name} tapped the wrong tile (0.9s freeze)`,
              },
            },
          ],
        };
      }

      return finalizeRoundWin(state, player.seatIndex, cell.index, state.dice);
    }

    case 'claim_local_win': {
      if (
        state.phase !== 'claiming_local' ||
        state.pendingClaimCellIndex === null ||
        !state.dice
      ) {
        return { state, events: [] };
      }
      const targetPlayer = state.players[action.seatIndex];
      if (!targetPlayer) {
        return {
          state,
          events: [],
          error: { ar: 'لاعب غير صالح', en: 'Invalid player' },
        };
      }

      return finalizeRoundWin(
        state,
        targetPlayer.seatIndex,
        state.pendingClaimCellIndex,
        state.dice,
      );
    }

    default:
      return { state, events: [] };
  }
}
