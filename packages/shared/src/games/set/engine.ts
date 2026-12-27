import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import type {
  SetAction,
  SetCard,
  SetColor,
  SetCount,
  SetHistoryEntry,
  SetPenaltyMode,
  SetPlayer,
  SetRules,
  SetShading,
  SetShape,
  SetState,
  SetWinCondition,
} from './types.js';

export const SET_SHAPES: SetShape[] = ['oval', 'squiggle', 'diamond'];
export const SET_COLORS: SetColor[] = ['red', 'green', 'purple'];
export const SET_COUNTS: SetCount[] = [1, 2, 3];
export const SET_SHADINGS: SetShading[] = ['solid', 'striped', 'open'];

export const INITIAL_BOARD_SIZE = 12;

export const SET_MODES: GameModeOption[] = [
  {
    id: '2p_ffa',
    label: { ar: 'لاعبان (1 ضد 1)', en: '2 Players (1v1)' },
    description: { ar: 'مواجهة سرعة ثنائية', en: 'Head-to-head speed duel' },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين', en: '3 Players (FFA)' },
    description: { ar: 'كل لاعب لنفسه', en: 'Free-for-all for 3 players' },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (فردي)', en: '4 Players (FFA)' },
    description: { ar: 'كل لاعب لنفسه', en: 'Free-for-all for 4 players' },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '2v2',
    label: { ar: 'فرق: 2 ضد 2', en: 'Teams: 2 vs 2' },
    description: { ar: 'فريقان متنافسان (4 لاعبين)', en: 'Two teams of 2 players' },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
  {
    id: '5p_ffa',
    label: { ar: '5 لاعبين', en: '5 Players (FFA)' },
    description: { ar: 'كل لاعب لنفسه', en: 'Free-for-all for 5 players' },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_ffa',
    label: { ar: '6 لاعبين (فردي)', en: '6 Players (FFA)' },
    description: { ar: 'كل لاعب لنفسه', en: 'Free-for-all for 6 players' },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
  {
    id: '3v3',
    label: { ar: 'فرق: 3 ضد 3', en: 'Teams: 3 vs 3' },
    description: { ar: 'فريقان متنافسان (6 لاعبين)', en: 'Two teams of 3 players' },
    playerCount: 6,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1, 0, 1],
  },
  {
    id: '7p_ffa',
    label: { ar: '7 لاعبين', en: '7 Players (FFA)' },
    description: { ar: 'كل لاعب لنفسه', en: 'Free-for-all for 7 players' },
    playerCount: 7,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    id: '8p_ffa',
    label: { ar: '8 لاعبين (فردي)', en: '8 Players (FFA)' },
    description: { ar: 'كل لاعب لنفسه', en: 'Free-for-all for 8 players' },
    playerCount: 8,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6, 7],
  },
  {
    id: '4v4',
    label: { ar: 'فرق: 4 ضد 4', en: 'Teams: 4 vs 4' },
    description: { ar: 'فريقان متنافسان (8 لاعبين)', en: 'Two teams of 4 players' },
    playerCount: 8,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1, 0, 1, 0, 1],
  },
  {
    id: '9p_ffa',
    label: { ar: '9 لاعبين', en: '9 Players (FFA)' },
    description: { ar: 'كل لاعب لنفسه', en: 'Free-for-all for 9 players' },
    playerCount: 9,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6, 7, 8],
  },
  {
    id: '10p_ffa',
    label: { ar: '10 لاعبين (فردي)', en: '10 Players (FFA)' },
    description: { ar: 'كل لاعب لنفسه', en: 'Free-for-all for 10 players' },
    playerCount: 10,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  },
  {
    id: '5v5',
    label: { ar: 'فرق: 5 ضد 5', en: 'Teams: 5 vs 5' },
    description: { ar: 'فريقان متنافسان (10 لاعبين)', en: 'Two teams of 5 players' },
    playerCount: 10,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
  },
];

export function getDefaultSetRules(): SetRules {
  return {
    winCondition: 'deck_empty',
    targetScore: 15,
    totalRounds: 1,
    wrongSetPenalty: 'minus1_freeze',
    allowNegativeScore: true,
    trainingHints: false,
    autoDealWhenNoSet: false,
  };
}

export function normalizeSetRules(raw: Record<string, unknown>): SetRules {
  const def = getDefaultSetRules();
  const winCondition: SetWinCondition =
    raw.winCondition === 'target_score' ? 'target_score' : 'deck_empty';

  const targetScoreRaw = Number(raw.targetScore);
  const targetScore = [10, 15, 20].includes(targetScoreRaw) ? targetScoreRaw : def.targetScore;

  const totalRoundsRaw = Number(raw.totalRounds);
  const totalRounds = [1, 3, 5].includes(totalRoundsRaw) ? totalRoundsRaw : def.totalRounds;

  const validPenalties: SetPenaltyMode[] = ['minus1_freeze', 'minus1', 'freeze_only', 'none'];
  const wrongSetPenalty: SetPenaltyMode = validPenalties.includes(
    raw.wrongSetPenalty as SetPenaltyMode,
  )
    ? (raw.wrongSetPenalty as SetPenaltyMode)
    : def.wrongSetPenalty;

  return {
    winCondition,
    targetScore,
    totalRounds,
    wrongSetPenalty,
    allowNegativeScore:
      typeof raw.allowNegativeScore === 'boolean' ? raw.allowNegativeScore : def.allowNegativeScore,
    trainingHints: typeof raw.trainingHints === 'boolean' ? raw.trainingHints : def.trainingHints,
    autoDealWhenNoSet:
      typeof raw.autoDealWhenNoSet === 'boolean' ? raw.autoDealWhenNoSet : def.autoDealWhenNoSet,
  };
}

function createRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildSetDeck(): SetCard[] {
  const deck: SetCard[] = [];
  for (const shape of SET_SHAPES) {
    for (const color of SET_COLORS) {
      for (const count of SET_COUNTS) {
        for (const shading of SET_SHADINGS) {
          deck.push({
            id: `${shape}_${color}_${count}_${shading}`,
            shape,
            color,
            count,
            shading,
          });
        }
      }
    }
  }
  return deck;
}

export function shuffleCards<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  const rand = createRng(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function isAttrValid<T>(a: T, b: T, c: T): boolean {
  const allSame = a === b && b === c;
  const allDifferent = a !== b && b !== c && a !== c;
  return allSame || allDifferent;
}

export function isValidSet(c1: SetCard, c2: SetCard, c3: SetCard): boolean {
  if (c1.id === c2.id || c2.id === c3.id || c1.id === c3.id) return false;
  return (
    isAttrValid(c1.shape, c2.shape, c3.shape) &&
    isAttrValid(c1.color, c2.color, c3.color) &&
    isAttrValid(c1.count, c2.count, c3.count) &&
    isAttrValid(c1.shading, c2.shading, c3.shading)
  );
}

export function findAllSets(board: SetCard[]): [SetCard, SetCard, SetCard][] {
  const sets: [SetCard, SetCard, SetCard][] = [];
  const n = board.length;
  for (let i = 0; i < n - 2; i++) {
    for (let j = i + 1; j < n - 1; j++) {
      for (let k = j + 1; k < n; k++) {
        if (isValidSet(board[i], board[j], board[k])) {
          sets.push([board[i], board[j], board[k]]);
        }
      }
    }
  }
  return sets;
}

function dealRoundBoard(
  seed: number,
  autoDealWhenNoSet: boolean,
): { board: SetCard[]; deck: SetCard[] } {
  const shuffled = shuffleCards(buildSetDeck(), seed);
  const board = shuffled.slice(0, INITIAL_BOARD_SIZE);
  const deck = shuffled.slice(INITIAL_BOARD_SIZE);

  if (autoDealWhenNoSet) {
    while (findAllSets(board).length === 0 && deck.length >= 3) {
      board.push(...deck.splice(0, 3));
    }
  }

  return { board, deck };
}

export function createSetInitialState(params: {
  modeId: string;
  rules: SetRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number }>;
  seed?: number;
}): SetState {
  const mode = SET_MODES.find((m) => m.id === params.modeId) ?? SET_MODES[0];
  const seed = params.seed ?? Math.floor(Math.random() * 2_000_000_000) + 1;
  const { board, deck } = dealRoundBoard(seed, params.rules.autoDealWhenNoSet);

  const players: SetPlayer[] = params.players.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    seatIndex: p.seatIndex,
    teamIndex: mode.teamCount > 0 ? (mode.seatTeams[p.seatIndex] ?? p.teamIndex) : p.seatIndex,
    score: 0,
    roundScore: 0,
    setsFound: 0,
    mistakes: 0,
    frozenUntil: 0,
  }));

  return {
    modeId: mode.id,
    teamCount: mode.teamCount,
    rules: params.rules,
    players,
    deck,
    board,
    round: 1,
    totalRounds: params.rules.totalRounds,
    phase: 'playing',
    roundWinnerIds: [],
    winnerPlayerIds: [],
    winnerTeamIndex: null,
    recentSets: [],
    hintCardIds: [],
    lastNotification: null,
    startedAt: Date.now(),
    seed,
  };
}

function getTeamScores(players: SetPlayer[], teamCount: number, useRoundScore = false): number[] {
  const totals = Array.from({ length: teamCount }, () => 0);
  for (const p of players) {
    if (p.teamIndex >= 0 && p.teamIndex < teamCount) {
      totals[p.teamIndex] += useRoundScore ? p.roundScore : p.score;
    }
  }
  return totals;
}

function computeWinners(
  players: SetPlayer[],
  teamCount: number,
  useRoundScore: boolean,
): { winnerPlayerIds: string[]; winnerTeamIndex: number | null } {
  if (teamCount > 0) {
    const teamTotals = getTeamScores(players, teamCount, useRoundScore);
    const maxScore = Math.max(...teamTotals);
    const topTeams = teamTotals
      .map((s, idx) => ({ s, idx }))
      .filter((t) => t.s === maxScore);

    if (topTeams.length === 1) {
      const winTeam = topTeams[0].idx;
      return {
        winnerPlayerIds: players.filter((p) => p.teamIndex === winTeam).map((p) => p.id),
        winnerTeamIndex: winTeam,
      };
    }
    const tiedTeams = new Set(topTeams.map((t) => t.idx));
    return {
      winnerPlayerIds: players.filter((p) => tiedTeams.has(p.teamIndex)).map((p) => p.id),
      winnerTeamIndex: null,
    };
  }

  const maxScore = Math.max(...players.map((p) => (useRoundScore ? p.roundScore : p.score)));
  return {
    winnerPlayerIds: players
      .filter((p) => (useRoundScore ? p.roundScore : p.score) === maxScore)
      .map((p) => p.id),
    winnerTeamIndex: null,
  };
}

function finalizeRoundOrMatch(
  state: SetState,
  now: number,
): { state: SetState; events: GameEngineEvent[] } {
  const roundWinners = computeWinners(state.players, state.teamCount, true);
  const events: GameEngineEvent[] = [];

  if (state.round >= state.totalRounds) {
    const matchWinners = computeWinners(state.players, state.teamCount, false);
    events.push({
      type: 'win',
      message: {
        ar: 'انتهت المباراة!',
        en: 'Match finished!',
      },
    });
    return {
      state: {
        ...state,
        phase: 'match_over',
        roundWinnerIds: roundWinners.winnerPlayerIds,
        winnerPlayerIds: matchWinners.winnerPlayerIds,
        winnerTeamIndex: matchWinners.winnerTeamIndex,
        lastNotification: {
          id: `round_end_${now}`,
          type: 'round_end',
          message: {
            ar: 'انتهت المباراة! تم حسم النتيجة النهائية.',
            en: 'Match complete! Final scores are in.',
          },
          timestamp: now,
        },
      },
      events,
    };
  }

  return {
    state: {
      ...state,
      phase: 'round_over',
      roundWinnerIds: roundWinners.winnerPlayerIds,
      lastNotification: {
        id: `round_end_${now}`,
        type: 'round_end',
        message: {
          ar: `انتهت الجولة ${state.round} من ${state.totalRounds}!`,
          en: `Round ${state.round} of ${state.totalRounds} finished!`,
        },
        timestamp: now,
      },
    },
    events,
  };
}

export function applySetAction(
  state: SetState,
  actorPlayerId: string,
  action: SetAction,
): { state: SetState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  const now = Date.now();

  if (action.type === 'next_round') {
    if (state.phase !== 'round_over') {
      return {
        state,
        events: [],
        error: { ar: 'الجولة لم تنتهِ بعد', en: 'Round is not over yet' },
      };
    }

    const nextRound = state.round + 1;
    const nextSeed = state.seed + nextRound * 7919;
    const { board, deck } = dealRoundBoard(nextSeed, state.rules.autoDealWhenNoSet);
    const players = state.players.map((p) => ({
      ...p,
      roundScore: 0,
      frozenUntil: 0,
    }));

    return {
      state: {
        ...state,
        round: nextRound,
        phase: 'playing',
        deck,
        board,
        players,
        roundWinnerIds: [],
        hintCardIds: [],
        lastNotification: null,
      },
      events: [
        {
          type: 'deal',
          message: {
            ar: `بدأت الجولة ${nextRound}!`,
            en: `Round ${nextRound} started!`,
          },
        },
      ],
    };
  }

  if (state.phase !== 'playing') {
    return {
      state,
      events: [],
      error: { ar: 'اللعبة ليست في مرحلة اللعب حالياً', en: 'Game is not currently playing' },
    };
  }

  if (action.type === 'request_hint') {
    if (!state.rules.trainingHints) {
      return {
        state,
        events: [],
        error: { ar: 'التلميحات متاحة فقط في وضع التدريب', en: 'Hints are only enabled in Training Mode' },
      };
    }
    const allSets = findAllSets(state.board);
    if (allSets.length === 0) {
      return {
        state,
        events: [],
        error: {
          ar: 'لا يوجد أي سِت على الطاولة حالياً — اضغط «أضف 3 بطاقات»',
          en: 'No SET on the board — tap "Add 3 Cards"',
        },
      };
    }

    // Try to extend existing hint if those cards are still part of a valid set
    const existingSet = allSets.find((triple) =>
      state.hintCardIds.every((id) => triple.some((c) => c.id === id)),
    );
    const targetTriple = existingSet ?? allSets[0];
    const nextCount = existingSet
      ? Math.min(3, state.hintCardIds.length + 1)
      : 1;
    const hintCardIds = targetTriple.slice(0, nextCount).map((c) => c.id);

    return {
      state: {
        ...state,
        hintCardIds,
        lastNotification: {
          id: `hint_${now}`,
          type: 'hint',
          message: {
            ar: `تلميح: تم تمييز ${nextCount} من أصل 3 بطاقات`,
            en: `Hint: Highlighted ${nextCount} of 3 cards`,
          },
          timestamp: now,
        },
      },
      events: [],
    };
  }

  if (action.type === 'add_three') {
    if (state.deck.length === 0) {
      const remainingSets = findAllSets(state.board);
      if (remainingSets.length === 0) {
        return finalizeRoundOrMatch(state, now);
      }
      return {
        state,
        events: [],
        error: {
          ar: 'الرزمة فارغة بالفعل، وما زال هناك سِت على الطاولة!',
          en: 'Deck is empty, and a valid SET is still on the board!',
        },
      };
    }

    const existingSets = findAllSets(state.board);
    if (existingSets.length > 0) {
      return {
        state,
        events: [],
        error: {
          ar: 'يوجد «سِت» صحيح على الطاولة بالفعل! ابحثوا جيداً.',
          en: 'There is still a valid SET on the board! Keep looking.',
        },
      };
    }

    const nextDeck = [...state.deck];
    const added = nextDeck.splice(0, Math.min(3, nextDeck.length));
    const nextBoard = [...state.board, ...added];

    return {
      state: {
        ...state,
        board: nextBoard,
        deck: nextDeck,
        hintCardIds: [],
        lastNotification: {
          id: `add3_${now}`,
          type: 'add_three',
          playerId: actorPlayerId,
          message: {
            ar: 'لا يوجد سِت — تم إضافة 3 بطاقات جديدة!',
            en: 'No SET found — 3 new cards dealt!',
          },
          timestamp: now,
        },
      },
      events: [
        {
          type: 'deal',
          actorId: actorPlayerId,
          message: {
            ar: 'تمت إضافة 3 بطاقات للطاولة',
            en: 'Added 3 cards to the board',
          },
        },
      ],
    };
  }

  if (action.type === 'claim_set') {
    const claimerId = action.claimedByPlayerId ?? actorPlayerId;
    const claimer = state.players.find((p) => p.id === claimerId);
    if (!claimer) {
      return {
        state,
        events: [],
        error: { ar: 'اللاعب غير موجود', en: 'Player not found' },
      };
    }

    if (claimer.frozenUntil > now) {
      const secs = Math.ceil((claimer.frozenUntil - now) / 1000);
      return {
        state,
        events: [],
        error: {
          ar: `أنت مجمّد مؤقتاً لمدة ${secs} ثوانٍ`,
          en: `You are frozen for ${secs}s`,
        },
      };
    }

    const uniqueIds = Array.from(new Set(action.cardIds));
    if (uniqueIds.length !== 3) {
      return {
        state,
        events: [],
        error: { ar: 'يجب اختيار 3 بطاقات مختلفة', en: 'Select 3 distinct cards' },
      };
    }

    const selectedCards: SetCard[] = [];
    for (const id of uniqueIds) {
      const found = state.board.find((c) => c.id === id);
      if (!found) {
        return {
          state,
          events: [],
          error: {
            ar: 'سبقك لاعب آخر وحجز هذه البطاقة!',
            en: 'Another player already claimed that card!',
          },
        };
      }
      selectedCards.push(found);
    }

    const [c1, c2, c3] = selectedCards;
    if (isValidSet(c1, c2, c3)) {
      const updatedPlayers = state.players.map((p) =>
        p.id === claimerId
          ? {
              ...p,
              score: p.score + 1,
              roundScore: p.roundScore + 1,
              setsFound: p.setsFound + 1,
            }
          : p,
      );

      const nextDeck = [...state.deck];
      let nextBoard: SetCard[];

      if (state.board.length > INITIAL_BOARD_SIZE) {
        const claimedSet = new Set(uniqueIds);
        nextBoard = state.board.filter((c) => !claimedSet.has(c.id));
      } else {
        // Replace claimed cards in-place to preserve spatial positions
        nextBoard = [];
        for (const card of state.board) {
          if (uniqueIds.includes(card.id)) {
            const replacement = nextDeck.shift();
            if (replacement) {
              nextBoard.push(replacement);
            }
          } else {
            nextBoard.push(card);
          }
        }
      }

      if (state.rules.autoDealWhenNoSet) {
        while (findAllSets(nextBoard).length === 0 && nextDeck.length >= 3) {
          nextBoard.push(...nextDeck.splice(0, 3));
        }
      }

      const entry: SetHistoryEntry = {
        id: `set_${now}_${Math.random().toString(36).slice(2, 6)}`,
        round: state.round,
        playerId: claimer.id,
        playerName: claimer.name,
        teamIndex: claimer.teamIndex,
        cards: [c1, c2, c3],
        timestamp: now,
      };

      const nextState: SetState = {
        ...state,
        players: updatedPlayers,
        board: nextBoard,
        deck: nextDeck,
        hintCardIds: [],
        recentSets: [entry, ...state.recentSets].slice(0, 20),
        lastNotification: {
          id: `valid_${now}`,
          type: 'valid',
          playerId: claimer.id,
          message: {
            ar: `${claimer.name} التقط سِت صحيح (+1)!`,
            en: `${claimer.name} found a valid SET (+1)!`,
          },
          timestamp: now,
        },
      };

      const events: GameEngineEvent[] = [
        {
          type: 'safe',
          actorId: claimer.id,
          message: {
            ar: `${claimer.name} التقط سِت صحيح (+1)`,
            en: `${claimer.name} found a SET (+1)`,
          },
        },
      ];

      // Check target_score win condition
      if (state.rules.winCondition === 'target_score') {
        const updatedClaimer = updatedPlayers.find((p) => p.id === claimerId)!;
        const reached =
          state.teamCount > 0
            ? getTeamScores(updatedPlayers, state.teamCount, true)[updatedClaimer.teamIndex] >=
              state.rules.targetScore
            : updatedClaimer.roundScore >= state.rules.targetScore;

        if (reached) {
          const fin = finalizeRoundOrMatch(nextState, now);
          return { state: fin.state, events: [...events, ...fin.events] };
        }
      }

      // Check deck_empty & no sets left
      if (nextDeck.length === 0 && findAllSets(nextBoard).length === 0) {
        const fin = finalizeRoundOrMatch(nextState, now);
        return { state: fin.state, events: [...events, ...fin.events] };
      }

      return { state: nextState, events };
    }

    // Invalid SET -> apply penalty
    const penalty = state.rules.wrongSetPenalty;
    const deductPoint = penalty === 'minus1_freeze' || penalty === 'minus1';
    const freezeMs =
      penalty === 'minus1_freeze' ? 3000 : penalty === 'freeze_only' ? 5000 : 0;

    const updatedPlayers = state.players.map((p) => {
      if (p.id !== claimerId) return p;
      const rawScore = deductPoint ? p.score - 1 : p.score;
      const rawRoundScore = deductPoint ? p.roundScore - 1 : p.roundScore;
      return {
        ...p,
        score: state.rules.allowNegativeScore ? rawScore : Math.max(0, rawScore),
        roundScore: state.rules.allowNegativeScore ? rawRoundScore : Math.max(0, rawRoundScore),
        mistakes: p.mistakes + 1,
        frozenUntil: freezeMs > 0 ? now + freezeMs : p.frozenUntil,
      };
    });

    const penaltyLabelAr =
      penalty === 'minus1_freeze'
        ? '-1 نقطة وتجميد 3 ثوانٍ'
        : penalty === 'minus1'
          ? '-1 نقطة'
          : penalty === 'freeze_only'
            ? 'تجميد 5 ثوانٍ'
            : 'محاولة خاطئة';
    const penaltyLabelEn =
      penalty === 'minus1_freeze'
        ? '-1 pt & 3s freeze'
        : penalty === 'minus1'
          ? '-1 pt'
          : penalty === 'freeze_only'
            ? '5s freeze'
            : 'invalid SET';

    return {
      state: {
        ...state,
        players: updatedPlayers,
        lastNotification: {
          id: `invalid_${now}`,
          type: 'invalid',
          playerId: claimer.id,
          message: {
            ar: `${claimer.name} اختار سِت خاطئ (${penaltyLabelAr})`,
            en: `${claimer.name} picked an invalid SET (${penaltyLabelEn})`,
          },
          timestamp: now,
        },
      },
      events: [
        {
          type: 'burn',
          actorId: claimer.id,
          message: {
            ar: `${claimer.name} أخطأ في السِت`,
            en: `${claimer.name} missed a SET`,
          },
        },
      ],
    };
  }

  return { state, events: [] };
}
