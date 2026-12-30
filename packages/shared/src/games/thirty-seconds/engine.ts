import type {
  GameEngineEvent,
  GameMatchSummary,
  GameModeOption,
} from '../../types/game-plugin.js';
import { THIRTY_SECONDS_CATEGORIES, THIRTY_SECONDS_QUESTIONS } from './questions.js';
import type {
  ThirtySecondsAction,
  ThirtySecondsCategory,
  ThirtySecondsFfaFailRule,
  ThirtySecondsPlayer,
  ThirtySecondsQuestion,
  ThirtySecondsRoundRecord,
  ThirtySecondsRules,
  ThirtySecondsState,
} from './types.js';

export const THIRTY_SECONDS_MODES: GameModeOption[] = [
  {
    id: '2p_ffa',
    label: { ar: '1 ضد 1', en: '1 vs 1' },
    description: { ar: 'تحدي ومزايدة مباشرة بين لاعبين', en: 'Head-to-head 2-player bidding duel' },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين (فردي)', en: '3 Players (FFA)' },
    description: { ar: 'مزايدة وتحدي فردي لـ 3 لاعبين', en: '3-player free-for-all' },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_2v2',
    label: { ar: 'فريقان (2 ضد 2)', en: '2 Teams (2v2)' },
    description: { ar: 'فريقان متنافسان من 4 لاعبين', en: 'Two teams of 2 players each' },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (فردي)', en: '4 Players (FFA)' },
    description: { ar: 'مزايدة وتحدي فردي لـ 4 لاعبين', en: '4-player free-for-all' },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '5p_ffa',
    label: { ar: '5 لاعبين (فردي)', en: '5 Players (FFA)' },
    description: { ar: 'مزايدة وتحدي فردي لـ 5 لاعبين', en: '5-player free-for-all' },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_3v3',
    label: { ar: 'فريقان (3 ضد 3)', en: '2 Teams (3v3)' },
    description: { ar: 'فريقان متنافسان من 6 لاعبين', en: 'Two teams of 3 players each' },
    playerCount: 6,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1, 0, 1],
  },
  {
    id: '6p_ffa',
    label: { ar: '6 لاعبين (فردي)', en: '6 Players (FFA)' },
    description: { ar: 'مزايدة وتحدي فردي لـ 6 لاعبين', en: '6-player free-for-all' },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
  {
    id: '7p_ffa',
    label: { ar: '7 لاعبين (فردي)', en: '7 Players (FFA)' },
    description: { ar: 'مزايدة وتحدي فردي لـ 7 لاعبين', en: '7-player free-for-all' },
    playerCount: 7,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    id: '8p_4v4',
    label: { ar: 'فريقان (4 ضد 4)', en: '2 Teams (4v4)' },
    description: { ar: 'فريقان متنافسان من 8 لاعبين', en: 'Two teams of 4 players each' },
    playerCount: 8,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1, 0, 1, 0, 1],
  },
  {
    id: '8p_ffa',
    label: { ar: '8 لاعبين (فردي)', en: '8 Players (FFA)' },
    description: { ar: 'مزايدة وتحدي فردي لـ 8 لاعبين', en: '8-player free-for-all' },
    playerCount: 8,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6, 7],
  },
];

export const DEFAULT_THIRTY_SECONDS_RULES: ThirtySecondsRules = {
  roundCount: 7,
  challengeSeconds: 30,
  biddingSeconds: 15,
  ffaFailRule: 'host_picks_challenger',
  cat_geography: true,
  cat_sports: true,
  cat_food: true,
  cat_history: true,
  cat_culture: true,
  cat_science: true,
  cat_daily: true,
  cat_entertainment: true,
  allowUndo: true,
};

export function normalizeThirtySecondsRules(raw: Record<string, unknown>): ThirtySecondsRules {
  const roundCount = [5, 7, 10, 15].includes(Number(raw.roundCount))
    ? Number(raw.roundCount)
    : DEFAULT_THIRTY_SECONDS_RULES.roundCount;

  const challengeSeconds = [20, 30, 45].includes(Number(raw.challengeSeconds))
    ? Number(raw.challengeSeconds)
    : DEFAULT_THIRTY_SECONDS_RULES.challengeSeconds;

  const biddingSeconds = [0, 10, 15, 20].includes(Number(raw.biddingSeconds))
    ? Number(raw.biddingSeconds)
    : DEFAULT_THIRTY_SECONDS_RULES.biddingSeconds;

  const validFailRules: ThirtySecondsFfaFailRule[] = ['host_picks_challenger', 'others_get_one', 'no_points'];
  const ffaFailRule = validFailRules.includes(raw.ffaFailRule as ThirtySecondsFfaFailRule)
    ? (raw.ffaFailRule as ThirtySecondsFfaFailRule)
    : DEFAULT_THIRTY_SECONDS_RULES.ffaFailRule;

  return {
    roundCount,
    challengeSeconds,
    biddingSeconds,
    ffaFailRule,
    cat_geography: raw.cat_geography !== false,
    cat_sports: raw.cat_sports !== false,
    cat_food: raw.cat_food !== false,
    cat_history: raw.cat_history !== false,
    cat_culture: raw.cat_culture !== false,
    cat_science: raw.cat_science !== false,
    cat_daily: raw.cat_daily !== false,
    cat_entertainment: raw.cat_entertainment !== false,
    allowUndo: raw.allowUndo !== false,
  };
}

export function computeBidPoints(bidTarget: number): number {
  const safe = Math.max(1, Math.floor(bidTarget));
  return Math.max(1, Math.floor(safe / 10));
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  const rand = mulberry32(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildFilteredDeck(rules: ThirtySecondsRules, seed: number): ThirtySecondsQuestion[] {
  const enabledCats = new Set<ThirtySecondsCategory>();
  for (const cat of THIRTY_SECONDS_CATEGORIES) {
    if (rules[cat.ruleKey]) {
      enabledCats.add(cat.id);
    }
  }
  const pool =
    enabledCats.size > 0
      ? THIRTY_SECONDS_QUESTIONS.filter((q) => enabledCats.has(q.category))
      : THIRTY_SECONDS_QUESTIONS;
  return shuffleWithSeed(pool, seed);
}

function drawNextQuestion(
  deck: ThirtySecondsQuestion[],
  usedIds: string[],
  rules: ThirtySecondsRules,
  seed: number,
): { question: ThirtySecondsQuestion; deck: ThirtySecondsQuestion[]; usedIds: string[] } {
  const usedSet = new Set(usedIds);
  let available = deck.filter((q) => !usedSet.has(q.id));
  if (available.length === 0) {
    available = buildFilteredDeck(rules, seed + usedIds.length + 1);
    const [first, ...rest] = available;
    return {
      question: first,
      deck: rest,
      usedIds: [first.id],
    };
  }
  const [first, ...rest] = available;
  return {
    question: first,
    deck: rest,
    usedIds: [...usedIds, first.id],
  };
}

export function createInitialThirtySecondsState(params: {
  modeId: string;
  rules: ThirtySecondsRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
  seed?: number;
}): ThirtySecondsState {
  const mode = THIRTY_SECONDS_MODES.find((m) => m.id === params.modeId) ?? THIRTY_SECONDS_MODES[0];
  const rules = normalizeThirtySecondsRules(params.rules as unknown as Record<string, unknown>);
  const seed = params.seed ?? Math.floor(Date.now() % 2147483647);

  const players: ThirtySecondsPlayer[] = [...params.players]
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      color: p.color ?? '#3B82F6',
      score: 0,
      challengesWon: 0,
      challengesFailed: 0,
      highestBidWon: 0,
    }));

  const initialDeck = buildFilteredDeck(rules, seed);
  const drawn = drawNextQuestion(initialDeck, [], rules, seed);
  const now = Date.now();

  return {
    phase: 'bidding',
    modeId: mode.id,
    teamCount: mode.teamCount,
    rules,
    players,
    teamScores: mode.teamCount > 0 ? Array(mode.teamCount).fill(0) : [],
    roundNumber: 1,
    totalRounds: rules.roundCount,
    currentQuestion: drawn.question,
    usedQuestionIds: drawn.usedIds,
    questionDeck: drawn.deck,
    selectedBidderId: players[0]?.id ?? null,
    selectedBidTarget: 5,
    selectedChallengerId: null,
    biddingEndsAt: rules.biddingSeconds > 0 ? now + rules.biddingSeconds * 1000 : 0,
    executorId: null,
    challengerId: null,
    activeBidTarget: 5,
    countedItems: 0,
    challengeEndsAt: 0,
    lastRoundResult: null,
    history: [],
    winnerPlayerIds: [],
    winnerTeamIndex: null,
    statusMessage: {
      ar: 'الجولة 1 — زايدوا شفهياً ثم اختر المزاود والعدد!',
      en: 'Round 1 — Bid out loud, then pick the bidder and target!',
    },
    seed,
  };
}

function finalizeMatchWinners(state: ThirtySecondsState): {
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
} {
  if (state.teamCount > 0) {
    const maxTeamScore = Math.max(...state.teamScores);
    const winningTeams = state.teamScores
      .map((s, idx) => ({ s, idx }))
      .filter((t) => t.s === maxTeamScore);
    const winnerTeamIndex = winningTeams.length === 1 ? winningTeams[0].idx : null;
    const winnerPlayerIds = state.players
      .filter((p) => winningTeams.some((wt) => wt.idx === p.teamIndex))
      .map((p) => p.id);
    return { winnerPlayerIds, winnerTeamIndex };
  }

  const maxScore = Math.max(...state.players.map((p) => p.score));
  const winnerPlayerIds = state.players.filter((p) => p.score === maxScore).map((p) => p.id);
  return { winnerPlayerIds, winnerTeamIndex: null };
}

function resolveChallengeOutcome(
  state: ThirtySecondsState,
  succeeded: boolean,
  explicitChallengerId?: string | null,
): { state: ThirtySecondsState; events: GameEngineEvent[] } {
  const executor = state.players.find((p) => p.id === state.executorId);
  if (!executor) {
    return { state, events: [] };
  }

  const bidPts = computeBidPoints(state.activeBidTarget);
  const nextPlayers = state.players.map((p) => ({ ...p }));
  const nextTeamScores = [...state.teamScores];
  const execMut = nextPlayers.find((p) => p.id === executor.id)!;

  let awardedToSide: ThirtySecondsRoundRecord['awardedToSide'] = 'none';
  let awardedTeamIndex: number | null = null;
  let awardedPlayerIds: string[] = [];
  let pointsAwarded = 0;
  let resolvedChallengerId: string | null = null;

  if (succeeded) {
    execMut.challengesWon += 1;
    execMut.highestBidWon = Math.max(execMut.highestBidWon, state.activeBidTarget);
    execMut.score += bidPts;
    pointsAwarded = bidPts;
    awardedToSide = 'executor';
    awardedPlayerIds = [execMut.id];
    if (state.teamCount > 0) {
      nextTeamScores[execMut.teamIndex] = (nextTeamScores[execMut.teamIndex] ?? 0) + bidPts;
      awardedTeamIndex = execMut.teamIndex;
    }
  } else {
    execMut.challengesFailed += 1;

    if (state.teamCount > 0) {
      // 2-team mode: opposing team gets the bid points
      const otherTeam = execMut.teamIndex === 0 ? 1 : 0;
      nextTeamScores[otherTeam] = (nextTeamScores[otherTeam] ?? 0) + bidPts;
      const otherTeamPlayers = nextPlayers.filter((p) => p.teamIndex === otherTeam);
      for (const op of otherTeamPlayers) {
        op.score += bidPts;
      }
      awardedToSide = 'challenger';
      awardedTeamIndex = otherTeam;
      awardedPlayerIds = otherTeamPlayers.map((p) => p.id);
      pointsAwarded = bidPts;
      resolvedChallengerId = otherTeamPlayers[0]?.id ?? null;
    } else if (nextPlayers.length === 2) {
      // 1v1: opponent automatically gets the bid points
      const opponent = nextPlayers.find((p) => p.id !== execMut.id);
      if (opponent) {
        opponent.score += bidPts;
        awardedToSide = 'challenger';
        awardedPlayerIds = [opponent.id];
        pointsAwarded = bidPts;
        resolvedChallengerId = opponent.id;
      }
    } else {
      // 3-8 FFA: apply ffaFailRule
      const failRule = state.rules.ffaFailRule;
      if (failRule === 'host_picks_challenger') {
        const candidateId =
          explicitChallengerId !== undefined ? explicitChallengerId : state.selectedChallengerId;
        const challenger = nextPlayers.find((p) => p.id === candidateId && p.id !== execMut.id);
        if (challenger) {
          challenger.score += bidPts;
          awardedToSide = 'challenger';
          awardedPlayerIds = [challenger.id];
          pointsAwarded = bidPts;
          resolvedChallengerId = challenger.id;
        }
      } else if (failRule === 'others_get_one') {
        const others = nextPlayers.filter((p) => p.id !== execMut.id);
        for (const op of others) {
          op.score += 1;
        }
        awardedToSide = 'others';
        awardedPlayerIds = others.map((p) => p.id);
        pointsAwarded = 1;
      }
    }
  }

  const record: ThirtySecondsRoundRecord = {
    roundNumber: state.roundNumber,
    question: state.currentQuestion,
    executorId: execMut.id,
    challengerId: resolvedChallengerId,
    bidTarget: state.activeBidTarget,
    counted: state.countedItems,
    succeeded,
    pointsAwarded,
    awardedToSide,
    awardedTeamIndex,
    awardedPlayerIds,
  };

  const isFinalRound = state.roundNumber >= state.totalRounds;
  const baseNext: ThirtySecondsState = {
    ...state,
    phase: isFinalRound ? 'finished' : 'round_result',
    players: nextPlayers,
    teamScores: nextTeamScores,
    lastRoundResult: record,
    history: [...state.history, record],
    challengeEndsAt: 0,
    biddingEndsAt: 0,
  };

  if (isFinalRound) {
    const winners = finalizeMatchWinners(baseNext);
    baseNext.winnerPlayerIds = winners.winnerPlayerIds;
    baseNext.winnerTeamIndex = winners.winnerTeamIndex;
    baseNext.statusMessage = succeeded
      ? {
          ar: `انتهت المباراة! نجح ${execMut.name} في الجولة الأخيرة!`,
          en: `Match over! ${execMut.name} succeeded in the final round!`,
        }
      : {
          ar: `انتهت المباراة! أخفق ${execMut.name} في الجولة الأخيرة.`,
          en: `Match over! ${execMut.name} failed in the final round.`,
        };
    return {
      state: baseNext,
      events: [
        {
          type: 'win',
          actorId: winners.winnerPlayerIds[0],
          message: baseNext.statusMessage,
        },
      ],
    };
  }

  baseNext.statusMessage = succeeded
    ? {
        ar: `كفو! ${execMut.name} حقق التحدي وكسب ${pointsAwarded} ${pointsAwarded === 1 ? 'نقطة' : 'نقاط'}.`,
        en: `${execMut.name} completed the challenge for ${pointsAwarded} pt(s)!`,
      }
    : {
        ar: `انتهى الوقت! أخفق ${execMut.name} في إكمال ${state.activeBidTarget}.`,
        en: `Time's up! ${execMut.name} failed to reach ${state.activeBidTarget}.`,
      };

  return {
    state: baseNext,
    events: [
      {
        type: succeeded ? 'safe' : 'burn',
        actorId: execMut.id,
        message: baseNext.statusMessage,
      },
    ],
  };
}

export function applyThirtySecondsAction(
  state: ThirtySecondsState,
  _playerId: string,
  action: ThirtySecondsAction,
): { state: ThirtySecondsState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  if (state.phase === 'finished') {
    return {
      state,
      events: [],
      error: { ar: 'انتهت المباراة بالفعل', en: 'Match already finished' },
    };
  }

  switch (action.type) {
    case 'select_bidder': {
      if (state.phase !== 'bidding') return { state, events: [] };
      const exists = state.players.some((p) => p.id === action.playerId);
      if (!exists) return { state, events: [] };
      const nextChallenger =
        state.selectedChallengerId === action.playerId ? null : state.selectedChallengerId;
      return {
        state: {
          ...state,
          selectedBidderId: action.playerId,
          selectedChallengerId: nextChallenger,
        },
        events: [],
      };
    }

    case 'set_bid_target': {
      if (state.phase !== 'bidding') return { state, events: [] };
      const target = Math.max(1, Math.min(99, Math.floor(action.target)));
      return {
        state: {
          ...state,
          selectedBidTarget: target,
        },
        events: [],
      };
    }

    case 'select_challenger': {
      if (state.phase !== 'bidding' && state.phase !== 'challenge') {
        return { state, events: [] };
      }
      if (action.playerId !== null) {
        const valid = state.players.some(
          (p) =>
            p.id === action.playerId &&
            p.id !== (state.phase === 'challenge' ? state.executorId : state.selectedBidderId),
        );
        if (!valid) return { state, events: [] };
      }
      return {
        state: {
          ...state,
          selectedChallengerId: action.playerId,
          challengerId: state.phase === 'challenge' ? action.playerId : state.challengerId,
        },
        events: [],
      };
    }

    case 'skip_question': {
      if (state.phase !== 'bidding') return { state, events: [] };
      const drawn = drawNextQuestion(
        state.questionDeck,
        state.usedQuestionIds,
        state.rules,
        state.seed,
      );
      const now = Date.now();
      return {
        state: {
          ...state,
          currentQuestion: drawn.question,
          questionDeck: drawn.deck,
          usedQuestionIds: drawn.usedIds,
          biddingEndsAt: state.rules.biddingSeconds > 0 ? now + state.rules.biddingSeconds * 1000 : 0,
          statusMessage: {
            ar: 'تم تغيير السؤال — ابدؤوا المزايدة!',
            en: 'Question skipped — start bidding!',
          },
        },
        events: [
          {
            type: 'deal',
            message: { ar: 'تم تبديل السؤال', en: 'Question swapped' },
          },
        ],
      };
    }

    case 'start_challenge': {
      if (state.phase !== 'bidding') return { state, events: [] };
      const bidderId = action.bidderId ?? state.selectedBidderId ?? state.players[0]?.id ?? null;
      const bidder = state.players.find((p) => p.id === bidderId);
      if (!bidder) {
        return {
          state,
          events: [],
          error: { ar: 'اختر المزاود أولاً', en: 'Select the bidder first' },
        };
      }
      const target = Math.max(1, Math.min(99, Math.floor(action.bidTarget ?? state.selectedBidTarget)));
      const now = Date.now();
      const challengerId =
        state.selectedChallengerId && state.selectedChallengerId !== bidder.id
          ? state.selectedChallengerId
          : null;

      return {
        state: {
          ...state,
          phase: 'challenge',
          executorId: bidder.id,
          challengerId,
          selectedChallengerId: challengerId,
          activeBidTarget: target,
          selectedBidTarget: target,
          countedItems: 0,
          biddingEndsAt: 0,
          challengeEndsAt: now + state.rules.challengeSeconds * 1000,
          statusMessage: {
            ar: `بدأ التحدي! ${bidder.name} يجب أن يعدّد ${target} خلال ${state.rules.challengeSeconds} ثانية!`,
            en: `Challenge started! ${bidder.name} must name ${target} in ${state.rules.challengeSeconds}s!`,
          },
        },
        events: [
          {
            type: 'move',
            actorId: bidder.id,
            message: {
              ar: `${bidder.name} بدأ التحدي على ${target}`,
              en: `${bidder.name} started the challenge for ${target}`,
            },
          },
        ],
      };
    }

    case 'increment_count': {
      if (state.phase !== 'challenge') return { state, events: [] };
      const delta = action.delta ?? 1;
      const nextCount = Math.max(0, Math.min(199, state.countedItems + delta));
      return {
        state: {
          ...state,
          countedItems: nextCount,
        },
        events: [],
      };
    }

    case 'set_count': {
      if (state.phase !== 'challenge') return { state, events: [] };
      const nextCount = Math.max(0, Math.min(199, Math.floor(action.count)));
      return {
        state: {
          ...state,
          countedItems: nextCount,
        },
        events: [],
      };
    }

    case 'resolve_challenge': {
      if (state.phase !== 'challenge') return { state, events: [] };
      return resolveChallengeOutcome(state, action.succeeded, action.challengerId);
    }

    case 'next_round': {
      if (state.phase !== 'round_result') return { state, events: [] };
      const nextRoundNumber = state.roundNumber + 1;
      const drawn = drawNextQuestion(
        state.questionDeck,
        state.usedQuestionIds,
        state.rules,
        state.seed,
      );
      const nextDefaultBidder =
        state.players[(nextRoundNumber - 1) % state.players.length]?.id ?? state.players[0]?.id ?? null;
      const now = Date.now();

      return {
        state: {
          ...state,
          phase: 'bidding',
          roundNumber: nextRoundNumber,
          currentQuestion: drawn.question,
          questionDeck: drawn.deck,
          usedQuestionIds: drawn.usedIds,
          selectedBidderId: nextDefaultBidder,
          selectedBidTarget: 5,
          selectedChallengerId: null,
          biddingEndsAt: state.rules.biddingSeconds > 0 ? now + state.rules.biddingSeconds * 1000 : 0,
          executorId: null,
          challengerId: null,
          countedItems: 0,
          challengeEndsAt: 0,
          statusMessage: {
            ar: `الجولة ${nextRoundNumber} — زايدوا شفهياً ثم اختر المزاود والعدد!`,
            en: `Round ${nextRoundNumber} — Bid out loud, then pick the bidder and target!`,
          },
        },
        events: [
          {
            type: 'deal',
            message: {
              ar: `بدأت الجولة ${nextRoundNumber}`,
              en: `Round ${nextRoundNumber} started`,
            },
          },
        ],
      };
    }

    default:
      return { state, events: [] };
  }
}

export function resolveThirtySecondsTimeout(state: ThirtySecondsState): {
  state: ThirtySecondsState;
  events: GameEngineEvent[];
} {
  if (state.phase === 'bidding') {
    if (state.selectedBidderId && state.selectedBidTarget >= 1) {
      return applyThirtySecondsAction(state, state.selectedBidderId, {
        type: 'start_challenge',
        bidderId: state.selectedBidderId,
        bidTarget: state.selectedBidTarget,
      });
    }
    return applyThirtySecondsAction(state, state.players[0]?.id ?? '', {
      type: 'skip_question',
    });
  }

  if (state.phase === 'challenge') {
    const succeeded = state.countedItems >= state.activeBidTarget;
    return resolveChallengeOutcome(state, succeeded);
  }

  return { state, events: [] };
}

export function getThirtySecondsTurnTimerSeconds(
  rules: ThirtySecondsRules,
  state?: ThirtySecondsState,
): number {
  if (!state) return 0;
  if (state.phase === 'bidding') {
    if (rules.biddingSeconds <= 0 || state.biddingEndsAt <= 0) return 0;
    return Math.max(1, Math.ceil((state.biddingEndsAt - Date.now()) / 1000));
  }
  if (state.phase === 'challenge') {
    if (state.challengeEndsAt <= 0) return rules.challengeSeconds;
    return Math.max(1, Math.ceil((state.challengeEndsAt - Date.now()) / 1000));
  }
  return 0;
}

export function sanitizeThirtySecondsState(
  state: ThirtySecondsState,
  _viewerPlayerId: string | null,
): ThirtySecondsState {
  // Public party game: all players see the same synchronized board
  return state;
}

export function getThirtySecondsMatchSummary(state: ThirtySecondsState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;
  const playerKills: Record<string, number> = {};
  const playerBurns: Record<string, number> = {};
  for (const p of state.players) {
    playerKills[p.id] = p.score;
    playerBurns[p.id] = p.challengesFailed;
  }
  return {
    winnerPlayerIds: state.winnerPlayerIds,
    winnerTeamIndex: state.winnerTeamIndex,
    playerKills,
    playerBurns,
  };
}
