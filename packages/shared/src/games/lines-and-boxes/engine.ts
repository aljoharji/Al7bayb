import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import type {
  EdgeOrientation,
  LinesAndBoxesAction,
  LinesAndBoxesGridSize,
  LinesAndBoxesPlayer,
  LinesAndBoxesRules,
  LinesAndBoxesState,
} from './types.js';

export const LINES_AND_BOXES_MODES: GameModeOption[] = [
  {
    id: '2p_1v1',
    label: { ar: '1 ضد 1', en: '1v1 Duel' },
    description: { ar: 'مواجهة ثنائية كلاسيكية', en: 'Classic 2-player duel' },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '4p_2v2',
    label: { ar: '2 ضد 2 (فرق)', en: '2v2 Teams' },
    description: { ar: 'فريقان — نقاط المربعات تُحسب للفريق', en: '2 teams — claimed boxes count toward team score' },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين (فردي)', en: '3 Players FFA' },
    description: { ar: 'كل لاعب لحاله — الأكثر مربعات يفوز', en: 'Free-for-all — most squares wins' },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (فردي)', en: '4 Players FFA' },
    description: { ar: 'أربعة لاعبين كل واحد لحاله', en: '4-player free-for-all' },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
];

export function getDefaultLinesAndBoxesRules(): LinesAndBoxesRules {
  return {
    gridSize: 3,
    extraTurnOnBox: true,
    turnTimerSeconds: 30,
    allowUndo: true,
    confirmLineTap: false,
  };
}

export function normalizeLinesAndBoxesRules(raw: Record<string, unknown>): LinesAndBoxesRules {
  const def = getDefaultLinesAndBoxesRules();
  const rawGrid = Number(raw.gridSize);
  const gridSize: LinesAndBoxesGridSize =
    rawGrid === 3 || rawGrid === 4 || rawGrid === 5 || rawGrid === 6 ? rawGrid : def.gridSize;

  const rawTimer = Number(raw.turnTimerSeconds);
  const turnTimerSeconds: 0 | 15 | 30 | 45 | 60 =
    rawTimer === 0 || rawTimer === 15 || rawTimer === 30 || rawTimer === 45 || rawTimer === 60
      ? rawTimer
      : def.turnTimerSeconds;

  return {
    gridSize,
    extraTurnOnBox: typeof raw.extraTurnOnBox === 'boolean' ? raw.extraTurnOnBox : def.extraTurnOnBox,
    turnTimerSeconds,
    allowUndo: typeof raw.allowUndo === 'boolean' ? raw.allowUndo : def.allowUndo,
    confirmLineTap: typeof raw.confirmLineTap === 'boolean' ? raw.confirmLineTap : def.confirmLineTap,
  };
}

export function createLinesAndBoxesInitialState(params: {
  modeId: string;
  rules: LinesAndBoxesRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number }>;
}): LinesAndBoxesState {
  const mode = LINES_AND_BOXES_MODES.find((m) => m.id === params.modeId) ?? LINES_AND_BOXES_MODES[0];
  const rules = normalizeLinesAndBoxesRules(params.rules as unknown as Record<string, unknown>);
  const gridSize = rules.gridSize;

  const sortedPlayers = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const players: LinesAndBoxesPlayer[] = sortedPlayers.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    seatIndex: idx,
    teamIndex: mode.seatTeams[idx] ?? idx,
    score: 0,
  }));

  return {
    gameId: 'lines-and-boxes',
    modeId: mode.id,
    teamCount: mode.teamCount,
    rules,
    gridSize,
    players,
    currentTurnSeat: 0,
    turnNumber: 1,
    phase: 'playing',
    hEdges: Array((gridSize + 1) * gridSize).fill(null),
    vEdges: Array(gridSize * (gridSize + 1)).fill(null),
    boxes: Array(gridSize * gridSize).fill(null),
    lastMove: null,
    winnerSeats: [],
    winnerTeamIndex: null,
    isTie: false,
    moveLog: [],
  };
}

function isBoxComplete(
  gridSize: number,
  hEdges: (number | null)[],
  vEdges: (number | null)[],
  boxRow: number,
  boxCol: number
): boolean {
  const top = hEdges[boxRow * gridSize + boxCol] !== null;
  const bottom = hEdges[(boxRow + 1) * gridSize + boxCol] !== null;
  const left = vEdges[boxRow * (gridSize + 1) + boxCol] !== null;
  const right = vEdges[boxRow * (gridSize + 1) + (boxCol + 1)] !== null;
  return top && bottom && left && right;
}

export function applyLinesAndBoxesAction(
  state: LinesAndBoxesState,
  playerId: string,
  action: LinesAndBoxesAction
): { state: LinesAndBoxesState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  if (state.phase !== 'playing') {
    return {
      state,
      events: [],
      error: { ar: 'انتهت اللعبة بالفعل', en: 'The game has already finished' },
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

  if (!action || action.type !== 'draw_line') {
    return {
      state,
      events: [],
      error: { ar: 'حركة غير صالحة', en: 'Invalid action' },
    };
  }

  const { orientation, row, col } = action;
  const n = state.gridSize;

  if (orientation !== 'h' && orientation !== 'v') {
    return {
      state,
      events: [],
      error: { ar: 'اتجاه الخط غير صالح', en: 'Invalid edge orientation' },
    };
  }

  if (!Number.isInteger(row) || !Number.isInteger(col)) {
    return {
      state,
      events: [],
      error: { ar: 'إحداثيات الخط غير صالحة', en: 'Invalid edge coordinates' },
    };
  }

  const hEdges = [...state.hEdges];
  const vEdges = [...state.vEdges];
  const boxes = [...state.boxes];
  const players = state.players.map((p) => ({ ...p }));

  if (orientation === 'h') {
    if (row < 0 || row > n || col < 0 || col >= n) {
      return {
        state,
        events: [],
        error: { ar: 'الخط خارج حدود اللوحة', en: 'Edge out of bounds' },
      };
    }
    const idx = row * n + col;
    if (hEdges[idx] !== null) {
      return {
        state,
        events: [],
        error: { ar: 'هذا الخط مرسوم مسبقاً', en: 'This line is already drawn' },
      };
    }
    hEdges[idx] = activePlayer.seatIndex;
  } else {
    if (row < 0 || row >= n || col < 0 || col > n) {
      return {
        state,
        events: [],
        error: { ar: 'الخط خارج حدود اللوحة', en: 'Edge out of bounds' },
      };
    }
    const idx = row * (n + 1) + col;
    if (vEdges[idx] !== null) {
      return {
        state,
        events: [],
        error: { ar: 'هذا الخط مرسوم مسبقاً', en: 'This line is already drawn' },
      };
    }
    vEdges[idx] = activePlayer.seatIndex;
  }

  // Check candidate adjacent boxes
  const candidates: Array<[number, number]> = [];
  if (orientation === 'h') {
    if (row > 0) candidates.push([row - 1, col]);
    if (row < n) candidates.push([row, col]);
  } else {
    if (col > 0) candidates.push([row, col - 1]);
    if (col < n) candidates.push([row, col]);
  }

  const boxesClaimed: number[] = [];
  for (const [br, bc] of candidates) {
    const boxIdx = br * n + bc;
    if (boxes[boxIdx] === null && isBoxComplete(n, hEdges, vEdges, br, bc)) {
      boxes[boxIdx] = activePlayer.seatIndex;
      boxesClaimed.push(boxIdx);
      players[activePlayer.seatIndex].score += 1;
    }
  }

  const events: GameEngineEvent[] = [
    {
      type: boxesClaimed.length > 0 ? 'safe' : 'move',
      actorId: activePlayer.id,
      message:
        boxesClaimed.length > 0
          ? {
              ar: `${activePlayer.name} سكّر ${boxesClaimed.length === 1 ? 'مربعاً' : `${boxesClaimed.length} مربعات`}!`,
              en: `${activePlayer.name} closed ${boxesClaimed.length} ${boxesClaimed.length === 1 ? 'box' : 'boxes'}!`,
            }
          : {
              ar: `${activePlayer.name} رسم خطاً`,
              en: `${activePlayer.name} drew a line`,
            },
    },
  ];

  const allClaimed = boxes.every((b) => b !== null);
  let phase: 'playing' | 'finished' = 'playing';
  let currentTurnSeat = state.currentTurnSeat;
  let winnerSeats: number[] = [];
  let winnerTeamIndex: number | null = null;
  let isTie = false;

  if (allClaimed) {
    phase = 'finished';

    if (state.teamCount > 0) {
      const teamScores = new Map<number, number>();
      for (const p of players) {
        teamScores.set(p.teamIndex, (teamScores.get(p.teamIndex) ?? 0) + p.score);
      }
      const maxTeamScore = Math.max(...teamScores.values());
      const topTeams = Array.from(teamScores.entries())
        .filter(([, s]) => s === maxTeamScore)
        .map(([tIdx]) => tIdx);

      if (topTeams.length > 1) {
        isTie = true;
        winnerTeamIndex = null;
        winnerSeats = players.filter((p) => topTeams.includes(p.teamIndex)).map((p) => p.seatIndex);
      } else {
        winnerTeamIndex = topTeams[0];
        winnerSeats = players.filter((p) => p.teamIndex === winnerTeamIndex).map((p) => p.seatIndex);
      }
    } else {
      const maxScore = Math.max(...players.map((p) => p.score));
      const winners = players.filter((p) => p.score === maxScore);
      isTie = winners.length > 1;
      winnerSeats = winners.map((p) => p.seatIndex);
    }

    events.push({
      type: 'win',
      actorId: isTie ? undefined : players[winnerSeats[0]]?.id,
      message: isTie
        ? { ar: 'انتهت اللعبة بالتعادل المشترك!', en: 'The game ended in a shared tie!' }
        : state.teamCount > 0 && winnerTeamIndex !== null
          ? {
              ar: `فاز الفريق ${winnerTeamIndex + 1}!`,
              en: `Team ${winnerTeamIndex + 1} wins!`,
            }
          : {
              ar: `فاز ${players[winnerSeats[0]]?.name}!`,
              en: `${players[winnerSeats[0]]?.name} wins!`,
            },
    });
  } else {
    if (boxesClaimed.length > 0 && state.rules.extraTurnOnBox) {
      currentTurnSeat = activePlayer.seatIndex;
    } else {
      currentTurnSeat = (activePlayer.seatIndex + 1) % players.length;
    }
  }

  const logEntry = {
    id: `lb_${state.turnNumber}_${Date.now()}`,
    seatIndex: activePlayer.seatIndex,
    text: events[0].message,
  };

  const nextState: LinesAndBoxesState = {
    ...state,
    players,
    currentTurnSeat,
    turnNumber: state.turnNumber + 1,
    phase,
    hEdges,
    vEdges,
    boxes,
    lastMove: {
      orientation,
      row,
      col,
      seatIndex: activePlayer.seatIndex,
      boxesClaimed,
    },
    winnerSeats,
    winnerTeamIndex,
    isTie,
    moveLog: [logEntry, ...state.moveLog].slice(0, 20),
  };

  return { state: nextState, events };
}

export function getAvailableEdges(
  state: LinesAndBoxesState
): Array<{ orientation: EdgeOrientation; row: number; col: number }> {
  const n = state.gridSize;
  const available: Array<{ orientation: EdgeOrientation; row: number; col: number }> = [];

  for (let r = 0; r <= n; r++) {
    for (let c = 0; c < n; c++) {
      if (state.hEdges[r * n + c] === null) {
        available.push({ orientation: 'h', row: r, col: c });
      }
    }
  }
  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n; c++) {
      if (state.vEdges[r * (n + 1) + c] === null) {
        available.push({ orientation: 'v', row: r, col: c });
      }
    }
  }
  return available;
}

export function handleLinesAndBoxesTimeout(state: LinesAndBoxesState): {
  state: LinesAndBoxesState;
  events: GameEngineEvent[];
} {
  if (state.phase !== 'playing') return { state, events: [] };
  const available = getAvailableEdges(state);
  if (available.length === 0) return { state, events: [] };
  const activePlayer = state.players[state.currentTurnSeat];
  if (!activePlayer) return { state, events: [] };

  const chosen = available[Math.floor(Math.random() * available.length)];
  const res = applyLinesAndBoxesAction(state, activePlayer.id, {
    type: 'draw_line',
    orientation: chosen.orientation,
    row: chosen.row,
    col: chosen.col,
  });

  return { state: res.state, events: res.events };
}
