import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import { GUESS_WHO_CHARACTERS, GUESS_WHO_CHARACTER_MAP } from './characters.js';
import type {
  GuessWhoAction,
  GuessWhoPlayerState,
  GuessWhoRules,
  GuessWhoState,
  SanitizedGuessWhoState,
} from './types.js';

export const GUESS_WHO_SEAT_COLORS = [
  '#2563EB', // Player 1: Blue
  '#DC2626', // Player 2: Red
  '#16A34A', // Player 3: Green
  '#EA580C', // Player 4: Orange
  '#9333EA', // Player 5: Purple
  '#0D9488', // Player 6: Teal
];

export const DEFAULT_GUESS_WHO_RULES: GuessWhoRules = {
  boardSize: '24',
  turnTimerSeconds: '0',
  allowUndo: true,
};

export function normalizeGuessWhoRules(raw: Record<string, unknown>): GuessWhoRules {
  const boardSize = raw.boardSize === '20' ? '20' : '24';
  const timerRaw = String(raw.turnTimerSeconds ?? '0');
  const turnTimerSeconds =
    timerRaw === '30' || timerRaw === '60' || timerRaw === '90' ? timerRaw : '0';
  const allowUndo = typeof raw.allowUndo === 'boolean' ? raw.allowUndo : true;
  return {
    boardSize,
    turnTimerSeconds,
    allowUndo,
  };
}

export function createInitialGuessWhoState(params: {
  modeId: string;
  rules: GuessWhoRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
}): GuessWhoState {
  const rules = normalizeGuessWhoRules(params.rules as unknown as Record<string, unknown>);
  const count = rules.boardSize === '20' ? 20 : 24;
  const characterIds = GUESS_WHO_CHARACTERS.slice(0, count).map((c) => c.id);
  const sorted = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const total = sorted.length;

  const players: GuessWhoPlayerState[] = sorted.map((p, idx) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    seatIndex: idx,
    colorHex: GUESS_WHO_SEAT_COLORS[idx % GUESS_WHO_SEAT_COLORS.length],
    secretCharacterId: null,
    targetSeatIndex: (idx + 1) % total,
    eliminatedCardIds: [],
    questionsAsked: 0,
    status: 'active',
    rank: null,
    guessedCorrectly: false,
    wrongGuessCharacterId: null,
  }));

  return {
    gameId: 'guess-who',
    modeId: params.modeId,
    rules,
    phase: 'selecting',
    characterIds,
    players,
    currentTurnSeat: 0,
    turnCount: 0,
    winnerOrder: [],
    eliminatedOrder: [],
    lastActionSummary: null,
  };
}

function findNextActiveSeat(players: GuessWhoPlayerState[], fromSeat: number): number {
  const total = players.length;
  for (let offset = 1; offset <= total; offset++) {
    const idx = (fromSeat + offset) % total;
    if (players[idx]?.status === 'active') {
      return idx;
    }
  }
  return fromSeat;
}

function finalizeRanks(state: GuessWhoState): GuessWhoState {
  const rankMap = new Map<string, number>();
  let nextRank = 1;

  for (const id of state.winnerOrder) {
    rankMap.set(id, nextRank++);
  }

  for (const p of state.players) {
    if (p.status === 'active' && !rankMap.has(p.id)) {
      rankMap.set(p.id, nextRank++);
    }
  }

  for (const id of [...state.eliminatedOrder].reverse()) {
    if (!rankMap.has(id)) {
      rankMap.set(id, nextRank++);
    }
  }

  const players = state.players.map((p) => ({
    ...p,
    rank: rankMap.get(p.id) ?? nextRank,
  }));

  return {
    ...state,
    phase: 'finished',
    players,
  };
}

export function applyGuessWhoAction(
  state: GuessWhoState,
  playerId: string,
  action: GuessWhoAction
): { state: GuessWhoState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  const actorIndex = state.players.findIndex((p) => p.id === playerId);
  if (actorIndex === -1) {
    return { state, events: [], error: { ar: 'اللاعب غير موجود', en: 'Player not found' } };
  }
  const actor = state.players[actorIndex];

  if (state.phase === 'finished') {
    return { state, events: [], error: { ar: 'انتهت اللعبة بالفعل', en: 'Game is already finished' } };
  }

  if (action.type === 'select_character') {
    if (state.phase !== 'selecting') {
      return { state, events: [], error: { ar: 'انتهت مرحلة اختيار الشخصيات', en: 'Selection phase has ended' } };
    }
    if (!state.characterIds.includes(action.characterId)) {
      return { state, events: [], error: { ar: 'شخصية غير صالحة', en: 'Invalid character' } };
    }
    if (actor.secretCharacterId !== null) {
      return { state, events: [], error: { ar: 'لقد اخترت شخصيتك بالفعل', en: 'You already chose your character' } };
    }

    const nextPlayers = state.players.map((p, idx) =>
      idx === actorIndex ? { ...p, secretCharacterId: action.characterId } : p
    );
    const allSelected = nextPlayers.every((p) => p.secretCharacterId !== null);

    const nextState: GuessWhoState = {
      ...state,
      players: nextPlayers,
      phase: allSelected ? 'playing' : 'selecting',
      currentTurnSeat: 0,
      turnCount: allSelected ? 1 : state.turnCount,
      lastActionSummary: allSelected
        ? { ar: 'اختار الجميع شخصياتهم! بدأت الأسئلة', en: 'Everyone picked their character! Questions begin' }
        : { ar: `${actor.name} اختار شخصيته السرية`, en: `${actor.name} locked in their secret character` },
    };

    return {
      state: nextState,
      events: [
        {
          type: 'deal',
          actorId: actor.id,
          message: nextState.lastActionSummary!,
        },
      ],
    };
  }

  if (state.phase !== 'playing') {
    return { state, events: [], error: { ar: 'لم تبدأ مرحلة اللعب بعد', en: 'Game is not in playing phase' } };
  }

  if (action.type === 'toggle_card') {
    if (actor.status !== 'active') {
      return { state, events: [], error: { ar: 'لا يمكنك تعديل اللوحة بعد خروجك', en: 'Cannot edit board after finishing' } };
    }
    if (!state.characterIds.includes(action.characterId)) {
      return { state, events: [], error: { ar: 'شخصية غير صالحة', en: 'Invalid character' } };
    }
    const exists = actor.eliminatedCardIds.includes(action.characterId);
    const nextEliminated = exists
      ? actor.eliminatedCardIds.filter((id) => id !== action.characterId)
      : [...actor.eliminatedCardIds, action.characterId];

    const nextPlayers = state.players.map((p, idx) =>
      idx === actorIndex ? { ...p, eliminatedCardIds: nextEliminated } : p
    );

    return {
      state: { ...state, players: nextPlayers },
      events: [],
    };
  }

  if (action.type === 'reset_board') {
    if (actor.status !== 'active') {
      return { state, events: [], error: { ar: 'لا يمكنك تعديل اللوحة بعد خروجك', en: 'Cannot edit board after finishing' } };
    }
    const nextPlayers = state.players.map((p, idx) =>
      idx === actorIndex ? { ...p, eliminatedCardIds: [] } : p
    );
    return {
      state: { ...state, players: nextPlayers },
      events: [],
    };
  }

  // Turn-based actions: ask_question & guess_character
  if (actor.seatIndex !== state.currentTurnSeat) {
    return { state, events: [], error: { ar: 'ليس دورك الآن', en: 'Not your turn' } };
  }
  if (actor.status !== 'active') {
    return { state, events: [], error: { ar: 'لقد انتهى دورك في هذه الجولة', en: 'You are no longer active in this round' } };
  }

  if (action.type === 'ask_question') {
    const target = state.players[actor.targetSeatIndex];
    const nextPlayers = state.players.map((p, idx) =>
      idx === actorIndex ? { ...p, questionsAsked: p.questionsAsked + 1 } : p
    );
    const nextTurnSeat = findNextActiveSeat(nextPlayers, actor.seatIndex);
    const summary = {
      ar: `${actor.name} سأل ${target?.name ?? ''} سؤالاً — الدور الآن لـ ${nextPlayers[nextTurnSeat]?.name ?? ''}`,
      en: `${actor.name} asked ${target?.name ?? ''} — ${nextPlayers[nextTurnSeat]?.name ?? ''}'s turn`,
    };

    return {
      state: {
        ...state,
        players: nextPlayers,
        currentTurnSeat: nextTurnSeat,
        turnCount: state.turnCount + 1,
        lastActionSummary: summary,
      },
      events: [{ type: 'move', actorId: actor.id, targetId: target?.id, message: summary }],
    };
  }

  if (action.type === 'guess_character') {
    if (!state.characterIds.includes(action.characterId)) {
      return { state, events: [], error: { ar: 'شخصية غير صالحة', en: 'Invalid character' } };
    }
    const target = state.players[actor.targetSeatIndex];
    const guessedChar = GUESS_WHO_CHARACTER_MAP.get(action.characterId);
    const isCorrect = target && action.characterId === target.secretCharacterId;

    if (isCorrect) {
      const nextWinnerOrder = [...state.winnerOrder, actor.id];
      const nextPlayers = state.players.map((p, idx) =>
        idx === actorIndex
          ? {
              ...p,
              status: 'won' as const,
              guessedCorrectly: true,
              rank: nextWinnerOrder.length,
            }
          : p
      );

      const activeRemaining = nextPlayers.filter((p) => p.status === 'active');
      const shouldFinish = nextPlayers.length === 2 || activeRemaining.length <= 1;

      const summary = {
        ar: `🎉 ${actor.name} خمّن شخصية ${target.name} (${guessedChar?.name.ar ?? action.characterId}) بشكل صحيح!`,
        en: `🎉 ${actor.name} correctly guessed ${target.name}'s character (${guessedChar?.name.en ?? action.characterId})!`,
      };

      const baseNext: GuessWhoState = {
        ...state,
        players: nextPlayers,
        winnerOrder: nextWinnerOrder,
        turnCount: state.turnCount + 1,
        currentTurnSeat: shouldFinish ? state.currentTurnSeat : findNextActiveSeat(nextPlayers, actor.seatIndex),
        lastActionSummary: summary,
      };

      return {
        state: shouldFinish ? finalizeRanks(baseNext) : baseNext,
        events: [{ type: 'win', actorId: actor.id, targetId: target.id, message: summary }],
      };
    }

    // Wrong guess -> instant elimination
    const nextEliminatedOrder = [...state.eliminatedOrder, actor.id];
    const nextPlayers = state.players.map((p, idx) =>
      idx === actorIndex
        ? {
            ...p,
            status: 'eliminated' as const,
            wrongGuessCharacterId: action.characterId,
          }
        : p
    );

    const activeRemaining = nextPlayers.filter((p) => p.status === 'active');
    const shouldFinish = nextPlayers.length === 2 || activeRemaining.length <= 1;

    const summary = {
      ar: `❌ ${actor.name} خمّن (${guessedChar?.name.ar ?? action.characterId}) بالخطأ وخرج من المنافسة!`,
      en: `❌ ${actor.name} guessed (${guessedChar?.name.en ?? action.characterId}) wrong and was eliminated!`,
    };

    const baseNext: GuessWhoState = {
      ...state,
      players: nextPlayers,
      eliminatedOrder: nextEliminatedOrder,
      turnCount: state.turnCount + 1,
      currentTurnSeat: shouldFinish ? state.currentTurnSeat : findNextActiveSeat(nextPlayers, actor.seatIndex),
      lastActionSummary: summary,
    };

    return {
      state: shouldFinish ? finalizeRanks(baseNext) : baseNext,
      events: [{ type: 'burn', actorId: actor.id, targetId: target?.id, message: summary }],
    };
  }

  return { state, events: [], error: { ar: 'إجراء غير معروف', en: 'Unknown action' } };
}

export function resolveGuessWhoTimeout(state: GuessWhoState): {
  state: GuessWhoState;
  events: GameEngineEvent[];
} {
  if (state.phase === 'selecting') {
    const nextPlayers = state.players.map((p) => {
      if (p.secretCharacterId) return p;
      const randomChar = state.characterIds[Math.floor(Math.random() * state.characterIds.length)];
      return { ...p, secretCharacterId: randomChar };
    });
    const summary = {
      ar: 'انتهى وقت الاختيار — تم تعيين الشخصيات المتبقية عشوائياً',
      en: 'Selection time ended — remaining characters assigned randomly',
    };
    return {
      state: {
        ...state,
        players: nextPlayers,
        phase: 'playing',
        currentTurnSeat: 0,
        turnCount: 1,
        lastActionSummary: summary,
      },
      events: [{ type: 'deal', message: summary }],
    };
  }

  if (state.phase === 'playing') {
    const current = state.players[state.currentTurnSeat];
    if (!current) return { state, events: [] };
    const nextTurnSeat = findNextActiveSeat(state.players, state.currentTurnSeat);
    const summary = {
      ar: `انتهى وقت ${current.name} — انتقل الدور إلى ${state.players[nextTurnSeat]?.name ?? ''}`,
      en: `${current.name}'s time ran out — turn passed to ${state.players[nextTurnSeat]?.name ?? ''}`,
    };
    return {
      state: {
        ...state,
        currentTurnSeat: nextTurnSeat,
        turnCount: state.turnCount + 1,
        lastActionSummary: summary,
      },
      events: [{ type: 'move', actorId: current.id, message: summary }],
    };
  }

  return { state, events: [] };
}

export function sanitizeGuessWhoState(
  state: GuessWhoState,
  viewerPlayerId: string | null
): SanitizedGuessWhoState {
  const revealAll = state.phase === 'finished';
  return {
    gameId: state.gameId,
    modeId: state.modeId,
    rules: state.rules,
    phase: state.phase,
    characterIds: state.characterIds,
    currentTurnSeat: state.currentTurnSeat,
    turnCount: state.turnCount,
    winnerOrder: state.winnerOrder,
    eliminatedOrder: state.eliminatedOrder,
    lastActionSummary: state.lastActionSummary,
    players: state.players.map((p) => {
      const isViewer = viewerPlayerId !== null && p.id === viewerPlayerId;
      return {
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        seatIndex: p.seatIndex,
        colorHex: p.colorHex,
        hasSelectedSecret: p.secretCharacterId !== null,
        secretCharacterId: isViewer || revealAll ? p.secretCharacterId : null,
        targetSeatIndex: p.targetSeatIndex,
        eliminatedCardIds: isViewer || revealAll ? p.eliminatedCardIds : [],
        remainingCardCount: state.characterIds.length - p.eliminatedCardIds.length,
        questionsAsked: p.questionsAsked,
        status: p.status,
        rank: p.rank,
        guessedCorrectly: p.guessedCorrectly,
        wrongGuessCharacterId: p.wrongGuessCharacterId,
      };
    }),
  };
}

export function getGuessWhoMatchSummary(state: GuessWhoState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;

  const sortedByRank = [...state.players].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99));
  const winnerPlayerIds =
    state.winnerOrder.length > 0
      ? [state.winnerOrder[0]]
      : sortedByRank[0]
        ? [sortedByRank[0].id]
        : [];

  const playerKills: Record<string, number> = {};
  const playerBurns: Record<string, number> = {};
  for (const p of state.players) {
    playerKills[p.id] = p.guessedCorrectly ? 1 : 0;
    playerBurns[p.id] = p.status === 'eliminated' ? 1 : 0;
  }

  return {
    winnerPlayerIds,
    winnerTeamIndex: null,
    playerKills,
    playerBurns,
  };
}
