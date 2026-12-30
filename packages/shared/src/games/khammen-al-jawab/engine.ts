import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import { matchQuestionAnswer } from './matcher.js';
import { getKhammenQuestionsByCategory } from './questions/index.js';
import type {
  KhammenAction,
  KhammenCardState,
  KhammenCategory,
  KhammenPlayerState,
  KhammenQuestion,
  KhammenRoundResult,
  KhammenRules,
  KhammenState,
  SanitizedKhammenState,
} from './types.js';

export const KHAMMEN_PLAYER_COLORS = [
  '#3B82F6', // Blue
  '#22C55E', // Green
  '#F97316', // Orange
  '#EC4899', // Pink
  '#A855F7', // Purple
  '#06B6D4', // Cyan
  '#F59E0B', // Amber
  '#EF4444', // Coral Red
] as const;

export const KHAMMEN_TEAM_COLORS = [
  '#3B82F6', // Team 1 Blue
  '#F97316', // Team 2 Orange
  '#22C55E', // Team 3 Green
  '#EC4899', // Team 4 Pink
] as const;

export const DEFAULT_KHAMMEN_RULES: KhammenRules = {
  roundDurationSeconds: 60,
  tieBreaker: 'sudden_death',
  category: 'all',
};

const VALID_CATEGORIES = new Set<KhammenCategory>([
  'all',
  'food',
  'countries_cities',
  'cars_brands',
  'sports',
  'movies_games',
  'animals_apps',
]);

export function normalizeKhammenRules(raw: Record<string, unknown>): KhammenRules {
  const durRaw = Number(raw.roundDurationSeconds);
  const roundDurationSeconds: 45 | 60 | 90 =
    durRaw === 45 ? 45 : durRaw === 90 ? 90 : 60;

  const tieBreaker: 'split' | 'sudden_death' =
    raw.tieBreaker === 'split' ? 'split' : 'sudden_death';

  const catRaw = String(raw.category ?? 'all') as KhammenCategory;
  const category: KhammenCategory = VALID_CATEGORIES.has(catRaw) ? catRaw : 'all';

  return {
    roundDurationSeconds,
    tieBreaker,
    category,
  };
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function pickNextQuestion(
  category: KhammenCategory,
  usedIds: string[],
  seed: number
): KhammenQuestion {
  const pool = getKhammenQuestionsByCategory(category);
  const unused = pool.filter((q) => !usedIds.includes(q.id));
  const candidates = unused.length > 0 ? unused : pool;
  const rng = seededRandom(seed + usedIds.length * 997);
  const idx = Math.floor(rng() * candidates.length);
  return candidates[idx] ?? candidates[0];
}

function createEmptyCards(): KhammenCardState[] {
  return Array.from({ length: 10 }, (_, index) => ({
    index,
    revealed: false,
    answerText: null,
    claimedByPlayerId: null,
    claimedByTeamIndex: null,
    claimedColor: null,
    claimedByName: null,
    claimedByAvatar: null,
    claimedAtMs: null,
  }));
}

function getMultiplierForRound(roundNumber: 1 | 2 | 3): 1 | 2 | 4 {
  if (roundNumber === 1) return 1;
  if (roundNumber === 2) return 2;
  return 4;
}

export function createInitialKhammenState(params: {
  modeId: string;
  rules: KhammenRules;
  players: Array<{
    id: string;
    name: string;
    avatar: string;
    seatIndex: number;
    teamIndex: number;
    color?: string;
  }>;
  seed?: number;
  nowMs?: number;
}): KhammenState {
  const seed = params.seed ?? Math.floor(Math.random() * 1_000_000) + 1;
  const now = params.nowMs ?? Date.now();
  const isTeamMode = params.modeId.includes('v');
  const teamCount = isTeamMode
    ? new Set(params.players.map((p) => p.teamIndex)).size
    : 0;

  const players: KhammenPlayerState[] = params.players
    .slice()
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((p, idx) => {
      const assignedColor = isTeamMode
        ? KHAMMEN_TEAM_COLORS[p.teamIndex % KHAMMEN_TEAM_COLORS.length]
        : p.color && p.color.startsWith('#')
          ? p.color
          : KHAMMEN_PLAYER_COLORS[idx % KHAMMEN_PLAYER_COLORS.length];

      return {
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        seatIndex: p.seatIndex,
        teamIndex: p.teamIndex,
        color: assignedColor,
        roundAnswers: 0,
        totalPoints: 0,
        totalCorrectAnswers: 0,
        duplicateHits: 0,
        wrongGuesses: 0,
        fastestClaimMs: null,
      };
    });

  const firstQuestion = pickNextQuestion(params.rules.category, [], seed);

  return {
    gameId: 'khammen-al-jawab',
    seed,
    modeId: params.modeId,
    isTeamMode,
    teamCount,
    rules: params.rules,
    phase: 'playing',
    roundNumber: 1,
    multiplier: 1,
    currentQuestion: firstQuestion,
    cards: createEmptyCards(),
    players,
    roundStartedAt: now,
    roundEndsAt: now + params.rules.roundDurationSeconds * 1000,
    tiedPlayerIds: [],
    tiedTeamIndices: [],
    usedQuestionIds: [firstQuestion.id],
    roundHistory: [],
    lastFeedbackByPlayer: {},
    winnerPlayerIds: [],
    winnerTeamIndex: null,
    eventSeq: 1,
  };
}

function finalizeRound(
  state: KhammenState,
  now: number
): { state: KhammenState; events: GameEngineEvent[] } {
  const countsByPlayer: Record<string, number> = {};
  const countsByTeam: Record<number, number> = {};

  for (const p of state.players) {
    countsByPlayer[p.id] = p.roundAnswers;
    if (state.isTeamMode) {
      countsByTeam[p.teamIndex] = (countsByTeam[p.teamIndex] ?? 0) + p.roundAnswers;
    }
  }

  let winnerPlayerIds: string[] = [];
  let winnerTeamIndex: number | null = null;
  let tiedTeams: number[] = [];

  if (state.isTeamMode) {
    const eligibleTeams =
      state.phase === 'tiebreaker' && state.tiedTeamIndices.length > 0
        ? state.tiedTeamIndices
        : Object.keys(countsByTeam).map(Number);

    let maxTeamCount = 0;
    for (const t of eligibleTeams) {
      const c = countsByTeam[t] ?? 0;
      if (c > maxTeamCount) maxTeamCount = c;
    }

    if (maxTeamCount > 0) {
      tiedTeams = eligibleTeams.filter((t) => (countsByTeam[t] ?? 0) === maxTeamCount);
      if (tiedTeams.length > 1 && state.rules.tieBreaker === 'sudden_death' && state.phase === 'playing') {
        const tieQuestion = pickNextQuestion(
          state.rules.category,
          state.usedQuestionIds,
          state.seed
        );
        const tiedPIds = state.players
          .filter((p) => tiedTeams.includes(p.teamIndex))
          .map((p) => p.id);

        return {
          state: {
            ...state,
            phase: 'tiebreaker',
            currentQuestion: tieQuestion,
            cards: createEmptyCards(),
            players: state.players.map((p) => ({ ...p, roundAnswers: 0 })),
            roundStartedAt: now,
            roundEndsAt: now + 20_000,
            tiedPlayerIds: tiedPIds,
            tiedTeamIndices: tiedTeams,
            usedQuestionIds: [...state.usedQuestionIds, tieQuestion.id],
            eventSeq: state.eventSeq + 1,
          },
          events: [
            {
              type: 'swap',
              message: {
                ar: 'تعادل! تبدأ الآن جولة كسر التعادل السريعة (20 ثانية)',
                en: 'Tie! Quick 20-second tie-breaker round starts now!',
              },
            },
          ],
        };
      }

      if (tiedTeams.length === 1) {
        winnerTeamIndex = tiedTeams[0];
      }
      winnerPlayerIds = state.players
        .filter((p) => tiedTeams.includes(p.teamIndex))
        .map((p) => p.id);
    }
  } else {
    const eligiblePlayers =
      state.phase === 'tiebreaker' && state.tiedPlayerIds.length > 0
        ? state.players.filter((p) => state.tiedPlayerIds.includes(p.id))
        : state.players;

    let maxCount = 0;
    for (const p of eligiblePlayers) {
      if (p.roundAnswers > maxCount) maxCount = p.roundAnswers;
    }

    if (maxCount > 0) {
      const tied = eligiblePlayers.filter((p) => p.roundAnswers === maxCount);
      if (tied.length > 1 && state.rules.tieBreaker === 'sudden_death' && state.phase === 'playing') {
        const tieQuestion = pickNextQuestion(
          state.rules.category,
          state.usedQuestionIds,
          state.seed
        );
        return {
          state: {
            ...state,
            phase: 'tiebreaker',
            currentQuestion: tieQuestion,
            cards: createEmptyCards(),
            players: state.players.map((p) => ({ ...p, roundAnswers: 0 })),
            roundStartedAt: now,
            roundEndsAt: now + 20_000,
            tiedPlayerIds: tied.map((p) => p.id),
            tiedTeamIndices: [],
            usedQuestionIds: [...state.usedQuestionIds, tieQuestion.id],
            eventSeq: state.eventSeq + 1,
          },
          events: [
            {
              type: 'swap',
              message: {
                ar: 'تعادل! تبدأ الآن جولة كسر التعادل السريعة (20 ثانية)',
                en: 'Tie! Quick 20-second tie-breaker round starts now!',
              },
            },
          ],
        };
      }

      winnerPlayerIds = tied.map((p) => p.id);
    }
  }

  const pointsAwarded = winnerPlayerIds.length > 0 ? state.multiplier : 0;
  const updatedPlayers = state.players.map((p) =>
    winnerPlayerIds.includes(p.id)
      ? { ...p, totalPoints: p.totalPoints + pointsAwarded }
      : p
  );

  const revealedCards: KhammenCardState[] = state.cards.map((card, idx) => ({
    ...card,
    revealed: true,
    answerText: state.currentQuestion.answers[idx]?.display ?? card.answerText,
  }));

  const roundResult: KhammenRoundResult = {
    roundNumber: state.roundNumber,
    multiplier: state.multiplier,
    questionPrompt: state.currentQuestion.prompt,
    winnerPlayerIds,
    winnerTeamIndex,
    wasTieBreaker: state.phase === 'tiebreaker',
    countsByPlayer,
    countsByTeam,
    pointsAwarded,
    allAnswers: revealedCards.map((c) => ({
      index: c.index,
      display: c.answerText ?? '',
      claimedByPlayerId: c.claimedByPlayerId,
      claimedByTeamIndex: c.claimedByTeamIndex,
      claimedColor: c.claimedColor,
      claimedByName: c.claimedByName,
    })),
  };

  return {
    state: {
      ...state,
      phase: 'round_summary',
      cards: revealedCards,
      players: updatedPlayers,
      roundEndsAt: 0,
      roundHistory: [...state.roundHistory, roundResult],
      eventSeq: state.eventSeq + 1,
    },
    events: [
      {
        type: 'safe',
        message: {
          ar: `انتهت الجولة ${state.roundNumber}!`,
          en: `Round ${state.roundNumber} finished!`,
        },
      },
    ],
  };
}

export function applyKhammenAction(
  state: KhammenState,
  playerId: string,
  action: KhammenAction,
  nowMs?: number
): {
  state: KhammenState;
  events: GameEngineEvent[];
  error?: { ar: string; en: string };
} {
  const now = nowMs ?? Date.now();

  if (action.type === 'next_round') {
    if (state.phase !== 'round_summary') {
      return {
        state,
        events: [],
        error: { ar: 'الجولة لم تنته بعد', en: 'Round has not ended yet' },
      };
    }

    if (state.roundNumber >= 3) {
      let maxPts = -1;
      for (const p of state.players) {
        if (p.totalPoints > maxPts) maxPts = p.totalPoints;
      }
      let topPlayers = state.players.filter((p) => p.totalPoints === maxPts);
      // Tie-break match winner by totalCorrectAnswers if still tied on points
      if (topPlayers.length > 1) {
        const maxCorrect = Math.max(...topPlayers.map((p) => p.totalCorrectAnswers));
        topPlayers = topPlayers.filter((p) => p.totalCorrectAnswers === maxCorrect);
      }

      const winnerIds = topPlayers.map((p) => p.id);
      const winnerTeam =
        state.isTeamMode && topPlayers.length > 0 ? topPlayers[0].teamIndex : null;

      return {
        state: {
          ...state,
          phase: 'match_end',
          winnerPlayerIds: winnerIds,
          winnerTeamIndex: winnerTeam,
          eventSeq: state.eventSeq + 1,
        },
        events: [
          {
            type: 'win',
            actorId: winnerIds[0],
            message: {
              ar: 'انتهت المباراة! تم إعلان الفائز',
              en: 'Match finished! Winner announced',
            },
          },
        ],
      };
    }

    const nextRoundNum = (state.roundNumber + 1) as 2 | 3;
    const nextMultiplier = getMultiplierForRound(nextRoundNum);
    const nextQuestion = pickNextQuestion(
      state.rules.category,
      state.usedQuestionIds,
      state.seed
    );

    return {
      state: {
        ...state,
        phase: 'playing',
        roundNumber: nextRoundNum,
        multiplier: nextMultiplier,
        currentQuestion: nextQuestion,
        cards: createEmptyCards(),
        players: state.players.map((p) => ({ ...p, roundAnswers: 0 })),
        roundStartedAt: now,
        roundEndsAt: now + state.rules.roundDurationSeconds * 1000,
        tiedPlayerIds: [],
        tiedTeamIndices: [],
        usedQuestionIds: [...state.usedQuestionIds, nextQuestion.id],
        lastFeedbackByPlayer: {},
        eventSeq: state.eventSeq + 1,
      },
      events: [
        {
          type: 'deal',
          message: {
            ar: `بدأت الجولة ${nextRoundNum} (${nextMultiplier}x نقاط)!`,
            en: `Round ${nextRoundNum} (${nextMultiplier}x points) started!`,
          },
        },
      ],
    };
  }

  if (action.type === 'submit_guess') {
    if (state.phase !== 'playing' && state.phase !== 'tiebreaker') {
      return { state, events: [] };
    }

    const player = state.players.find((p) => p.id === playerId);
    if (!player) {
      return {
        state,
        events: [],
        error: { ar: 'اللاعب غير موجود في الغرفة', en: 'Player not found' },
      };
    }

    const nextSeq = state.eventSeq + 1;

    if (
      state.phase === 'tiebreaker' &&
      !state.tiedPlayerIds.includes(playerId)
    ) {
      return {
        state: {
          ...state,
          eventSeq: nextSeq,
          lastFeedbackByPlayer: {
            ...state.lastFeedbackByPlayer,
            [playerId]: {
              seq: nextSeq,
              status: 'locked',
              guess: action.guess,
            },
          },
        },
        events: [],
      };
    }

    const trimmed = action.guess.trim();
    if (!trimmed) {
      return { state, events: [] };
    }

    const match = matchQuestionAnswer(trimmed, state.currentQuestion);
    if (!match) {
      return {
        state: {
          ...state,
          eventSeq: nextSeq,
          players: state.players.map((p) =>
            p.id === playerId ? { ...p, wrongGuesses: p.wrongGuesses + 1 } : p
          ),
          lastFeedbackByPlayer: {
            ...state.lastFeedbackByPlayer,
            [playerId]: {
              seq: nextSeq,
              status: 'wrong',
              guess: trimmed,
            },
          },
        },
        events: [],
      };
    }

    const targetCard = state.cards[match.matchedIndex];
    if (targetCard.revealed) {
      return {
        state: {
          ...state,
          eventSeq: nextSeq,
          players: state.players.map((p) =>
            p.id === playerId ? { ...p, duplicateHits: p.duplicateHits + 1 } : p
          ),
          lastFeedbackByPlayer: {
            ...state.lastFeedbackByPlayer,
            [playerId]: {
              seq: nextSeq,
              status: 'duplicate',
              guess: trimmed,
              cardIndex: match.matchedIndex,
              matchedAnswer: targetCard.answerText ?? undefined,
              claimedByName: targetCard.claimedByName ?? undefined,
            },
          },
        },
        events: [],
      };
    }

    const claimMs = Math.max(0, now - state.roundStartedAt);
    const displayAnswer = state.currentQuestion.answers[match.matchedIndex].display;

    const updatedCards = state.cards.map((c, idx) =>
      idx === match.matchedIndex
        ? {
            ...c,
            revealed: true,
            answerText: displayAnswer,
            claimedByPlayerId: player.id,
            claimedByTeamIndex: player.teamIndex,
            claimedColor: player.color,
            claimedByName: player.name,
            claimedByAvatar: player.avatar,
            claimedAtMs: claimMs,
          }
        : c
    );

    const updatedPlayers = state.players.map((p) =>
      p.id === playerId
        ? {
            ...p,
            roundAnswers: p.roundAnswers + 1,
            totalCorrectAnswers: p.totalCorrectAnswers + 1,
            fastestClaimMs:
              p.fastestClaimMs === null
                ? claimMs
                : Math.min(p.fastestClaimMs, claimMs),
          }
        : p
    );

    const nextState: KhammenState = {
      ...state,
      cards: updatedCards,
      players: updatedPlayers,
      eventSeq: nextSeq,
      lastFeedbackByPlayer: {
        ...state.lastFeedbackByPlayer,
        [playerId]: {
          seq: nextSeq,
          status: 'correct',
          guess: trimmed,
          cardIndex: match.matchedIndex,
          matchedAnswer: displayAnswer,
        },
      },
    };

    const claimEvent: GameEngineEvent = {
      type: 'move',
      actorId: player.id,
      message: {
        ar: `${player.name} كشف: ${displayAnswer}`,
        en: `${player.name} revealed: ${displayAnswer}`,
      },
    };

    if (updatedCards.every((c) => c.revealed)) {
      const fin = finalizeRound(nextState, now);
      return {
        state: fin.state,
        events: [claimEvent, ...fin.events],
      };
    }

    return {
      state: nextState,
      events: [claimEvent],
    };
  }

  return { state, events: [] };
}

export function resolveKhammenTimeout(
  state: KhammenState,
  nowMs?: number
): { state: KhammenState; events: GameEngineEvent[] } {
  if (state.phase !== 'playing' && state.phase !== 'tiebreaker') {
    return { state, events: [] };
  }
  return finalizeRound(state, nowMs ?? Date.now());
}

export function sanitizeKhammenState(
  state: KhammenState,
  viewerPlayerId: string | null
): SanitizedKhammenState {
  // Never leak unrevealed answers to the client!
  const safeCards: KhammenCardState[] = state.cards.map((c) =>
    c.revealed
      ? c
      : {
          index: c.index,
          revealed: false,
          answerText: null,
          claimedByPlayerId: null,
          claimedByTeamIndex: null,
          claimedColor: null,
          claimedByName: null,
          claimedByAvatar: null,
          claimedAtMs: null,
        }
  );

  return {
    gameId: state.gameId,
    modeId: state.modeId,
    isTeamMode: state.isTeamMode,
    teamCount: state.teamCount,
    rules: state.rules,
    phase: state.phase,
    roundNumber: state.roundNumber,
    multiplier: state.multiplier,
    questionPrompt: state.currentQuestion.prompt,
    questionCategory: state.currentQuestion.category,
    cards: safeCards,
    players: state.players,
    roundStartedAt: state.roundStartedAt,
    roundEndsAt: state.roundEndsAt,
    tiedPlayerIds: state.tiedPlayerIds,
    tiedTeamIndices: state.tiedTeamIndices,
    roundHistory: state.roundHistory,
    myFeedback: viewerPlayerId ? state.lastFeedbackByPlayer[viewerPlayerId] ?? null : null,
    winnerPlayerIds: state.winnerPlayerIds,
    winnerTeamIndex: state.winnerTeamIndex,
    eventSeq: state.eventSeq,
  };
}

export function getKhammenMatchSummary(state: KhammenState): GameMatchSummary | null {
  if (state.phase !== 'match_end') return null;

  const playerKills: Record<string, number> = {};
  const playerBurns: Record<string, number> = {};

  for (const p of state.players) {
    playerKills[p.id] = p.totalCorrectAnswers;
    playerBurns[p.id] = p.totalPoints;
  }

  return {
    winnerPlayerIds: state.winnerPlayerIds,
    winnerTeamIndex: state.winnerTeamIndex,
    playerKills,
    playerBurns,
  };
}
