import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import { PLAYER_COLOR_PALETTE, getPlayerColorHex } from '../../types/platform.js';
import type {
  GridPoint,
  PaperSoccerAction,
  PaperSoccerBoardSize,
  PaperSoccerPlayer,
  PaperSoccerRules,
  PaperSoccerSegment,
  PaperSoccerState,
} from './types.js';

export const PAPER_SOCCER_MODES: GameModeOption[] = [
  {
    id: '2p_1v1',
    label: { ar: '1 ضد 1', en: '1v1' },
    description: {
      ar: 'مباراة ثنائية مباشرة على نفس الملعب',
      en: 'Head-to-head match on the grid pitch',
    },
    playerCount: 2,
    teamCount: 2,
    seatTeams: [0, 1],
  },
  {
    id: '4p_2v2',
    label: { ar: '2 ضد 2 (فرق)', en: '2v2 Teams' },
    description: {
      ar: 'فريقان بالتناوب (أ1 ← ب1 ← أ2 ← ب2) بنفس لون الفريق',
      en: 'Two teams alternating turns (A1 → B1 → A2 → B2) with shared team ink',
    },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
];

export function getDefaultPaperSoccerRules(): PaperSoccerRules {
  return {
    boardSize: '8x10',
    bounceOnWall: true,
    bounceOnCross: true,
    showHintsByDefault: true,
    turnTimerSeconds: 30,
    allowUndo: true,
  };
}

export function normalizePaperSoccerRules(raw: Record<string, unknown>): PaperSoccerRules {
  const def = getDefaultPaperSoccerRules();
  const rawSize = raw.boardSize;
  const boardSize: PaperSoccerBoardSize =
    rawSize === '8x10' || rawSize === '10x12' || rawSize === '12x14' ? rawSize : def.boardSize;

  const rawTimer = Number(raw.turnTimerSeconds);
  const turnTimerSeconds =
    Number.isFinite(rawTimer) && [0, 15, 30, 45, 60].includes(rawTimer)
      ? rawTimer
      : def.turnTimerSeconds;

  return {
    boardSize,
    bounceOnWall: typeof raw.bounceOnWall === 'boolean' ? raw.bounceOnWall : def.bounceOnWall,
    bounceOnCross: typeof raw.bounceOnCross === 'boolean' ? raw.bounceOnCross : def.bounceOnCross,
    showHintsByDefault:
      typeof raw.showHintsByDefault === 'boolean' ? raw.showHintsByDefault : def.showHintsByDefault,
    turnTimerSeconds,
    allowUndo: typeof raw.allowUndo === 'boolean' ? raw.allowUndo : def.allowUndo,
  };
}

export function parseBoardSize(boardSize: PaperSoccerBoardSize): { cols: number; rows: number } {
  switch (boardSize) {
    case '10x12':
      return { cols: 10, rows: 12 };
    case '12x14':
      return { cols: 12, rows: 14 };
    case '8x10':
    default:
      return { cols: 8, rows: 10 };
  }
}

export function pointKey(p: GridPoint): string {
  return `${p.x},${p.y}`;
}

export function segmentKey(a: GridPoint, b: GridPoint): string {
  const aFirst = a.x < b.x || (a.x === b.x && a.y <= b.y);
  const p1 = aFirst ? a : b;
  const p2 = aFirst ? b : a;
  return `${p1.x},${p1.y}-${p2.x},${p2.y}`;
}

export function isTopGoalNode(x: number, y: number, cols: number): boolean {
  const cx = cols / 2;
  const goalLeft = cx - 1;
  const goalRight = cx + 1;
  return (y === -1 && x >= goalLeft && x <= goalRight) || (y === 0 && x === cx);
}

export function isBottomGoalNode(x: number, y: number, cols: number, rows: number): boolean {
  const cx = cols / 2;
  const goalLeft = cx - 1;
  const goalRight = cx + 1;
  return (y === rows + 1 && x >= goalLeft && x <= goalRight) || (y === rows && x === cx);
}

export function isPitchOrGoalNode(x: number, y: number, cols: number, rows: number): boolean {
  if (x >= 0 && x <= cols && y >= 0 && y <= rows) return true;
  return isTopGoalNode(x, y, cols) || isBottomGoalNode(x, y, cols, rows);
}

export function isBoundaryWallSegment(
  a: GridPoint,
  b: GridPoint,
  cols: number,
  rows: number
): boolean {
  const cx = cols / 2;
  const goalLeft = cx - 1;
  const goalRight = cx + 1;

  // Top pitch edge (excluding the open goal mouth between goalLeft and goalRight)
  if (a.y === 0 && b.y === 0) {
    return Math.min(a.x, b.x) < goalLeft || Math.max(a.x, b.x) > goalRight;
  }
  // Bottom pitch edge (excluding the open goal mouth between goalLeft and goalRight)
  if (a.y === rows && b.y === rows) {
    return Math.min(a.x, b.x) < goalLeft || Math.max(a.x, b.x) > goalRight;
  }
  // Left wall
  if (a.x === 0 && b.x === 0) return true;
  // Right wall
  if (a.x === cols && b.x === cols) return true;

  return false;
}

export function isWallNode(x: number, y: number, cols: number, rows: number): boolean {
  return x === 0 || x === cols || y === 0 || y === rows;
}

export function getAvailableMoves(
  state: Pick<PaperSoccerState, 'ball' | 'cols' | 'rows' | 'segments'>,
  teamIndex: number
): GridPoint[] {
  const drawn = new Set(state.segments.map((s) => s.key));
  const moves: GridPoint[] = [];

  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      if (dx === 0 && dy === 0) continue;
      const nx = state.ball.x + dx;
      const ny = state.ball.y + dy;

      if (!isPitchOrGoalNode(nx, ny, state.cols, state.rows)) continue;

      // Own goal is forbidden
      if (teamIndex === 0 && isTopGoalNode(nx, ny, state.cols)) continue;
      if (teamIndex === 1 && isBottomGoalNode(nx, ny, state.cols, state.rows)) continue;

      // Cannot slide along the black boundary wall
      if (isBoundaryWallSegment(state.ball, { x: nx, y: ny }, state.cols, state.rows)) continue;

      // Cannot cross goal-pocket side walls from outside (or slide along goalpost walls)
      if (ny === -1 || ny === state.rows + 1 || state.ball.y === -1 || state.ball.y === state.rows + 1) {
        const cx = state.cols / 2;
        const goalLeft = cx - 1;
        const goalRight = cx + 1;
        const midX = (state.ball.x + nx) / 2;
        if (midX <= goalLeft || midX >= goalRight) continue;
      }

      // Cannot redraw an existing segment
      const key = segmentKey(state.ball, { x: nx, y: ny });
      if (drawn.has(key)) continue;

      moves.push({ x: nx, y: ny });
    }
  }

  return moves;
}

export function createPaperSoccerInitialState(params: {
  modeId: string;
  rules: PaperSoccerRules;
  players: Array<{
    id: string;
    name: string;
    avatar: string;
    seatIndex: number;
    teamIndex: number;
    color?: string;
  }>;
}): PaperSoccerState {
  const mode =
    PAPER_SOCCER_MODES.find((m) => m.id === params.modeId) ?? PAPER_SOCCER_MODES[0];
  const { cols, rows } = parseBoardSize(params.rules.boardSize);
  const sorted = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);

  const team0Lead = sorted.find((p) => p.teamIndex === 0);
  const team1Lead = sorted.find((p) => p.teamIndex === 1);

  const team0Color = getPlayerColorHex(team0Lead?.color, 0);
  let team1Color = getPlayerColorHex(team1Lead?.color, 1);
  if (team1Color.toLowerCase() === team0Color.toLowerCase()) {
    const fallback = PLAYER_COLOR_PALETTE.find(
      (c) => c.hex.toLowerCase() !== team0Color.toLowerCase()
    );
    team1Color = fallback ? fallback.hex : '#2563EB';
  }
  const teamColors: [string, string] = [team0Color, team1Color];

  const players: PaperSoccerPlayer[] = sorted.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    seatIndex: p.seatIndex,
    teamIndex: p.teamIndex,
    color: teamColors[p.teamIndex] ?? team0Color,
  }));

  const center: GridPoint = { x: cols / 2, y: rows / 2 };

  return {
    gameId: 'paper-soccer',
    modeId: mode.id,
    rules: params.rules,
    cols,
    rows,
    teamCount: mode.teamCount,
    teamColors,
    players,
    currentTurnSeat: 0,
    ball: center,
    segments: [],
    visitedNodes: [pointKey(center)],
    hasBonusMove: false,
    bonusReason: null,
    turnNumber: 1,
    moveCount: 0,
    phase: 'playing',
    winnerTeamIndex: null,
    winnerSeats: [],
    winReason: null,
    lastMove: null,
  };
}

export function applyPaperSoccerAction(
  state: PaperSoccerState,
  playerId: string,
  action: PaperSoccerAction
): {
  state: PaperSoccerState;
  events: GameEngineEvent[];
  error?: { ar: string; en: string };
} {
  if (state.phase !== 'playing') {
    return {
      state,
      events: [],
      error: { ar: 'المباراة انتهت بالفعل', en: 'The match has already finished' },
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

  if (action.type !== 'move' || !action.to) {
    return {
      state,
      events: [],
      error: { ar: 'حركة غير صالحة', en: 'Invalid action' },
    };
  }

  const to: GridPoint = { x: Math.round(action.to.x), y: Math.round(action.to.y) };
  const legalMoves = getAvailableMoves(state, activePlayer.teamIndex);
  const isLegal = legalMoves.some((m) => m.x === to.x && m.y === to.y);

  if (!isLegal) {
    return {
      state,
      events: [],
      error: {
        ar: 'لا يمكن الرسم إلى هذه النقطة',
        en: 'Cannot draw a line to that intersection',
      },
    };
  }

  const from = state.ball;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const key = segmentKey(from, to);
  const nextMoveCount = state.moveCount + 1;

  const newSegment: PaperSoccerSegment = {
    from,
    to,
    key,
    teamIndex: activePlayer.teamIndex,
    seatIndex: activePlayer.seatIndex,
    moveNumber: nextMoveCount,
  };

  const nextSegments = [...state.segments, newSegment];
  const visitedSet = new Set(state.visitedNodes);
  const toKey = pointKey(to);
  const hitVisitedNode = visitedSet.has(toKey);
  visitedSet.add(toKey);
  const nextVisitedNodes = Array.from(visitedSet);

  const events: GameEngineEvent[] = [];

  // 1. Check Goal Scored
  const scoredTop = isTopGoalNode(to.x, to.y, state.cols);
  const scoredBottom = isBottomGoalNode(to.x, to.y, state.cols, state.rows);

  if (scoredTop || scoredBottom) {
    const winnerTeamIndex = scoredTop ? 1 : 0;
    const winnerSeats = state.players
      .filter((p) => p.teamIndex === winnerTeamIndex)
      .map((p) => p.seatIndex);

    events.push({
      type: 'win',
      actorId: activePlayer.id,
      message: {
        ar: `هدف! ${activePlayer.name} سجل هدف الفوز!`,
        en: `GOAL! ${activePlayer.name} scored the winning goal!`,
      },
    });

    return {
      state: {
        ...state,
        ball: to,
        segments: nextSegments,
        visitedNodes: nextVisitedNodes,
        hasBonusMove: false,
        bonusReason: null,
        moveCount: nextMoveCount,
        phase: 'finished',
        winnerTeamIndex,
        winnerSeats,
        winReason: 'goal',
        lastMove: newSegment,
      },
      events,
    };
  }

  // 2. Determine Bonus Move (extra turn)
  let hitDiagonalCross = false;
  if (state.rules.bounceOnCross && Math.abs(dx) === 1 && Math.abs(dy) === 1) {
    const crossKey = segmentKey({ x: from.x, y: to.y }, { x: to.x, y: from.y });
    if (state.segments.some((s) => s.key === crossKey)) {
      hitDiagonalCross = true;
    }
  }

  const hitWallNode =
    state.rules.bounceOnWall && isWallNode(to.x, to.y, state.cols, state.rows);

  const bonusReason: 'node' | 'cross' | 'wall' | null = hitVisitedNode
    ? 'node'
    : hitDiagonalCross
      ? 'cross'
      : hitWallNode
        ? 'wall'
        : null;

  const hasBonusMove = bonusReason !== null;
  const nextTurnSeat = hasBonusMove
    ? state.currentTurnSeat
    : (state.currentTurnSeat + 1) % state.players.length;
  const nextTurnNumber = hasBonusMove ? state.turnNumber : state.turnNumber + 1;
  const nextPlayer = state.players[nextTurnSeat];

  // 3. Check if the next player is trapped (0 legal moves)
  const nextAvailable = getAvailableMoves(
    { ball: to, cols: state.cols, rows: state.rows, segments: nextSegments },
    nextPlayer.teamIndex
  );

  if (nextAvailable.length === 0) {
    const winnerTeamIndex = nextPlayer.teamIndex === 0 ? 1 : 0;
    const winnerSeats = state.players
      .filter((p) => p.teamIndex === winnerTeamIndex)
      .map((p) => p.seatIndex);

    events.push({
      type: 'win',
      actorId: activePlayer.id,
      message: {
        ar: `انتهت المساحات! ${nextPlayer.name} حوصر بلا أي حركة متاحة.`,
        en: `Trapped! ${nextPlayer.name} has no legal moves left.`,
      },
    });

    return {
      state: {
        ...state,
        ball: to,
        segments: nextSegments,
        visitedNodes: nextVisitedNodes,
        currentTurnSeat: nextTurnSeat,
        hasBonusMove: false,
        bonusReason: null,
        turnNumber: nextTurnNumber,
        moveCount: nextMoveCount,
        phase: 'finished',
        winnerTeamIndex,
        winnerSeats,
        winReason: 'trapped',
        lastMove: newSegment,
      },
      events,
    };
  }

  events.push({
    type: 'move',
    actorId: activePlayer.id,
    message: hasBonusMove
      ? {
          ar: `${activePlayer.name} حصل على حركة إضافية!`,
          en: `${activePlayer.name} earned a bonus move!`,
        }
      : {
          ar: `${activePlayer.name} رسم خطاً`,
          en: `${activePlayer.name} drew a line`,
        },
  });

  return {
    state: {
      ...state,
      ball: to,
      segments: nextSegments,
      visitedNodes: nextVisitedNodes,
      currentTurnSeat: nextTurnSeat,
      hasBonusMove,
      bonusReason,
      turnNumber: nextTurnNumber,
      moveCount: nextMoveCount,
      lastMove: newSegment,
    },
    events,
  };
}

export function handlePaperSoccerTimeout(state: PaperSoccerState): {
  state: PaperSoccerState;
  events: GameEngineEvent[];
} {
  if (state.phase !== 'playing') return { state, events: [] };
  const activePlayer = state.players[state.currentTurnSeat];
  if (!activePlayer) return { state, events: [] };

  const available = getAvailableMoves(state, activePlayer.teamIndex);
  if (available.length === 0) return { state, events: [] };

  const pick = available[Math.floor(Math.random() * available.length)];
  const res = applyPaperSoccerAction(state, activePlayer.id, { type: 'move', to: pick });
  return { state: res.state, events: res.events };
}
