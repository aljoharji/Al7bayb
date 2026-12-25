import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import { getPlayerColorHex } from '../../types/platform.js';
import type {
  BeachTowelsAction,
  BeachTowelsPlayer,
  BeachTowelsRules,
  BeachTowelsState,
  DirectionMode,
  PlacedTowel,
  TowelOrientation,
} from './types.js';

export const BEACH_TOWELS_MODES: GameModeOption[] = [
  {
    id: '2p_1v1',
    label: { ar: '1 ضد 1 (ثنائي)', en: '1v1 (2 Players)' },
    description: {
      ar: 'المواجهة الكلاسيكية: لاعب عمودي ضد لاعب أفقي على الشبكة',
      en: 'Classic duel: Vertical vs Horizontal on the grid',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين (كلٌ لنفسه)', en: '3 Players (FFA)' },
    description: {
      ar: 'تحدي ثلاثي — من يُحصر يُقصى ويبقى الأخير فائزاً',
      en: '3-way battle — trapped players are eliminated until 1 remains',
    },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (كلٌ لنفسه)', en: '4 Players (FFA)' },
    description: {
      ar: 'تحدي رباعي — آخر لاعب يجد مكاناً لمنشفته يفوز',
      en: '4-way battle — last player able to place a towel wins',
    },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
];

const VALID_GRID_SIZES = [5, 6, 7, 8];
const VALID_DIRECTION_MODES: DirectionMode[] = ['fixed', 'rotate_round', 'free_choice'];

export function getDefaultBeachTowelsRules(): BeachTowelsRules {
  return {
    gridSize: 6,
    directionMode: 'fixed',
    confirmPlacement: true,
    turnTimerSeconds: 30,
    allowUndo: true,
  };
}

export function normalizeBeachTowelsRules(raw: Record<string, unknown>): BeachTowelsRules {
  const def = getDefaultBeachTowelsRules();
  const gridSize =
    typeof raw.gridSize === 'number' && VALID_GRID_SIZES.includes(raw.gridSize)
      ? raw.gridSize
      : def.gridSize;
  const directionMode =
    typeof raw.directionMode === 'string' &&
    VALID_DIRECTION_MODES.includes(raw.directionMode as DirectionMode)
      ? (raw.directionMode as DirectionMode)
      : def.directionMode;
  const confirmPlacement =
    typeof raw.confirmPlacement === 'boolean' ? raw.confirmPlacement : def.confirmPlacement;
  const turnTimerSeconds =
    typeof raw.turnTimerSeconds === 'number' && [0, 15, 30, 45, 60].includes(raw.turnTimerSeconds)
      ? raw.turnTimerSeconds
      : def.turnTimerSeconds;
  const allowUndo = typeof raw.allowUndo === 'boolean' ? raw.allowUndo : def.allowUndo;

  return {
    gridSize,
    directionMode,
    confirmPlacement,
    turnTimerSeconds,
    allowUndo,
  };
}

export interface LegalPlacement {
  row: number;
  col: number;
  cells: [number, number];
}

export function getTowelCells(
  row: number,
  col: number,
  gridSize: number,
  orientation: TowelOrientation
): [number, number] | null {
  if (row < 0 || col < 0 || row >= gridSize || col >= gridSize) return null;
  if (orientation === 'vertical') {
    if (row + 1 >= gridSize) return null;
    const c1 = row * gridSize + col;
    const c2 = (row + 1) * gridSize + col;
    return [c1, c2];
  } else {
    if (col + 1 >= gridSize) return null;
    const c1 = row * gridSize + col;
    const c2 = row * gridSize + (col + 1);
    return [c1, c2];
  }
}

export function isPlacementLegal(
  board: (number | null)[],
  gridSize: number,
  row: number,
  col: number,
  orientation: TowelOrientation
): boolean {
  const cells = getTowelCells(row, col, gridSize, orientation);
  if (!cells) return false;
  return board[cells[0]] === null && board[cells[1]] === null;
}

export function getLegalPlacements(
  board: (number | null)[],
  gridSize: number,
  orientation: TowelOrientation
): LegalPlacement[] {
  const placements: LegalPlacement[] = [];
  const maxRow = orientation === 'vertical' ? gridSize - 1 : gridSize;
  const maxCol = orientation === 'horizontal' ? gridSize - 1 : gridSize;

  for (let r = 0; r < maxRow; r++) {
    for (let c = 0; c < maxCol; c++) {
      const cells = getTowelCells(r, c, gridSize, orientation);
      if (cells && board[cells[0]] === null && board[cells[1]] === null) {
        placements.push({ row: r, col: c, cells });
      }
    }
  }
  return placements;
}

function flipOrientation(o: TowelOrientation): TowelOrientation {
  return o === 'vertical' ? 'horizontal' : 'vertical';
}

export function createBeachTowelsInitialState(params: {
  modeId: string;
  rules: BeachTowelsRules;
  players: Array<{
    id: string;
    name: string;
    avatar: string;
    seatIndex: number;
    teamIndex: number;
    color?: string;
  }>;
}): BeachTowelsState {
  const rules = normalizeBeachTowelsRules(params.rules as unknown as Record<string, unknown>);
  const sortedPlayers = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const isFreeChoice = rules.directionMode === 'free_choice';

  const players: BeachTowelsPlayer[] = sortedPlayers.map((p, idx) => {
    const defaultDir: TowelOrientation = idx % 2 === 0 ? 'vertical' : 'horizontal';
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      color: getPlayerColorHex(p.color, idx),
      initialDirection: isFreeChoice ? null : defaultDir,
      currentDirection: isFreeChoice ? null : defaultDir,
      eliminated: false,
      eliminatedAtTurn: null,
      towelsPlaced: 0,
    };
  });

  const board = new Array<number | null>(rules.gridSize * rules.gridSize).fill(null);

  return {
    gameId: 'beach-towels',
    modeId: params.modeId,
    phase: isFreeChoice ? 'choosing_directions' : 'playing',
    rules,
    players,
    board,
    towels: [],
    lastTowelId: null,
    currentTurnSeat: 0,
    roundNumber: 1,
    turnNumber: 1,
    winnerIds: [],
    eliminatedOrder: [],
  };
}

export function applyBeachTowelsAction(
  state: BeachTowelsState,
  playerId: string,
  action: BeachTowelsAction
): {
  state: BeachTowelsState;
  events: GameEngineEvent[];
  error?: { ar: string; en: string };
} {
  if (state.phase === 'finished') {
    return {
      state,
      events: [],
      error: { ar: 'انتهت المباراة بالفعل', en: 'The match is already finished' },
    };
  }

  // Phase 1: Choosing directions (when directionMode === 'free_choice')
  if (state.phase === 'choosing_directions') {
    if (action.type !== 'choose_direction') {
      return {
        state,
        events: [],
        error: {
          ar: 'يجب على جميع اللاعبين اختيار اتجاههم أولاً',
          en: 'All players must choose their direction first',
        },
      };
    }

    if (action.orientation !== 'vertical' && action.orientation !== 'horizontal') {
      return {
        state,
        events: [],
        error: { ar: 'اتجاه غير صالح', en: 'Invalid orientation' },
      };
    }

    const playerIndex = state.players.findIndex((p) => p.id === playerId);
    if (playerIndex === -1) {
      return {
        state,
        events: [],
        error: { ar: 'اللاعب غير موجود', en: 'Player not found' },
      };
    }

    const targetPlayer = state.players[playerIndex];
    if (targetPlayer.initialDirection !== null) {
      return {
        state,
        events: [],
        error: {
          ar: 'لقد اخترت اتجاهك بالفعل',
          en: 'You have already chosen your direction',
        },
      };
    }

    const nextPlayers = state.players.map((p, idx) =>
      idx === playerIndex
        ? {
            ...p,
            initialDirection: action.orientation,
            currentDirection: action.orientation,
          }
        : p
    );

    const nextUnchosenIdx = nextPlayers.findIndex((p) => p.initialDirection === null);
    const allChosen = nextUnchosenIdx === -1;

    const dirLabel =
      action.orientation === 'vertical'
        ? { ar: 'العمودي ↕', en: 'Vertical ↕' }
        : { ar: 'الأفقي ↔', en: 'Horizontal ↔' };

    const events: GameEngineEvent[] = [
      {
        type: 'safe',
        actorId: playerId,
        message: {
          ar: `اختار ${targetPlayer.name} الاتجاه ${dirLabel.ar}`,
          en: `${targetPlayer.name} chose ${dirLabel.en}`,
        },
      },
    ];

    const nextState: BeachTowelsState = {
      ...state,
      players: nextPlayers,
      phase: allChosen ? 'playing' : 'choosing_directions',
      currentTurnSeat: allChosen ? 0 : nextUnchosenIdx,
    };

    return { state: nextState, events };
  }

  // Phase 2: Playing
  if (action.type !== 'place_towel') {
    return {
      state,
      events: [],
      error: { ar: 'حركة غير صالحة في هذه المرحلة', en: 'Invalid action in playing phase' },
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

  if (activePlayer.eliminated || !activePlayer.currentDirection) {
    return {
      state,
      events: [],
      error: { ar: 'لا يمكنك اللعب الآن', en: 'You cannot play right now' },
    };
  }

  const orientation = activePlayer.currentDirection;
  const cells = getTowelCells(action.row, action.col, state.rules.gridSize, orientation);
  if (!cells || state.board[cells[0]] !== null || state.board[cells[1]] !== null) {
    return {
      state,
      events: [],
      error: {
        ar: 'لا يمكن وضع المنشفة هنا — الخانات مشغولة أو خارج الحدود',
        en: 'Cannot place towel here — cells are occupied or out of bounds',
      },
    };
  }

  const towelId = state.towels.length + 1;
  const newTowel: PlacedTowel = {
    id: towelId,
    playerId: activePlayer.id,
    seatIndex: activePlayer.seatIndex,
    color: activePlayer.color,
    orientation,
    cells,
    turnNumber: state.turnNumber,
  };

  const nextBoard = [...state.board];
  nextBoard[cells[0]] = towelId;
  nextBoard[cells[1]] = towelId;

  const nextPlayers: BeachTowelsPlayer[] = state.players.map((p, idx) => {
    if (idx !== state.currentTurnSeat) return p;
    const nextDir =
      state.rules.directionMode === 'rotate_round' && p.currentDirection
        ? flipOrientation(p.currentDirection)
        : p.currentDirection;
    return {
      ...p,
      towelsPlaced: p.towelsPlaced + 1,
      currentDirection: nextDir,
    };
  });

  const events: GameEngineEvent[] = [
    {
      type: 'move',
      actorId: activePlayer.id,
      message: {
        ar: `وضع ${activePlayer.name} منشفة ${orientation === 'vertical' ? 'عمودية' : 'أفقية'}`,
        en: `${activePlayer.name} placed a ${orientation} towel`,
      },
    },
  ];

  // Advance turn & eliminate any subsequent players who have no legal moves
  const nextEliminatedOrder = [...state.eliminatedOrder];
  const playerCount = nextPlayers.length;
  let candidateSeat = (state.currentTurnSeat + 1) % playerCount;
  let wrappedRound = candidateSeat <= state.currentTurnSeat;
  let nextRoundNumber = state.roundNumber + (wrappedRound ? 1 : 0);
  let nextPhase: BeachTowelsState['phase'] = 'playing';
  let winnerIds: string[] = [];
  let resolvedSeat = candidateSeat;

  for (let step = 0; step < playerCount; step++) {
    const candidate = nextPlayers[candidateSeat];
    if (!candidate.eliminated) {
      const dir = candidate.currentDirection ?? 'vertical';
      const legal = getLegalPlacements(nextBoard, state.rules.gridSize, dir);
      if (legal.length > 0) {
        resolvedSeat = candidateSeat;
        break;
      }

      // Eliminate candidate because they are trapped
      nextPlayers[candidateSeat] = {
        ...candidate,
        eliminated: true,
        eliminatedAtTurn: state.turnNumber,
      };
      nextEliminatedOrder.push(candidate.id);
      events.push({
        type: 'burn',
        targetId: candidate.id,
        message: {
          ar: `تم إقصاء ${candidate.name} لعدم وجود مكان قانوني!`,
          en: `${candidate.name} is trapped and eliminated!`,
        },
      });

      const survivors = nextPlayers.filter((p) => !p.eliminated);
      if (survivors.length === 1) {
        nextPhase = 'finished';
        winnerIds = [survivors[0].id];
        resolvedSeat = survivors[0].seatIndex;
        events.push({
          type: 'win',
          actorId: survivors[0].id,
          message: {
            ar: `فاز ${survivors[0].name} بالمباراة!`,
            en: `${survivors[0].name} won the match!`,
          },
        });
        break;
      }
    }

    const prevSeat = candidateSeat;
    candidateSeat = (candidateSeat + 1) % playerCount;
    if (candidateSeat <= prevSeat) {
      nextRoundNumber += 1;
    }
  }

  const nextState: BeachTowelsState = {
    ...state,
    phase: nextPhase,
    players: nextPlayers,
    board: nextBoard,
    towels: [...state.towels, newTowel],
    lastTowelId: towelId,
    currentTurnSeat: resolvedSeat,
    roundNumber: nextRoundNumber,
    turnNumber: state.turnNumber + 1,
    winnerIds,
    eliminatedOrder: nextEliminatedOrder,
  };

  return { state: nextState, events };
}

export function handleBeachTowelsTimeout(state: BeachTowelsState): {
  state: BeachTowelsState;
  events: GameEngineEvent[];
} {
  if (state.phase === 'finished') {
    return { state, events: [] };
  }

  if (state.phase === 'choosing_directions') {
    const unchosen = state.players.find((p) => p.initialDirection === null);
    if (!unchosen) return { state, events: [] };
    const autoDir: TowelOrientation = unchosen.seatIndex % 2 === 0 ? 'vertical' : 'horizontal';
    const res = applyBeachTowelsAction(state, unchosen.id, {
      type: 'choose_direction',
      orientation: autoDir,
    });
    return { state: res.state, events: res.events };
  }

  const activePlayer = state.players[state.currentTurnSeat];
  if (!activePlayer || activePlayer.eliminated || !activePlayer.currentDirection) {
    return { state, events: [] };
  }

  const legal = getLegalPlacements(
    state.board,
    state.rules.gridSize,
    activePlayer.currentDirection
  );
  if (legal.length === 0) {
    return { state, events: [] };
  }

  const pick = legal[Math.floor(Math.random() * legal.length)];
  const res = applyBeachTowelsAction(state, activePlayer.id, {
    type: 'place_towel',
    row: pick.row,
    col: pick.col,
  });
  return { state: res.state, events: res.events };
}
