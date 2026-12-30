import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import { getOsloubQuestionsByCategory } from './questions/index.js';
import type {
  OsloubSahAction,
  OsloubSahCategoryId,
  OsloubSahPlayer,
  OsloubSahQuestion,
  OsloubSahRoundAssignment,
  OsloubSahRoundScoreDelta,
  OsloubSahRoundState,
  OsloubSahRules,
  OsloubSahState,
  SanitizedOsloubSahState,
} from './types.js';

export const DEFAULT_OSLOUB_RULES: OsloubSahRules = {
  category: 'all',
  totalRounds: '5',
  discussionMode: 'open',
  discussionSeconds: '180',
  scoringPreset: 'standard',
  pointsPerFooled: 100,
  pointsPerCorrectVote: 100,
  pointsPerTruthConvinced: 100,
  majorityTruthBonus: 50,
};

const VALID_CATEGORIES = new Set<OsloubSahCategoryId>([
  'all',
  'weird',
  'history',
  'science',
  'laws',
  'words',
]);

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export function normalizeOsloubRules(raw: Record<string, unknown>): OsloubSahRules {
  const category =
    typeof raw.category === 'string' && VALID_CATEGORIES.has(raw.category as OsloubSahCategoryId)
      ? (raw.category as OsloubSahCategoryId)
      : DEFAULT_OSLOUB_RULES.category;

  const totalRounds =
    typeof raw.totalRounds === 'string' && ['3', '5', '7', '10'].includes(raw.totalRounds)
      ? raw.totalRounds
      : DEFAULT_OSLOUB_RULES.totalRounds;

  const discussionMode =
    raw.discussionMode === 'per_player' || raw.discussionMode === 'open'
      ? raw.discussionMode
      : DEFAULT_OSLOUB_RULES.discussionMode;

  const rawSecs = String(raw.discussionSeconds ?? '');
  const validOpenSecs = ['120', '180', '240'];
  const validTurnSecs = ['20', '30', '45', '60'];
  let discussionSeconds =
    discussionMode === 'per_player'
      ? validTurnSecs.includes(rawSecs)
        ? rawSecs
        : '30'
      : validOpenSecs.includes(rawSecs)
        ? rawSecs
        : '180';

  if (discussionMode === 'open' && typeof raw.openDiscussionSeconds === 'string' && validOpenSecs.includes(raw.openDiscussionSeconds)) {
    discussionSeconds = raw.openDiscussionSeconds;
  }
  if (discussionMode === 'per_player' && typeof raw.perPlayerSeconds === 'string' && validTurnSecs.includes(raw.perPlayerSeconds)) {
    discussionSeconds = raw.perPlayerSeconds;
  }

  const scoringPreset =
    raw.scoringPreset === 'high_stakes' || raw.scoringPreset === 'standard'
      ? raw.scoringPreset
      : DEFAULT_OSLOUB_RULES.scoringPreset;

  const presetDefaults =
    scoringPreset === 'high_stakes'
      ? { fooled: 200, vote: 150, convinced: 150, bonus: 100 }
      : { fooled: 100, vote: 100, convinced: 100, bonus: 50 };

  return {
    category,
    totalRounds,
    discussionMode,
    discussionSeconds,
    scoringPreset,
    pointsPerFooled: clampInt(raw.pointsPerFooled, 50, 500, presetDefaults.fooled),
    pointsPerCorrectVote: clampInt(raw.pointsPerCorrectVote, 50, 500, presetDefaults.vote),
    pointsPerTruthConvinced: clampInt(raw.pointsPerTruthConvinced, 50, 500, presetDefaults.convinced),
    majorityTruthBonus: clampInt(raw.majorityTruthBonus, 0, 300, presetDefaults.bonus),
  };
}

function createRng(seed: number): () => number {
  let s = (seed >>> 0) || 123456789;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return ((s >>> 0) % 1000000) / 1000000;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function pickQuestion(
  category: OsloubSahCategoryId,
  usedIds: string[],
  rng: () => number,
): { question: OsloubSahQuestion; nextUsedIds: string[] } {
  const pool = getOsloubQuestionsByCategory(category);
  const usedSet = new Set(usedIds);
  let available = pool.filter((q) => !usedSet.has(q.id));
  let nextUsedIds = [...usedIds];
  if (available.length === 0) {
    available = pool;
    nextUsedIds = [];
  }
  const idx = Math.floor(rng() * available.length);
  const question = available[idx] ?? pool[0];
  nextUsedIds.push(question.id);
  return { question, nextUsedIds };
}

function buildRoundState(
  roundNumber: number,
  players: OsloubSahPlayer[],
  rules: OsloubSahRules,
  usedIds: string[],
  seed: number,
): { round: OsloubSahRoundState; nextUsedIds: string[] } {
  const rng = createRng(seed + roundNumber * 7919);
  const { question, nextUsedIds } = pickQuestion(rules.category, usedIds, rng);

  const playerIds = players.map((p) => p.id);
  const rotatedOrder = [
    ...playerIds.slice((roundNumber - 1) % playerIds.length),
    ...playerIds.slice(0, (roundNumber - 1) % playerIds.length),
  ];

  // Pick one random truth-teller
  const truthIndex = Math.floor(rng() * players.length);
  const truthPlayerId = players[truthIndex].id;

  const wrongPool = shuffleWithRng(question.wrongAnswers, rng);
  let wrongCursor = 0;

  const rawAssignments: OsloubSahRoundAssignment[] = players.map((p) => {
    if (p.id === truthPlayerId) {
      return {
        playerId: p.id,
        answer: question.correctAnswer,
        isCorrect: true,
      };
    }
    const wrong = wrongPool[wrongCursor % wrongPool.length];
    wrongCursor += 1;
    return {
      playerId: p.id,
      answer: wrong,
      isCorrect: false,
    };
  });

  // Shuffle display order of assignments so truth-teller position is unpredictable
  const assignments = shuffleWithRng(rawAssignments, rng);

  return {
    round: {
      roundNumber,
      questionId: question.id,
      category: question.category,
      question: question.question,
      correctAnswer: question.correctAnswer,
      fact: question.fact,
      assignments,
      speakerOrder: rotatedOrder,
      currentSpeakerIndex: 0,
      readyPlayerIds: [],
      votes: {},
      localVoterIndex: 0,
      roundDeltas: [],
    },
    nextUsedIds,
  };
}

function finalizeVotingAndScore(state: OsloubSahState): {
  state: OsloubSahState;
  events: GameEngineEvent[];
} {
  const { round, rules } = state;
  const truthAssignment = round.assignments.find((a) => a.isCorrect);
  const truthPlayerId = truthAssignment?.playerId ?? '';

  // Count votes received by each player
  const votesReceived: Record<string, number> = {};
  for (const p of state.players) {
    votesReceived[p.id] = 0;
  }
  for (const targetId of Object.values(round.votes)) {
    votesReceived[targetId] = (votesReceived[targetId] ?? 0) + 1;
  }

  const otherPlayersCount = Math.max(1, state.players.length - 1);
  const truthConvincedCount = votesReceived[truthPlayerId] ?? 0;
  const majorityThreshold = Math.floor(otherPlayersCount / 2) + 1;
  const majorityBonusAwarded = truthConvincedCount >= majorityThreshold && rules.majorityTruthBonus > 0;

  const roundDeltas: OsloubSahRoundScoreDelta[] = state.players.map((p) => {
    const isTruth = p.id === truthPlayerId;
    const votedTarget = round.votes[p.id];
    const votedCorrectly = votedTarget === truthPlayerId;

    let delta = 0;
    let fooledCount = 0;
    let convincedCount = 0;
    let gotMajorityBonus = false;

    if (votedCorrectly) {
      delta += rules.pointsPerCorrectVote;
    }

    if (isTruth) {
      convincedCount = truthConvincedCount;
      delta += convincedCount * rules.pointsPerTruthConvinced;
      if (majorityBonusAwarded) {
        delta += rules.majorityTruthBonus;
        gotMajorityBonus = true;
      }
    } else {
      fooledCount = votesReceived[p.id] ?? 0;
      delta += fooledCount * rules.pointsPerFooled;
    }

    return {
      playerId: p.id,
      delta,
      fooledCount,
      votedCorrectly,
      convincedCount,
      majorityBonusAwarded: gotMajorityBonus,
    };
  });

  const deltaMap = new Map(roundDeltas.map((d) => [d.playerId, d]));

  const updatedPlayers = state.players.map((p) => {
    const d = deltaMap.get(p.id);
    if (!d) return p;
    return {
      ...p,
      score: p.score + d.delta,
      fooledTotal: p.fooledTotal + d.fooledCount,
      correctVotesTotal: p.correctVotesTotal + (d.votedCorrectly ? 1 : 0),
      truthConvincedTotal: p.truthConvincedTotal + d.convincedCount,
    };
  });

  const nextState: OsloubSahState = {
    ...state,
    players: updatedPlayers,
    phase: 'reveal',
    phaseStartedAt: Date.now(),
    turnCount: state.turnCount + 1,
    round: {
      ...round,
      roundDeltas,
    },
  };

  return {
    state: nextState,
    events: [
      {
        type: 'safe',
        actorId: truthPlayerId,
        message: {
          ar: `انتهى التصويت! تم كشف الحقيقة للجولة ${round.roundNumber}.`,
          en: `Voting complete! Truth revealed for round ${round.roundNumber}.`,
        },
      },
    ],
  };
}

export function createInitialOsloubState(params: {
  modeId: string;
  rules: OsloubSahRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
  seed?: number;
}): OsloubSahState {
  const rules = normalizeOsloubRules(params.rules as unknown as Record<string, unknown>);
  const totalRounds = clampInt(rules.totalRounds, 1, 15, 5);
  const seed = params.seed ?? Date.now();

  const players: OsloubSahPlayer[] = params.players.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    seatIndex: p.seatIndex,
    score: 0,
    fooledTotal: 0,
    correctVotesTotal: 0,
    truthConvincedTotal: 0,
  }));

  const { round, nextUsedIds } = buildRoundState(1, players, rules, [], seed);

  return {
    modeId: params.modeId,
    rules,
    players,
    phase: 'distribute',
    currentRound: 1,
    totalRounds,
    usedQuestionIds: nextUsedIds,
    round,
    winnerIds: [],
    phaseStartedAt: Date.now(),
    turnCount: 0,
  };
}

export function applyOsloubAction(
  state: OsloubSahState,
  playerId: string,
  action: OsloubSahAction,
): { state: OsloubSahState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  if (state.phase === 'finished') {
    return {
      state,
      events: [],
      error: { ar: 'انتهت المباراة بالفعل.', en: 'Match is already finished.' },
    };
  }

  switch (action.type) {
    case 'mark_ready': {
      if (state.phase !== 'distribute') {
        return {
          state,
          events: [],
          error: { ar: 'تم تجاوز مرحلة توزيع الإجابات.', en: 'Distribution phase has already ended.' },
        };
      }
      const targetId = action.playerId ?? playerId;
      if (!state.players.some((p) => p.id === targetId)) {
        return {
          state,
          events: [],
          error: { ar: 'اللاعب غير موجود.', en: 'Player not found.' },
        };
      }
      const readySet = new Set(state.round.readyPlayerIds);
      readySet.add(targetId);
      const readyPlayerIds = Array.from(readySet);

      const allReady = readyPlayerIds.length >= state.players.length;
      if (allReady) {
        return {
          state: {
            ...state,
            phase: 'discussion',
            phaseStartedAt: Date.now(),
            turnCount: state.turnCount + 1,
            round: {
              ...state.round,
              readyPlayerIds,
            },
          },
          events: [
            {
              type: 'deal',
              message: {
                ar: 'استلم الجميع إجاباتهم السرية — بدأت مرحلة الدفاع والإقناع!',
                en: 'Everyone received their secret answer — discussion started!',
              },
            },
          ],
        };
      }

      return {
        state: {
          ...state,
          turnCount: state.turnCount + 1,
          round: {
            ...state.round,
            readyPlayerIds,
          },
        },
        events: [],
      };
    }

    case 'start_discussion': {
      if (state.phase !== 'distribute') {
        return {
          state,
          events: [],
          error: { ar: 'النقاش بدأ بالفعل.', en: 'Discussion has already started.' },
        };
      }
      return {
        state: {
          ...state,
          phase: 'discussion',
          phaseStartedAt: Date.now(),
          turnCount: state.turnCount + 1,
          round: {
            ...state.round,
            readyPlayerIds: state.players.map((p) => p.id),
          },
        },
        events: [
          {
            type: 'deal',
            actorId: playerId,
            message: {
              ar: 'بدأت مرحلة الدفاع والإقناع!',
              en: 'The pitch & discussion phase has started!',
            },
          },
        ],
      };
    }

    case 'next_speaker': {
      if (state.phase !== 'discussion') {
        return {
          state,
          events: [],
          error: { ar: 'اللعبة ليست في مرحلة النقاش.', en: 'Game is not in discussion phase.' },
        };
      }
      const nextIndex = state.round.currentSpeakerIndex + 1;
      if (nextIndex >= state.round.speakerOrder.length) {
        return {
          state: {
            ...state,
            phase: 'voting',
            phaseStartedAt: Date.now(),
            turnCount: state.turnCount + 1,
          },
          events: [
            {
              type: 'move',
              message: {
                ar: 'انتهت أدوار الدفاع — حان وقت التصويت!',
                en: 'All pitches complete — time to vote!',
              },
            },
          ],
        };
      }
      return {
        state: {
          ...state,
          phaseStartedAt: Date.now(),
          turnCount: state.turnCount + 1,
          round: {
            ...state.round,
            currentSpeakerIndex: nextIndex,
          },
        },
        events: [],
      };
    }

    case 'start_voting': {
      if (state.phase !== 'discussion') {
        return {
          state,
          events: [],
          error: { ar: 'لا يمكن بدء التصويت الآن.', en: 'Cannot start voting right now.' },
        };
      }
      return {
        state: {
          ...state,
          phase: 'voting',
          phaseStartedAt: Date.now(),
          turnCount: state.turnCount + 1,
        },
        events: [
          {
            type: 'move',
            actorId: playerId,
            message: {
              ar: 'انتهى النقاش — بدأ التصويت السري!',
              en: 'Discussion ended — secret voting started!',
            },
          },
        ],
      };
    }

    case 'cast_vote': {
      if (state.phase !== 'voting') {
        return {
          state,
          events: [],
          error: { ar: 'التصويت غير متاح في هذه المرحلة.', en: 'Voting is not active in this phase.' },
        };
      }
      const voterId = action.voterId ?? playerId;
      if (!state.players.some((p) => p.id === voterId)) {
        return {
          state,
          events: [],
          error: { ar: 'المصوّت غير موجود.', en: 'Voter not found.' },
        };
      }
      if (!state.players.some((p) => p.id === action.targetPlayerId)) {
        return {
          state,
          events: [],
          error: { ar: 'الإجابة المختارة غير صالحة.', en: 'Selected answer is invalid.' },
        };
      }
      if (action.targetPlayerId === voterId) {
        return {
          state,
          events: [],
          error: { ar: 'لا يمكنك التصويت لإجابتك الشخصية!', en: 'You cannot vote for your own answer!' },
        };
      }

      const votes = {
        ...state.round.votes,
        [voterId]: action.targetPlayerId,
      };

      const nextState: OsloubSahState = {
        ...state,
        turnCount: state.turnCount + 1,
        round: {
          ...state.round,
          votes,
          localVoterIndex: Object.keys(votes).length,
        },
      };

      if (Object.keys(votes).length >= state.players.length) {
        return finalizeVotingAndScore(nextState);
      }

      return {
        state: nextState,
        events: [],
      };
    }

    case 'next_round': {
      if (state.phase !== 'reveal') {
        return {
          state,
          events: [],
          error: { ar: 'لا يمكن الانتقال للجولة التالية الآن.', en: 'Cannot advance to next round now.' },
        };
      }
      if (state.currentRound >= state.totalRounds) {
        const maxScore = Math.max(...state.players.map((p) => p.score));
        const winnerIds = state.players.filter((p) => p.score === maxScore).map((p) => p.id);
        return {
          state: {
            ...state,
            phase: 'finished',
            winnerIds,
            phaseStartedAt: Date.now(),
            turnCount: state.turnCount + 1,
          },
          events: [
            {
              type: 'win',
              actorId: winnerIds[0],
              message: {
                ar: 'انتهت جميع الجولات! تم تتويج الفائز.',
                en: 'All rounds complete! Winner crowned.',
              },
            },
          ],
        };
      }

      const nextRoundNum = state.currentRound + 1;
      const { round, nextUsedIds } = buildRoundState(
        nextRoundNum,
        state.players,
        state.rules,
        state.usedQuestionIds,
        state.phaseStartedAt + nextRoundNum * 313,
      );

      return {
        state: {
          ...state,
          phase: 'distribute',
          currentRound: nextRoundNum,
          usedQuestionIds: nextUsedIds,
          round,
          phaseStartedAt: Date.now(),
          turnCount: state.turnCount + 1,
        },
        events: [
          {
            type: 'deal',
            message: {
              ar: `بدأت الجولة ${nextRoundNum} من ${state.totalRounds}!`,
              en: `Round ${nextRoundNum} of ${state.totalRounds} started!`,
            },
          },
        ],
      };
    }

    default:
      return {
        state,
        events: [],
        error: { ar: 'إجراء غير معروف.', en: 'Unknown action.' },
      };
  }
}

export function sanitizeOsloubState(
  state: OsloubSahState,
  viewerPlayerId: string | null,
): SanitizedOsloubSahState {
  const isRevealed = state.phase === 'reveal' || state.phase === 'finished';

  return {
    modeId: state.modeId,
    rules: state.rules,
    players: state.players,
    phase: state.phase,
    currentRound: state.currentRound,
    totalRounds: state.totalRounds,
    winnerIds: state.winnerIds,
    phaseStartedAt: state.phaseStartedAt,
    turnCount: state.turnCount,
    round: {
      roundNumber: state.round.roundNumber,
      questionId: state.round.questionId,
      category: state.round.category,
      question: state.round.question,
      correctAnswer: isRevealed ? state.round.correctAnswer : null,
      fact: isRevealed ? state.round.fact : null,
      assignments: state.round.assignments.map((a) => ({
        playerId: a.playerId,
        answer: a.answer,
        isCorrect: isRevealed || (viewerPlayerId !== null && a.playerId === viewerPlayerId) ? a.isCorrect : null,
      })),
      speakerOrder: state.round.speakerOrder,
      currentSpeakerIndex: state.round.currentSpeakerIndex,
      readyPlayerIds: state.round.readyPlayerIds,
      votedPlayerIds: Object.keys(state.round.votes),
      myVoteTargetId: viewerPlayerId ? state.round.votes[viewerPlayerId] ?? null : null,
      votes: isRevealed ? state.round.votes : null,
      localVoterIndex: state.round.localVoterIndex,
      roundDeltas: state.round.roundDeltas,
    },
  };
}

export function getOsloubCurrentTurnPlayerId(state: OsloubSahState): string | null {
  if (state.phase === 'distribute') {
    const readySet = new Set(state.round.readyPlayerIds);
    const nextPlayer = state.round.speakerOrder.find((id) => !readySet.has(id));
    return nextPlayer ?? state.round.speakerOrder[0] ?? null;
  }
  if (state.phase === 'discussion') {
    if (state.rules.discussionMode === 'per_player') {
      return state.round.speakerOrder[state.round.currentSpeakerIndex] ?? null;
    }
    return state.players[0]?.id ?? null;
  }
  if (state.phase === 'voting') {
    const nextVoter = state.round.speakerOrder.find((id) => state.round.votes[id] === undefined);
    return nextVoter ?? state.round.speakerOrder[0] ?? null;
  }
  return null;
}

export function getOsloubTurnTimerSeconds(rules: OsloubSahRules, state?: OsloubSahState): number {
  if (state && state.phase !== 'discussion') return 0;
  const secs = Number(rules.discussionSeconds);
  if (!Number.isFinite(secs) || secs <= 0) {
    return rules.discussionMode === 'per_player' ? 30 : 180;
  }
  return secs;
}

export function onOsloubTurnTimeout(state: OsloubSahState): {
  state: OsloubSahState;
  events: GameEngineEvent[];
} {
  if (state.phase !== 'discussion') {
    return { state, events: [] };
  }
  if (state.rules.discussionMode === 'per_player') {
    return applyOsloubAction(state, state.players[0]?.id ?? '', { type: 'next_speaker' });
  }
  return applyOsloubAction(state, state.players[0]?.id ?? '', { type: 'start_voting' });
}

export function getOsloubMatchSummary(state: OsloubSahState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;

  const playerKills: Record<string, number> = {};
  const playerBurns: Record<string, number> = {};
  for (const p of state.players) {
    playerKills[p.id] = p.fooledTotal + p.truthConvincedTotal;
    playerBurns[p.id] = p.correctVotesTotal;
  }

  return {
    winnerPlayerIds: state.winnerIds,
    winnerTeamIndex: null,
    playerKills,
    playerBurns,
  };
}
