import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import { PLAYER_COLOR_PALETTE, type LocalizedText } from '../../types/platform.js';
import type {
  QuoridorAction,
  QuoridorGoalEdge,
  QuoridorGridSize,
  QuoridorPlayer,
  QuoridorRules,
  QuoridorState,
  QuoridorWall,
  QuoridorWallOrientation,
} from './types.js';

export const QUORIDOR_MODES: GameModeOption[] = [
  {
    id: '2p_1v1',
    label: { ar: 'لاعبين (1 ضد 1)', en: '2 Players (1v1)' },
    description: {
      ar: 'المواجهة الكلاسيكية — 10 جدران لكل لاعب وسباق للضفة المقابلة',
      en: 'Classic head-to-head — 10 walls each, race to the opposite edge',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (فردي)', en: '4 Players (Free-for-All)' },
    description: {
      ar: 'كل لاعب في ضفة و5 جدران لكل لاعب — أول من يعبر يفوز',
      en: 'Four-way race from every edge with 5 walls each',
    },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '4p_2v2',
    label: { ar: '4 لاعبين (فرق 2 ضد 2)', en: '4 Players (2v2 Teams)' },
    description: {
      ar: 'كل فريق في ضفتين متقابلتين — تعاونوا بالجدران وافتحوا الطريق لخويكم',
      en: 'Teammates start opposite each other — coordinate walls to win together',
    },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
];

export function getDefaultQuoridorRules(): QuoridorRules {
  return {
    gridSize: 9,
    wallsPerPlayer: 'standard',
    allowDiagonalJump: true,
    teamWinCondition: 'first',
    confirmMoveOrWall: false,
    turnTimerSeconds: 30,
    allowUndo: true,
  };
}

export function normalizeQuoridorRules(raw: Record<string, unknown>): QuoridorRules {
  const def = getDefaultQuoridorRules();
  const gridRaw = Number(raw.gridSize);
  const gridSize: QuoridorGridSize = gridRaw === 7 || gridRaw === 9 || gridRaw === 11 ? gridRaw : def.gridSize;

  const wallsRaw = raw.wallsPerPlayer;
  const wallsNum = Number(wallsRaw);
  const wallsPerPlayer: QuoridorRules['wallsPerPlayer'] =
    wallsRaw === 'standard'
      ? 'standard'
      : wallsNum === 6 || wallsNum === 8 || wallsNum === 10 || wallsNum === 12
        ? wallsNum
        : def.wallsPerPlayer;

  const timerRaw = Number(raw.turnTimerSeconds);
  const turnTimerSeconds = [0, 15, 30, 45, 60, 90].includes(timerRaw) ? timerRaw : def.turnTimerSeconds;

  const teamWinCondition: QuoridorRules['teamWinCondition'] =
    raw.teamWinCondition === 'all' ? 'all' : 'first';

  return {
    gridSize,
    wallsPerPlayer,
    allowDiagonalJump:
      typeof raw.allowDiagonalJump === 'boolean' ? raw.allowDiagonalJump : def.allowDiagonalJump,
    teamWinCondition,
    confirmMoveOrWall:
      typeof raw.confirmMoveOrWall === 'boolean' ? raw.confirmMoveOrWall : def.confirmMoveOrWall,
    turnTimerSeconds,
    allowUndo: typeof raw.allowUndo === 'boolean' ? raw.allowUndo : def.allowUndo,
  };
}

function resolveInitialWalls(rules: QuoridorRules, playerCount: number): number {
  if (rules.wallsPerPlayer === 'standard') {
    return playerCount <= 2 ? 10 : 5;
  }
  return rules.wallsPerPlayer;
}

function getSeatStartAndGoal(
  seatIndex: number,
  playerCount: number,
  gridSize: number
): { row: number; col: number; goalEdge: QuoridorGoalEdge } {
  const mid = Math.floor(gridSize / 2);
  if (playerCount === 2) {
    if (seatIndex === 0) {
      return { row: gridSize - 1, col: mid, goalEdge: 'top' };
    }
    return { row: 0, col: mid, goalEdge: 'bottom' };
  }

  // 4-player clockwise: Bottom -> Left -> Top -> Right
  // So in 2v2 (seatTeams [0, 1, 0, 1]), teammates (0 & 2, 1 & 3) sit opposite each other!
  switch (seatIndex) {
    case 0:
      return { row: gridSize - 1, col: mid, goalEdge: 'top' };
    case 1:
      return { row: mid, col: 0, goalEdge: 'right' };
    case 2:
      return { row: 0, col: mid, goalEdge: 'bottom' };
    default:
      return { row: mid, col: gridSize - 1, goalEdge: 'left' };
  }
}

export function isGoalReached(row: number, col: number, goalEdge: QuoridorGoalEdge, gridSize: number): boolean {
  switch (goalEdge) {
    case 'top':
      return row === 0;
    case 'bottom':
      return row === gridSize - 1;
    case 'left':
      return col === 0;
    case 'right':
      return col === gridSize - 1;
  }
}

export function isBlockedByWall(
  walls: QuoridorWall[],
  r1: number,
  c1: number,
  r2: number,
  c2: number
): boolean {
  if (r2 === r1 + 1 && c2 === c1) {
    // Moving Down from (r1, c1) to (r1+1, c1)
    return walls.some((w) => w.orientation === 'H' && w.row === r1 && (w.col === c1 || w.col === c1 - 1));
  }
  if (r2 === r1 - 1 && c2 === c1) {
    // Moving Up from (r1, c1) to (r1-1, c1)
    return walls.some((w) => w.orientation === 'H' && w.row === r2 && (w.col === c2 || w.col === c2 - 1));
  }
  if (c2 === c1 + 1 && r2 === r1) {
    // Moving Right from (r1, c1) to (r1, c1+1)
    return walls.some((w) => w.orientation === 'V' && w.col === c1 && (w.row === r1 || w.row === r1 - 1));
  }
  if (c2 === c1 - 1 && r2 === r1) {
    // Moving Left from (r1, c1) to (r1, c1-1)
    return walls.some((w) => w.orientation === 'V' && w.col === c2 && (w.row === r2 || w.row === r2 - 1));
  }
  return false;
}

export function getShortestDistanceToGoal(
  gridSize: number,
  walls: QuoridorWall[],
  startRow: number,
  startCol: number,
  goalEdge: QuoridorGoalEdge
): number {
  if (isGoalReached(startRow, startCol, goalEdge, gridSize)) return 0;

  const visited = new Uint8Array(gridSize * gridSize);
  const queueR: number[] = [startRow];
  const queueC: number[] = [startCol];
  const queueD: number[] = [0];
  visited[startRow * gridSize + startCol] = 1;

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  let head = 0;
  while (head < queueR.length) {
    const r = queueR[head];
    const c = queueC[head];
    const d = queueD[head];
    head++;

    for (const [dr, dc] of dirs) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= gridSize || nc < 0 || nc >= gridSize) continue;
      const idx = nr * gridSize + nc;
      if (visited[idx]) continue;
      if (isBlockedByWall(walls, r, c, nr, nc)) continue;

      if (isGoalReached(nr, nc, goalEdge, gridSize)) {
        return d + 1;
      }
      visited[idx] = 1;
      queueR.push(nr);
      queueC.push(nc);
      queueD.push(d + 1);
    }
  }

  return Infinity;
}

export function hasPathToGoal(
  gridSize: number,
  walls: QuoridorWall[],
  startRow: number,
  startCol: number,
  goalEdge: QuoridorGoalEdge
): boolean {
  return getShortestDistanceToGoal(gridSize, walls, startRow, startCol, goalEdge) < Infinity;
}

export function getValidPawnMoves(
  state: QuoridorState,
  seatIndex: number
): Array<{ row: number; col: number }> {
  const player = state.players[seatIndex];
  if (!player || player.finished || state.phase !== 'playing') return [];

  const { gridSize, walls, players, rules } = state;
  const occupied = new Set<string>();
  for (const p of players) {
    if (!p.finished && p.seatIndex !== seatIndex) {
      occupied.add(`${p.row},${p.col}`);
    }
  }

  const moves: Array<{ row: number; col: number }> = [];
  const seen = new Set<string>();
  const addMove = (r: number, c: number) => {
    const key = `${r},${c}`;
    if (!seen.has(key)) {
      seen.add(key);
      moves.push({ row: r, col: c });
    }
  };

  const dirs = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];

  for (const [dr, dc] of dirs) {
    const nr = player.row + dr;
    const nc = player.col + dc;
    if (nr < 0 || nr >= gridSize || nc < 0 || nc >= gridSize) continue;
    if (isBlockedByWall(walls, player.row, player.col, nr, nc)) continue;

    if (!occupied.has(`${nr},${nc}`)) {
      addMove(nr, nc);
      continue;
    }

    // Adjacent cell has an opponent/teammate pawn: try straight jump first
    const jr = nr + dr;
    const jc = nc + dc;
    const straightInBounds = jr >= 0 && jr < gridSize && jc >= 0 && jc < gridSize;
    const straightClear =
      straightInBounds &&
      !isBlockedByWall(walls, nr, nc, jr, jc) &&
      !occupied.has(`${jr},${jc}`);

    if (straightClear) {
      addMove(jr, jc);
    } else if (rules.allowDiagonalJump) {
      // Straight jump blocked by wall, board edge, or another pawn -> allow diagonal jumps
      const perpDirs = [
        [dc, dr],
        [-dc, -dr],
      ];
      for (const [pdr, pdc] of perpDirs) {
        const diagR = nr + pdr;
        const diagC = nc + pdc;
        if (diagR < 0 || diagR >= gridSize || diagC < 0 || diagC >= gridSize) continue;
        if (isBlockedByWall(walls, nr, nc, diagR, diagC)) continue;
        if (!occupied.has(`${diagR},${diagC}`)) {
          addMove(diagR, diagC);
        }
      }
    }
  }

  return moves;
}

export function canPlaceWall(
  state: QuoridorState,
  seatIndex: number,
  row: number,
  col: number,
  orientation: QuoridorWallOrientation
): { ok: boolean; reason?: LocalizedText } {
  if (state.phase !== 'playing') {
    return { ok: false, reason: { ar: 'المباراة منتهية', en: 'Game is already finished' } };
  }
  const player = state.players[seatIndex];
  if (!player || player.finished) {
    return { ok: false, reason: { ar: 'اللاعب غير نشط', en: 'Player is not active' } };
  }
  if (player.wallsRemaining <= 0) {
    return { ok: false, reason: { ar: 'نفدت جدرانك المتبقية', en: 'No walls remaining' } };
  }

  const maxCoord = state.gridSize - 2;
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || row > maxCoord || col < 0 || col > maxCoord) {
    return { ok: false, reason: { ar: 'موقع الجدار خارج اللوحة', en: 'Wall position is out of bounds' } };
  }

  // Check overlap or crossing with existing walls
  for (const w of state.walls) {
    if (w.row === row && w.col === col) {
      return {
        ok: false,
        reason: { ar: 'يوجد جدار متقاطع أو مطابق في نفس المكان', en: 'A wall already occupies or crosses this spot' },
      };
    }
    if (orientation === 'H' && w.orientation === 'H' && w.row === row && Math.abs(w.col - col) === 1) {
      return {
        ok: false,
        reason: { ar: 'الجدار يتداخل مع جدار أفقي مجاور', en: 'Wall overlaps an adjacent horizontal wall' },
      };
    }
    if (orientation === 'V' && w.orientation === 'V' && w.col === col && Math.abs(w.row - row) === 1) {
      return {
        ok: false,
        reason: { ar: 'الجدار يتداخل مع جدار عمودي مجاور', en: 'Wall overlaps an adjacent vertical wall' },
      };
    }
  }

  // Check that every active player still has at least one valid path to their goal
  const nextWalls: QuoridorWall[] = [...state.walls, { row, col, orientation, ownerSeat: seatIndex }];
  for (const p of state.players) {
    if (p.finished) continue;
    if (!hasPathToGoal(state.gridSize, nextWalls, p.row, p.col, p.goalEdge)) {
      return {
        ok: false,
        reason: {
          ar: 'ممنوع إغلاق الطريق بالكامل أمام أي لاعب — يجب ترك ممر مفتوح',
          en: 'Cannot completely block any player from reaching their goal',
        },
      };
    }
  }

  return { ok: true };
}

function advanceTurn(players: QuoridorPlayer[], currentSeat: number): number {
  const count = players.length;
  for (let offset = 1; offset <= count; offset++) {
    const nextSeat = (currentSeat + offset) % count;
    if (!players[nextSeat].finished) {
      return nextSeat;
    }
  }
  return currentSeat;
}

export function createQuoridorInitialState(params: {
  modeId: string;
  rules: QuoridorRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
}): QuoridorState {
  const mode = QUORIDOR_MODES.find((m) => m.id === params.modeId) ?? QUORIDOR_MODES[0];
  const rules = normalizeQuoridorRules(params.rules as unknown as Record<string, unknown>);
  const sorted = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const initialWalls = resolveInitialWalls(rules, sorted.length);

  const resolveHex = (c?: string): string | undefined => {
    if (!c) return undefined;
    return PLAYER_COLOR_PALETTE.find((opt) => opt.id === c || opt.hex === c)?.hex ?? c;
  };

  // Ensure unique fallback colors if any player didn't pass one
  const usedColors = new Set<string>(
    sorted.map((p) => resolveHex(p.color)).filter((c): c is string => Boolean(c))
  );

  const players: QuoridorPlayer[] = sorted.map((p, idx) => {
    let color = resolveHex(p.color);
    if (!color) {
      const free = PLAYER_COLOR_PALETTE.find((opt) => !usedColors.has(opt.hex));
      color = free ? free.hex : PLAYER_COLOR_PALETTE[idx % PLAYER_COLOR_PALETTE.length].hex;
      usedColors.add(color);
    }
    const start = getSeatStartAndGoal(idx, sorted.length, rules.gridSize);
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: idx,
      teamIndex: mode.seatTeams[idx] ?? idx,
      color,
      row: start.row,
      col: start.col,
      goalEdge: start.goalEdge,
      wallsRemaining: initialWalls,
      finished: false,
    };
  });

  return {
    modeId: mode.id,
    teamCount: mode.teamCount,
    gridSize: rules.gridSize,
    rules,
    phase: 'playing',
    players,
    walls: [],
    currentTurnSeat: 0,
    turnNumber: 1,
    winnerSeats: [],
    winnerTeamIndex: null,
    lastAction: null,
    actionLog: [
      {
        ar: `بدأت لعبة الحواجز (${rules.gridSize}×${rules.gridSize}) — ${initialWalls} جدران لكل لاعب`,
        en: `Al-Hawajez started (${rules.gridSize}×${rules.gridSize}) — ${initialWalls} walls per player`,
      },
    ],
  };
}

export function applyQuoridorAction(
  state: QuoridorState,
  playerId: string,
  action: QuoridorAction
): { state: QuoridorState; events: GameEngineEvent[]; error?: LocalizedText } {
  if (state.phase === 'finished') {
    return {
      state,
      events: [],
      error: { ar: 'انتهت المباراة بالفعل', en: 'Game has already finished' },
    };
  }

  const currentPlayer = state.players[state.currentTurnSeat];
  if (!currentPlayer || currentPlayer.id !== playerId) {
    return {
      state,
      events: [],
      error: { ar: 'ليس دورك الآن', en: 'Not your turn' },
    };
  }

  if (action.type === 'move_pawn') {
    const validMoves = getValidPawnMoves(state, currentPlayer.seatIndex);
    const isValid = validMoves.some((m) => m.row === action.row && m.col === action.col);
    if (!isValid) {
      return {
        state,
        events: [],
        error: { ar: 'حركة غير صالحة للجندي', en: 'Invalid pawn move' },
      };
    }

    const reachedGoal = isGoalReached(action.row, action.col, currentPlayer.goalEdge, state.gridSize);
    const nextPlayers = state.players.map((p, idx) =>
      idx === currentPlayer.seatIndex
        ? { ...p, row: action.row, col: action.col, finished: reachedGoal }
        : p
    );

    const events: GameEngineEvent[] = [];
    let nextPhase: 'playing' | 'finished' = 'playing';
    let winnerSeats: number[] = [];
    let winnerTeamIndex: number | null = null;
    const logMsg: LocalizedText = reachedGoal
      ? {
          ar: `${currentPlayer.name} وصل إلى الضفة المقابلة!`,
          en: `${currentPlayer.name} reached the opposite edge!`,
        }
      : {
          ar: `${currentPlayer.name} حرّك جنديه`,
          en: `${currentPlayer.name} moved their pawn`,
        };

    if (reachedGoal) {
      if (state.teamCount > 0 && state.rules.teamWinCondition === 'all') {
        const teamAllFinished = nextPlayers
          .filter((p) => p.teamIndex === currentPlayer.teamIndex)
          .every((p) => p.finished);
        if (teamAllFinished) {
          nextPhase = 'finished';
          winnerTeamIndex = currentPlayer.teamIndex;
          winnerSeats = nextPlayers
            .filter((p) => p.teamIndex === currentPlayer.teamIndex)
            .map((p) => p.seatIndex);
        }
      } else if (state.teamCount > 0) {
        nextPhase = 'finished';
        winnerTeamIndex = currentPlayer.teamIndex;
        winnerSeats = nextPlayers
          .filter((p) => p.teamIndex === currentPlayer.teamIndex)
          .map((p) => p.seatIndex);
      } else {
        nextPhase = 'finished';
        winnerSeats = [currentPlayer.seatIndex];
      }
    }

    if (nextPhase === 'finished') {
      events.push({
        type: 'win',
        actorId: currentPlayer.id,
        message: logMsg,
      });
    } else {
      events.push({
        type: reachedGoal ? 'safe' : 'move',
        actorId: currentPlayer.id,
        message: logMsg,
      });
    }

    const nextTurnSeat =
      nextPhase === 'finished'
        ? state.currentTurnSeat
        : advanceTurn(nextPlayers, state.currentTurnSeat);

    return {
      state: {
        ...state,
        phase: nextPhase,
        players: nextPlayers,
        currentTurnSeat: nextTurnSeat,
        turnNumber: state.turnNumber + 1,
        winnerSeats,
        winnerTeamIndex,
        lastAction: {
          type: 'move',
          seatIndex: currentPlayer.seatIndex,
          row: action.row,
          col: action.col,
        },
        actionLog: [...state.actionLog.slice(-11), logMsg],
      },
      events,
    };
  }

  if (action.type === 'place_wall') {
    const check = canPlaceWall(
      state,
      currentPlayer.seatIndex,
      action.row,
      action.col,
      action.orientation
    );
    if (!check.ok) {
      return {
        state,
        events: [],
        error: check.reason,
      };
    }

    const nextWalls: QuoridorWall[] = [
      ...state.walls,
      {
        row: action.row,
        col: action.col,
        orientation: action.orientation,
        ownerSeat: currentPlayer.seatIndex,
      },
    ];
    const nextPlayers = state.players.map((p, idx) =>
      idx === currentPlayer.seatIndex ? { ...p, wallsRemaining: p.wallsRemaining - 1 } : p
    );
    const nextTurnSeat = advanceTurn(nextPlayers, state.currentTurnSeat);

    const logMsg: LocalizedText = {
      ar: `${currentPlayer.name} وضع جداراً (${action.orientation === 'H' ? 'أفقي' : 'عمودي'})`,
      en: `${currentPlayer.name} placed a ${action.orientation === 'H' ? 'horizontal' : 'vertical'} wall`,
    };

    return {
      state: {
        ...state,
        players: nextPlayers,
        walls: nextWalls,
        currentTurnSeat: nextTurnSeat,
        turnNumber: state.turnNumber + 1,
        lastAction: {
          type: 'wall',
          seatIndex: currentPlayer.seatIndex,
          row: action.row,
          col: action.col,
          orientation: action.orientation,
        },
        actionLog: [...state.actionLog.slice(-11), logMsg],
      },
      events: [
        {
          type: 'safe',
          actorId: currentPlayer.id,
          message: logMsg,
        },
      ],
    };
  }

  return {
    state,
    events: [],
    error: { ar: 'أمر غير معروف', en: 'Unknown action' },
  };
}

export function handleQuoridorTimeout(state: QuoridorState): {
  state: QuoridorState;
  events: GameEngineEvent[];
} {
  if (state.phase !== 'playing') return { state, events: [] };
  const player = state.players[state.currentTurnSeat];
  if (!player || player.finished) return { state, events: [] };

  const validMoves = getValidPawnMoves(state, player.seatIndex);
  if (validMoves.length === 0) return { state, events: [] };

  // Pick the valid move that brings the pawn closest to its goal edge
  let bestMove = validMoves[0];
  let bestDist = Infinity;

  for (const m of validMoves) {
    const dist = getShortestDistanceToGoal(
      state.gridSize,
      state.walls,
      m.row,
      m.col,
      player.goalEdge
    );
    if (dist < bestDist) {
      bestDist = dist;
      bestMove = m;
    }
  }

  const res = applyQuoridorAction(state, player.id, {
    type: 'move_pawn',
    row: bestMove.row,
    col: bestMove.col,
  });
  return { state: res.state, events: res.events };
}
