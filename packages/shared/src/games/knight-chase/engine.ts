import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import { PLAYER_COLOR_PALETTE, type LocalizedText } from '../../types/platform.js';
import type {
  CellMark,
  KnightChaseAction,
  KnightChasePlayer,
  KnightChaseRules,
  KnightChaseState,
  TeammateJumpMode,
} from './types.js';

export const KNIGHT_CHASE_MODES: GameModeOption[] = [
  {
    id: '2p_1v1',
    label: { ar: 'لاعب ضد لاعب (1v1)', en: '1v1 Duel' },
    description: {
      ar: 'مطاردة كلاسيكية بين لاعبين على الشبكة',
      en: 'Classic 2-player knight chase duel',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (فردي)', en: '4 Players (FFA)' },
    description: {
      ar: 'كل لاعب لوحده — أول من يصيد خصماً أو آخر من يصمد يفوز',
      en: 'Every player for themselves — first catch or last standing wins',
    },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '4p_2v2',
    label: { ar: 'فرق (2 ضد 2)', en: '2v2 Teams' },
    description: {
      ar: 'فريقان — تستمر المطاردة حتى ينهزم لاعبا الفريق المنافس',
      en: 'Two teams — chase continues until both opponents are defeated',
    },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
];

export const KNIGHT_OFFSETS: ReadonlyArray<readonly [number, number]> = [
  [-2, -1],
  [-2, 1],
  [-1, -2],
  [-1, 2],
  [1, -2],
  [1, 2],
  [2, -1],
  [2, 1],
];

export function getDefaultKnightChaseRules(): KnightChaseRules {
  return {
    gridSize: 7,
    turnTimerSeconds: 20,
    bestOfRounds: 1,
    showMoveHints: true,
    showTrailNumbers: true,
    teammateJumpMode: 'blocked',
    allowTeamOldSquares: false,
    allowUndo: true,
  };
}

export function normalizeKnightChaseRules(raw: Record<string, unknown>): KnightChaseRules {
  const def = getDefaultKnightChaseRules();
  const gridRaw = Number(raw.gridSize);
  const gridSize: 6 | 7 | 8 | 9 =
    gridRaw === 6 || gridRaw === 7 || gridRaw === 8 || gridRaw === 9 ? gridRaw : def.gridSize;

  const timerRaw = Number(raw.turnTimerSeconds);
  const turnTimerSeconds: 0 | 10 | 15 | 20 | 30 | 45 =
    timerRaw === 0 ||
    timerRaw === 10 ||
    timerRaw === 15 ||
    timerRaw === 20 ||
    timerRaw === 30 ||
    timerRaw === 45
      ? timerRaw
      : def.turnTimerSeconds;

  const roundsRaw = Number(raw.bestOfRounds);
  const bestOfRounds: 1 | 3 | 5 =
    roundsRaw === 1 || roundsRaw === 3 || roundsRaw === 5 ? roundsRaw : def.bestOfRounds;

  const tJumpRaw = raw.teammateJumpMode;
  const teammateJumpMode: TeammateJumpMode =
    tJumpRaw === 'blocked' || tJumpRaw === 'friendly_fire' || tJumpRaw === 'swap'
      ? tJumpRaw
      : def.teammateJumpMode;

  return {
    gridSize,
    turnTimerSeconds,
    bestOfRounds,
    showMoveHints: typeof raw.showMoveHints === 'boolean' ? raw.showMoveHints : def.showMoveHints,
    showTrailNumbers:
      typeof raw.showTrailNumbers === 'boolean' ? raw.showTrailNumbers : def.showTrailNumbers,
    teammateJumpMode,
    allowTeamOldSquares:
      typeof raw.allowTeamOldSquares === 'boolean'
        ? raw.allowTeamOldSquares
        : def.allowTeamOldSquares,
    allowUndo: typeof raw.allowUndo === 'boolean' ? raw.allowUndo : def.allowUndo,
  };
}

function getStartingCorners(
  playerCount: number,
  gridSize: number
): Array<{ row: number; col: number }> {
  const last = gridSize - 1;
  if (playerCount === 2) {
    return [
      { row: 0, col: 0 },
      { row: last, col: last },
    ];
  }
  // 4 players: Seat 0 (TL), Seat 1 (TR), Seat 2 (BR), Seat 3 (BL)
  // In 2v2 (seatTeams: [0, 1, 0, 1]), Team 0 is at TL & BR, Team 1 is at TR & BL
  return [
    { row: 0, col: 0 },
    { row: 0, col: last },
    { row: last, col: last },
    { row: last, col: 0 },
  ];
}

function setupRoundBoardAndPlayers(
  players: KnightChasePlayer[],
  gridSize: number
): { board: (CellMark | null)[][]; players: KnightChasePlayer[] } {
  const board: (CellMark | null)[][] = Array.from({ length: gridSize }, () =>
    Array.from({ length: gridSize }, () => null)
  );
  const corners = getStartingCorners(players.length, gridSize);

  const nextPlayers = players.map((p, idx) => {
    const start = corners[idx] ?? { row: 0, col: 0 };
    board[start.row][start.col] = {
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      color: p.color,
      stepNumber: 0,
    };
    return {
      ...p,
      row: start.row,
      col: start.col,
      alive: true,
      eliminatedReason: undefined,
      moveCount: 0,
    };
  });

  return { board, players: nextPlayers };
}

export function createKnightChaseInitialState(params: {
  modeId: string;
  rules: KnightChaseRules;
  players: Array<{
    id: string;
    name: string;
    avatar: string;
    seatIndex: number;
    teamIndex: number;
    color?: string;
  }>;
}): KnightChaseState {
  const mode = KNIGHT_CHASE_MODES.find((m) => m.id === params.modeId) ?? KNIGHT_CHASE_MODES[0];
  const rules = normalizeKnightChaseRules(params.rules as unknown as Record<string, unknown>);
  const sorted = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);

  const basePlayers: KnightChasePlayer[] = sorted.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    seatIndex: idx,
    teamIndex: mode.seatTeams[idx] ?? idx,
    color: p.color ?? PLAYER_COLOR_PALETTE[idx % PLAYER_COLOR_PALETTE.length].id,
    row: 0,
    col: 0,
    alive: true,
    moveCount: 0,
    captures: 0,
    roundWins: 0,
  }));

  const { board, players } = setupRoundBoardAndPlayers(basePlayers, rules.gridSize);

  return {
    gameId: 'knight-chase',
    modeId: mode.id,
    teamCount: mode.teamCount,
    rules,
    phase: 'playing',
    roundNumber: 1,
    board,
    players,
    teamRoundWins: mode.teamCount > 0 ? Array.from({ length: mode.teamCount }, () => 0) : [],
    currentTurnSeat: 0,
    turnNumber: 1,
    lastMove: null,
    moveHistory: [],
    roundWinnerSeats: [],
    roundWinnerTeamIndex: null,
    roundWinReason: null,
    winnerSeats: [],
    winnerTeamIndex: null,
  };
}

export function getLegalMovesForSeat(
  state: KnightChaseState,
  seatIndex: number
): Array<{ row: number; col: number; kind: 'empty' | 'capture' | 'teammate' | 'team_old' }> {
  const player = state.players[seatIndex];
  if (!player || !player.alive) return [];

  const { gridSize, teammateJumpMode, allowTeamOldSquares } = state.rules;
  const isTeams = state.teamCount > 0;
  const moves: Array<{ row: number; col: number; kind: 'empty' | 'capture' | 'teammate' | 'team_old' }> = [];

  for (const [dr, dc] of KNIGHT_OFFSETS) {
    const nr = player.row + dr;
    const nc = player.col + dc;
    if (nr < 0 || nr >= gridSize || nc < 0 || nc >= gridSize) continue;

    // Check if an alive player is currently standing on (nr, nc)
    const occupant = state.players.find(
      (p) => p.alive && p.seatIndex !== seatIndex && p.row === nr && p.col === nc
    );

    if (occupant) {
      const isTeammate = isTeams && occupant.teamIndex === player.teamIndex;
      if (!isTeammate) {
        moves.push({ row: nr, col: nc, kind: 'capture' });
      } else if (teammateJumpMode !== 'blocked') {
        moves.push({ row: nr, col: nc, kind: 'teammate' });
      }
      continue;
    }

    const mark = state.board[nr][nc];
    if (!mark) {
      moves.push({ row: nr, col: nc, kind: 'empty' });
    } else if (isTeams && allowTeamOldSquares && mark.teamIndex === player.teamIndex) {
      moves.push({ row: nr, col: nc, kind: 'team_old' });
    }
  }

  return moves;
}

function finalizeRoundWin(
  state: KnightChaseState,
  winnerSeats: number[],
  winnerTeamIndex: number | null,
  reason: LocalizedText,
  events: GameEngineEvent[]
): KnightChaseState {
  const winsNeeded = Math.ceil(state.rules.bestOfRounds / 2);
  const nextPlayers = state.players.map((p) =>
    winnerSeats.includes(p.seatIndex) ? { ...p, roundWins: p.roundWins + 1 } : p
  );
  const nextTeamWins = [...state.teamRoundWins];
  if (winnerTeamIndex !== null && nextTeamWins[winnerTeamIndex] !== undefined) {
    nextTeamWins[winnerTeamIndex] += 1;
  }

  const matchWon =
    winnerTeamIndex !== null
      ? nextTeamWins[winnerTeamIndex] >= winsNeeded
      : nextPlayers.some((p) => winnerSeats.includes(p.seatIndex) && p.roundWins >= winsNeeded);

  const primaryWinner = nextPlayers[winnerSeats[0]];
  events.push({
    type: 'win',
    actorId: primaryWinner?.id,
    message: reason,
  });

  if (matchWon) {
    return {
      ...state,
      phase: 'finished',
      players: nextPlayers,
      teamRoundWins: nextTeamWins,
      roundWinnerSeats: winnerSeats,
      roundWinnerTeamIndex: winnerTeamIndex,
      roundWinReason: reason,
      winnerSeats,
      winnerTeamIndex,
    };
  }

  return {
    ...state,
    phase: 'round_over',
    players: nextPlayers,
    teamRoundWins: nextTeamWins,
    roundWinnerSeats: winnerSeats,
    roundWinnerTeamIndex: winnerTeamIndex,
    roundWinReason: reason,
  };
}

function checkSurvivorVictory(state: KnightChaseState): {
  winnerSeats: number[];
  winnerTeamIndex: number | null;
} | null {
  const alivePlayers = state.players.filter((p) => p.alive);
  if (state.teamCount > 0) {
    const aliveTeams = Array.from(new Set(alivePlayers.map((p) => p.teamIndex)));
    if (aliveTeams.length === 1) {
      const winTeam = aliveTeams[0];
      const seats = state.players.filter((p) => p.teamIndex === winTeam).map((p) => p.seatIndex);
      return { winnerSeats: seats, winnerTeamIndex: winTeam };
    }
    return null;
  }
  if (alivePlayers.length === 1) {
    return { winnerSeats: [alivePlayers[0].seatIndex], winnerTeamIndex: null };
  }
  return null;
}

function advanceTurnOrEliminateTrapped(
  state: KnightChaseState,
  fromSeat: number,
  events: GameEngineEvent[]
): KnightChaseState {
  const n = state.players.length;
  let working = state;

  for (let offset = 1; offset <= n; offset++) {
    const candidateSeat = (fromSeat + offset) % n;
    const candidate = working.players[candidateSeat];
    if (!candidate || !candidate.alive) continue;

    const legal = getLegalMovesForSeat(working, candidateSeat);
    if (legal.length > 0) {
      return {
        ...working,
        currentTurnSeat: candidateSeat,
        turnNumber: working.turnNumber + 1,
      };
    }

    // Candidate has 0 legal L-moves -> trapped and eliminated!
    working = {
      ...working,
      players: working.players.map((p) =>
        p.seatIndex === candidateSeat ? { ...p, alive: false, eliminatedReason: 'trapped' } : p
      ),
    };
    events.push({
      type: 'burn',
      actorId: candidate.id,
      message: {
        ar: `${candidate.name} انحصر بدون أي حركة متاحة وخرج من الجولة!`,
        en: `${candidate.name} has no legal L-moves left and is eliminated!`,
      },
    });

    const survivor = checkSurvivorVictory(working);
    if (survivor) {
      const winNames = survivor.winnerSeats.map((s) => working.players[s]?.name).join(' & ');
      return finalizeRoundWin(
        working,
        survivor.winnerSeats,
        survivor.winnerTeamIndex,
        {
          ar: `فاز ${winNames} بعد حصر الخصم!`,
          en: `${winNames} won by trapping the opponent!`,
        },
        events
      );
    }
  }

  return working;
}

export function applyKnightChaseAction(
  state: KnightChaseState,
  playerId: string,
  action: KnightChaseAction
): { state: KnightChaseState; events: GameEngineEvent[]; error?: LocalizedText } {
  const events: GameEngineEvent[] = [];

  if (action.type === 'next_round') {
    if (state.phase !== 'round_over') {
      return {
        state,
        events,
        error: { ar: 'الجولة لم تنته بعد', en: 'Round is not over yet' },
      };
    }
    const nextRoundNum = state.roundNumber + 1;
    const { board, players } = setupRoundBoardAndPlayers(state.players, state.rules.gridSize);
    const startingSeat = (nextRoundNum - 1) % players.length;
    return {
      state: {
        ...state,
        phase: 'playing',
        roundNumber: nextRoundNum,
        board,
        players,
        currentTurnSeat: startingSeat,
        turnNumber: 1,
        lastMove: null,
        moveHistory: [],
        roundWinnerSeats: [],
        roundWinnerTeamIndex: null,
        roundWinReason: null,
      },
      events: [
        {
          type: 'deal',
          message: {
            ar: `بدأت الجولة ${nextRoundNum}`,
            en: `Round ${nextRoundNum} started`,
          },
        },
      ],
    };
  }

  if (state.phase !== 'playing') {
    return {
      state,
      events,
      error: { ar: 'اللعبة منتهية حالياً', en: 'Game is not active' },
    };
  }

  const activePlayer = state.players[state.currentTurnSeat];
  if (!activePlayer || activePlayer.id !== playerId) {
    return {
      state,
      events,
      error: { ar: 'مو دورك الآن', en: 'Not your turn' },
    };
  }

  if (action.type !== 'move') {
    return { state, events, error: { ar: 'حركة غير معروفة', en: 'Unknown action' } };
  }

  const legal = getLegalMovesForSeat(state, activePlayer.seatIndex);
  const chosen = legal.find((m) => m.row === action.row && m.col === action.col);
  if (!chosen) {
    return {
      state,
      events,
      error: {
        ar: 'قفزة غير قانونية — يجب القفز على شكل حرف L إلى خانة متاحة',
        en: 'Illegal jump — must jump in an L-shape to an available square',
      },
    };
  }

  const fromRow = activePlayer.row;
  const fromCol = activePlayer.col;
  const nextStep = activePlayer.moveCount + 1;
  const nextBoard = state.board.map((row) => [...row]);
  let nextPlayers = state.players.map((p) => ({ ...p }));

  const mover = nextPlayers[activePlayer.seatIndex];
  const occupant = nextPlayers.find(
    (p) => p.alive && p.seatIndex !== mover.seatIndex && p.row === chosen.row && p.col === chosen.col
  );

  // Swap with teammate if teammateJumpMode === 'swap'
  if (occupant && chosen.kind === 'teammate' && state.rules.teammateJumpMode === 'swap') {
    occupant.row = fromRow;
    occupant.col = fromCol;
    mover.row = chosen.row;
    mover.col = chosen.col;
    mover.moveCount = nextStep;

    const moveRec = {
      seatIndex: mover.seatIndex,
      fromRow,
      fromCol,
      toRow: chosen.row,
      toCol: chosen.col,
      stepNumber: nextStep,
      swappedSeat: occupant.seatIndex,
    };

    events.push({
      type: 'swap',
      actorId: mover.id,
      targetId: occupant.id,
      message: {
        ar: `${mover.name} تبادل الأماكن مع زميله ${occupant.name}!`,
        en: `${mover.name} swapped positions with teammate ${occupant.name}!`,
      },
    });

    const updated: KnightChaseState = {
      ...state,
      board: nextBoard,
      players: nextPlayers,
      lastMove: moveRec,
      moveHistory: [...state.moveHistory, moveRec],
    };
    return {
      state: advanceTurnOrEliminateTrapped(updated, mover.seatIndex, events),
      events,
    };
  }

  // Standard move or capture/friendly-fire
  mover.row = chosen.row;
  mover.col = chosen.col;
  mover.moveCount = nextStep;
  nextBoard[chosen.row][chosen.col] = {
    seatIndex: mover.seatIndex,
    teamIndex: mover.teamIndex,
    color: mover.color,
    stepNumber: nextStep,
  };

  let capturedSeat: number | undefined;
  if (occupant) {
    capturedSeat = occupant.seatIndex;
    occupant.alive = false;
    const isTeammate = state.teamCount > 0 && occupant.teamIndex === mover.teamIndex;
    occupant.eliminatedReason = isTeammate ? 'friendly_fire' : 'caught';
    if (!isTeammate) {
      mover.captures += 1;
    }

    events.push({
      type: 'eat',
      actorId: mover.id,
      targetId: occupant.id,
      message: isTeammate
        ? {
            ar: `${mover.name} أخرج زميله ${occupant.name} بنيران صديقة!`,
            en: `${mover.name} eliminated teammate ${occupant.name} (friendly fire)!`,
          }
        : {
            ar: `${mover.name} اصطاد ${occupant.name}!`,
            en: `${mover.name} caught ${occupant.name}!`,
          },
    });
  } else {
    events.push({
      type: 'move',
      actorId: mover.id,
      message: {
        ar: `${mover.name} قفز إلى (${chosen.row + 1}, ${chosen.col + 1})`,
        en: `${mover.name} jumped to (${chosen.row + 1}, ${chosen.col + 1})`,
      },
    });
  }

  const moveRec = {
    seatIndex: mover.seatIndex,
    fromRow,
    fromCol,
    toRow: chosen.row,
    toCol: chosen.col,
    stepNumber: nextStep,
    capturedSeat,
  };

  const updated: KnightChaseState = {
    ...state,
    board: nextBoard,
    players: nextPlayers,
    lastMove: moveRec,
    moveHistory: [...state.moveHistory, moveRec],
  };

  // Win check on capture:
  // In 1v1 or 4p_ffa: catching an opponent wins the round immediately!
  if (occupant && state.teamCount === 0) {
    return {
      state: finalizeRoundWin(
        updated,
        [mover.seatIndex],
        null,
        {
          ar: `${mover.name} اصطاد ${occupant.name} وفاز بالجولة!`,
          en: `${mover.name} caught ${occupant.name} and won the round!`,
        },
        events
      ),
      events,
    };
  }

  // In 2v2 teams: check if all opponents on the other team are eliminated
  if (occupant && state.teamCount > 0) {
    const survivor = checkSurvivorVictory(updated);
    if (survivor) {
      const winNames = survivor.winnerSeats.map((s) => updated.players[s]?.name).join(' & ');
      return {
        state: finalizeRoundWin(
          updated,
          survivor.winnerSeats,
          survivor.winnerTeamIndex,
          {
            ar: `فاز فريق ${winNames} بعد إقصاء الخصمين!`,
            en: `Team ${winNames} won by eliminating both opponents!`,
          },
          events
        ),
        events,
      };
    }
  }

  return {
    state: advanceTurnOrEliminateTrapped(updated, mover.seatIndex, events),
    events,
  };
}

export function handleKnightChaseTimeout(
  state: KnightChaseState
): { state: KnightChaseState; events: GameEngineEvent[] } {
  if (state.phase !== 'playing') return { state, events: [] };
  const active = state.players[state.currentTurnSeat];
  if (!active || !active.alive) return { state, events: [] };

  const legal = getLegalMovesForSeat(state, active.seatIndex);
  if (legal.length === 0) {
    const events: GameEngineEvent[] = [];
    return { state: advanceTurnOrEliminateTrapped(state, active.seatIndex, events), events };
  }

  // Prefer capture if available, otherwise random legal L-move
  const pick = legal[Math.floor(Math.random() * legal.length)];
  const out = applyKnightChaseAction(state, active.id, {
    type: 'move',
    row: pick.row,
    col: pick.col,
  });
  return { state: out.state, events: out.events };
}
