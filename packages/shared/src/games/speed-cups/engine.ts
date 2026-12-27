import type { GameEngineEvent, GameMatchSummary, GameModeOption } from '../../types/game-plugin.js';
import { SPEED_CUPS_CARDS } from './cards.js';
import {
  SPEED_CUPS_COLORS,
  type SpeedCupsAction,
  type SpeedCupsCard,
  type SpeedCupsCardFilter,
  type SpeedCupsColor,
  type SpeedCupsPlayer,
  type SpeedCupsRules,
  type SpeedCupsState,
  type SpeedCupsWinCondition,
  type SpeedCupsWrongPenalty,
} from './types.js';

export const ROUND_REVEAL_SECONDS = 3;

export const SPEED_CUPS_MODES: GameModeOption[] = [
  {
    id: '2p_ffa',
    label: { ar: 'لاعبان (1 ضد 1)', en: '2 Players (1v1)' },
    description: { ar: 'سباق سرعة مباشر بين لاعبين', en: 'Head-to-head speed duel' },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين', en: '3 Players' },
    description: { ar: 'تحدي فردي لـ 3 لاعبين', en: '3-player free-for-all race' },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين', en: '4 Players' },
    description: { ar: 'الوضع الكلاسيكي لـ 4 لاعبين', en: 'Classic 4-player race' },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '5p_ffa',
    label: { ar: '5 لاعبين', en: '5 Players' },
    description: { ar: 'تحدي جماعي لـ 5 لاعبين', en: '5-player group race' },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_ffa',
    label: { ar: '6 لاعبين', en: '6 Players' },
    description: { ar: 'سباق حماس لـ 6 لاعبين', en: '6-player party race' },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
  {
    id: '8p_ffa',
    label: { ar: '8 لاعبين', en: '8 Players' },
    description: { ar: 'سهرة كبيرة حتى 8 لاعبين', en: 'Big party race up to 8 players' },
    playerCount: 8,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6, 7],
  },
];

export function getDefaultSpeedCupsRules(): SpeedCupsRules {
  return {
    winCondition: 'fixed_rounds',
    roundCount: 10,
    targetScore: 7,
    wrongBellPenalty: 'exclude',
    freezeSeconds: 4,
    roundTimeLimit: 0,
    cardFilter: 'all',
  };
}

export function normalizeSpeedCupsRules(raw: Record<string, unknown>): SpeedCupsRules {
  const def = getDefaultSpeedCupsRules();

  const winCondition: SpeedCupsWinCondition =
    raw.winCondition === 'target_score' ? 'target_score' : 'fixed_rounds';

  const roundCountRaw = Number(raw.roundCount);
  const roundCount = [10, 15, 24].includes(roundCountRaw) ? roundCountRaw : def.roundCount;

  const targetScoreRaw = Number(raw.targetScore);
  const targetScore = [5, 7, 10].includes(targetScoreRaw) ? targetScoreRaw : def.targetScore;

  const wrongBellPenalty: SpeedCupsWrongPenalty =
    raw.wrongBellPenalty === 'freeze' ? 'freeze' : 'exclude';

  const freezeSecondsRaw = Number(raw.freezeSeconds);
  const freezeSeconds = [3, 4, 5].includes(freezeSecondsRaw) ? freezeSecondsRaw : def.freezeSeconds;

  const roundTimeLimitRaw = Number(raw.roundTimeLimit);
  const roundTimeLimit = [0, 20, 30, 45].includes(roundTimeLimitRaw)
    ? roundTimeLimitRaw
    : def.roundTimeLimit;

  const cardFilter: SpeedCupsCardFilter =
    raw.cardFilter === 'classic_hv' ? 'classic_hv' : 'all';

  return {
    winCondition,
    roundCount,
    targetScore,
    wrongBellPenalty,
    freezeSeconds,
    roundTimeLimit,
    cardFilter,
  };
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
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

function buildFilteredDeck(cardFilter: SpeedCupsCardFilter, seed: number): SpeedCupsCard[] {
  const base =
    cardFilter === 'classic_hv'
      ? SPEED_CUPS_CARDS.filter((c) => c.type === 'horizontal' || c.type === 'vertical')
      : SPEED_CUPS_CARDS;
  return shuffleWithSeed(base, seed);
}

function emptyTray(): Array<SpeedCupsColor | null> {
  return [null, null, null, null, null];
}

function normalizeTray(rawTray: unknown): Array<SpeedCupsColor | null> {
  if (!Array.isArray(rawTray)) return emptyTray();
  const seen = new Set<SpeedCupsColor>();
  const result: Array<SpeedCupsColor | null> = [];
  for (let i = 0; i < 5; i++) {
    const val = rawTray[i];
    if (
      typeof val === 'string' &&
      (SPEED_CUPS_COLORS as readonly string[]).includes(val) &&
      !seen.has(val as SpeedCupsColor)
    ) {
      const color = val as SpeedCupsColor;
      seen.add(color);
      result.push(color);
    } else {
      result.push(null);
    }
  }
  return result;
}

export function isTrayMatchingCard(
  tray: Array<SpeedCupsColor | null>,
  card: SpeedCupsCard
): boolean {
  if (tray.length !== 5) return false;
  for (let i = 0; i < 5; i++) {
    if (tray[i] !== card.solution[i]) return false;
  }
  return true;
}

export function createSpeedCupsInitialState(params: {
  modeId: string;
  rules: SpeedCupsRules;
  players: Array<{
    id: string;
    name: string;
    avatar: string;
    seatIndex: number;
    teamIndex: number;
    color?: string;
  }>;
  seed?: number;
  now?: number;
}): SpeedCupsState {
  const rules = normalizeSpeedCupsRules(params.rules as unknown as Record<string, unknown>);
  const seed = params.seed ?? Math.floor(Math.random() * 1_000_000_000);
  const now = params.now ?? Date.now();
  const deck = buildFilteredDeck(rules.cardFilter, seed);
  const [currentCard, ...restDeck] = deck;

  const players: SpeedCupsPlayer[] = [...params.players]
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      color: p.color,
      score: 0,
      wrongAttempts: 0,
      excludedThisRound: false,
      frozenUntil: 0,
      currentTray: emptyTray(),
      lastBuzzAt: null,
    }));

  return {
    phase: 'playing',
    rules,
    players,
    roundNumber: 1,
    totalRoundsPlanned: rules.winCondition === 'fixed_rounds' ? rules.roundCount : null,
    deck: restDeck,
    deckCount: restDeck.length,
    currentCard,
    roundStartedAt: now,
    roundDeadline: rules.roundTimeLimit > 0 ? now + rules.roundTimeLimit * 1000 : null,
    roundWinnerId: null,
    revealReason: null,
    lastBellEvent: null,
    wrongBuzzCountThisRound: 0,
    history: [],
    winnerPlayerIds: [],
    seed,
  };
}

function computeWinners(players: SpeedCupsPlayer[]): string[] {
  if (players.length === 0) return [];
  const maxScore = Math.max(...players.map((p) => p.score));
  return players.filter((p) => p.score === maxScore).map((p) => p.id);
}

function advanceFromReveal(state: SpeedCupsState, now: number): {
  state: SpeedCupsState;
  events: GameEngineEvent[];
} {
  const { rules, players } = state;
  const totalWonCards = state.history.filter((h) => h.reason === 'won').length;

  const targetReached =
    rules.winCondition === 'target_score' &&
    players.some((p) => p.score >= rules.targetScore);

  const roundsReached =
    rules.winCondition === 'fixed_rounds' && totalWonCards >= rules.roundCount;

  if (targetReached || roundsReached) {
    const winnerPlayerIds = computeWinners(players);
    const topPlayer = players.find((p) => winnerPlayerIds.includes(p.id));
    return {
      state: {
        ...state,
        phase: 'finished',
        roundDeadline: null,
        winnerPlayerIds,
      },
      events: [
        {
          type: 'win',
          actorId: topPlayer?.id,
          message: {
            ar: `انتهت المباراة! الفائز: ${topPlayer?.name ?? ''}`,
            en: `Match over! Winner: ${topPlayer?.name ?? ''}`,
          },
        },
      ],
    };
  }

  let nextDeck = [...state.deck];
  if (nextDeck.length === 0) {
    nextDeck = buildFilteredDeck(rules.cardFilter, state.seed + state.roundNumber * 31);
  }
  const [nextCard, ...remainingDeck] = nextDeck;

  const resetPlayers: SpeedCupsPlayer[] = players.map((p) => ({
    ...p,
    excludedThisRound: false,
    frozenUntil: 0,
    currentTray: emptyTray(),
    lastBuzzAt: null,
  }));

  return {
    state: {
      ...state,
      phase: 'playing',
      players: resetPlayers,
      roundNumber: state.roundNumber + 1,
      deck: remainingDeck,
      deckCount: remainingDeck.length,
      currentCard: nextCard,
      roundStartedAt: now,
      roundDeadline: rules.roundTimeLimit > 0 ? now + rules.roundTimeLimit * 1000 : null,
      roundWinnerId: null,
      revealReason: null,
      lastBellEvent: null,
      wrongBuzzCountThisRound: 0,
    },
    events: [
      {
        type: 'deal',
        message: {
          ar: `بدأت الجولة ${state.roundNumber + 1}`,
          en: `Round ${state.roundNumber + 1} started`,
        },
      },
    ],
  };
}

export function applySpeedCupsAction(
  state: SpeedCupsState,
  playerId: string,
  action: SpeedCupsAction,
  now = Date.now()
): {
  state: SpeedCupsState;
  events: GameEngineEvent[];
  error?: { ar: string; en: string };
} {
  const playerIndex = state.players.findIndex((p) => p.id === playerId);
  if (playerIndex === -1) {
    return {
      state,
      events: [],
      error: { ar: 'اللاعب غير موجود في هذه المباراة', en: 'Player not found in match' },
    };
  }

  if (action.type === 'advance_round') {
    if (state.phase !== 'round_reveal') {
      return { state, events: [] };
    }
    return advanceFromReveal(state, now);
  }

  if (state.phase !== 'playing') {
    return {
      state,
      events: [],
      error: { ar: 'الجولة ليست نشطة حالياً', en: 'Round is not currently active' },
    };
  }

  const player = state.players[playerIndex];

  if (action.type === 'sync_tray') {
    const normalized = normalizeTray(action.tray);
    const updatedPlayers = state.players.map((p, idx) =>
      idx === playerIndex ? { ...p, currentTray: normalized } : p
    );
    return {
      state: {
        ...state,
        players: updatedPlayers,
      },
      events: [],
    };
  }

  if (action.type === 'buzz') {
    if (player.excludedThisRound) {
      return {
        state,
        events: [],
        error: {
          ar: 'تم استبعادك من محاولة الجرس في هذه الجولة',
          en: 'You are excluded from ringing the bell this round',
        },
      };
    }

    if (player.frozenUntil > now) {
      const secsLeft = Math.ceil((player.frozenUntil - now) / 1000);
      return {
        state,
        events: [],
        error: {
          ar: `الجرس مجمد لمدة ${secsLeft} ثوانٍ`,
          en: `Bell frozen for ${secsLeft}s`,
        },
      };
    }

    const normalizedTray = normalizeTray(action.tray);
    const isCorrect = isTrayMatchingCard(normalizedTray, state.currentCard);

    if (isCorrect) {
      const updatedPlayers = state.players.map((p, idx) =>
        idx === playerIndex
          ? {
              ...p,
              score: p.score + 1,
              currentTray: normalizedTray,
              lastBuzzAt: now,
            }
          : p
      );

      const historyEntry = {
        roundNumber: state.roundNumber,
        cardId: state.currentCard.id,
        cardTitle: state.currentCard.title,
        cardType: state.currentCard.type,
        winnerId: player.id,
        winnerName: player.name,
        reason: 'won' as const,
        wrongBuzzCount: state.wrongBuzzCountThisRound,
      };

      return {
        state: {
          ...state,
          phase: 'round_reveal',
          players: updatedPlayers,
          roundWinnerId: player.id,
          revealReason: 'won',
          roundDeadline: now + ROUND_REVEAL_SECONDS * 1000,
          lastBellEvent: {
            playerId: player.id,
            playerName: player.name,
            correct: true,
            at: now,
          },
          history: [historyEntry, ...state.history].slice(0, 30),
        },
        events: [
          {
            type: 'safe',
            actorId: player.id,
            message: {
              ar: `🔔 ${player.name} ضغط الجرس أولاً بترتيب صحيح! (+1 نقطة)`,
              en: `🔔 ${player.name} rang first with the right order! (+1 pt)`,
            },
          },
        ],
      };
    }

    // Wrong buzz!
    const isExclude = state.rules.wrongBellPenalty === 'exclude';
    const updatedPlayers = state.players.map((p, idx) =>
      idx === playerIndex
        ? {
            ...p,
            wrongAttempts: p.wrongAttempts + 1,
            excludedThisRound: isExclude ? true : p.excludedThisRound,
            frozenUntil: isExclude ? p.frozenUntil : now + state.rules.freezeSeconds * 1000,
            currentTray: normalizedTray,
            lastBuzzAt: now,
          }
        : p
    );

    const allExcluded = isExclude && updatedPlayers.every((p) => p.excludedThisRound);

    if (allExcluded) {
      const returnedDeck = [...state.deck, state.currentCard];
      const historyEntry = {
        roundNumber: state.roundNumber,
        cardId: state.currentCard.id,
        cardTitle: state.currentCard.title,
        cardType: state.currentCard.type,
        winnerId: null,
        winnerName: null,
        reason: 'all_excluded' as const,
        wrongBuzzCount: state.wrongBuzzCountThisRound + 1,
      };

      return {
        state: {
          ...state,
          phase: 'round_reveal',
          players: updatedPlayers,
          deck: returnedDeck,
          deckCount: returnedDeck.length,
          roundWinnerId: null,
          revealReason: 'all_excluded',
          roundDeadline: now + ROUND_REVEAL_SECONDS * 1000,
          wrongBuzzCountThisRound: state.wrongBuzzCountThisRound + 1,
          lastBellEvent: {
            playerId: player.id,
            playerName: player.name,
            correct: false,
            at: now,
          },
          history: [historyEntry, ...state.history].slice(0, 30),
        },
        events: [
          {
            type: 'burn',
            actorId: player.id,
            message: {
              ar: `❌ أخطأ الجميع! تعاد البطاقة إلى نهاية الرزمة`,
              en: `❌ Everyone missed! Card returns to the bottom of the deck`,
            },
          },
        ],
      };
    }

    return {
      state: {
        ...state,
        players: updatedPlayers,
        wrongBuzzCountThisRound: state.wrongBuzzCountThisRound + 1,
        lastBellEvent: {
          playerId: player.id,
          playerName: player.name,
          correct: false,
          at: now,
        },
      },
      events: [
        {
          type: 'burn',
          actorId: player.id,
          message: isExclude
            ? {
                ar: `❌ ${player.name} ضغط بترتيب خاطئ واستُبعد من هذه الجولة`,
                en: `❌ ${player.name} buzzed wrong and is out for this round`,
              }
            : {
                ar: `❄️ ${player.name} ضغط بترتيب خاطئ وتجمّد ${state.rules.freezeSeconds} ثوانٍ`,
                en: `❄️ ${player.name} buzzed wrong and is frozen for ${state.rules.freezeSeconds}s`,
              },
        },
      ],
    };
  }

  return { state, events: [] };
}

export function onSpeedCupsTurnTimeout(
  state: SpeedCupsState,
  now = Date.now()
): {
  state: SpeedCupsState;
  events: GameEngineEvent[];
} {
  if (state.phase === 'round_reveal') {
    return advanceFromReveal(state, now);
  }

  if (state.phase === 'playing' && state.rules.roundTimeLimit > 0) {
    const returnedDeck = [...state.deck, state.currentCard];
    const historyEntry = {
      roundNumber: state.roundNumber,
      cardId: state.currentCard.id,
      cardTitle: state.currentCard.title,
      cardType: state.currentCard.type,
      winnerId: null,
      winnerName: null,
      reason: 'timeout' as const,
      wrongBuzzCount: state.wrongBuzzCountThisRound,
    };

    return {
      state: {
        ...state,
        phase: 'round_reveal',
        deck: returnedDeck,
        deckCount: returnedDeck.length,
        roundWinnerId: null,
        revealReason: 'timeout',
        roundDeadline: now + ROUND_REVEAL_SECONDS * 1000,
        history: [historyEntry, ...state.history].slice(0, 30),
      },
      events: [
        {
          type: 'burn',
          message: {
            ar: '⏱️ انتهى وقت الجولة! تعاد البطاقة إلى نهاية الرزمة',
            en: '⏱️ Round time expired! Card returns to the bottom of the deck',
          },
        },
      ],
    };
  }

  return { state, events: [] };
}

export function sanitizeSpeedCupsStateForPlayer(
  state: SpeedCupsState,
  viewerPlayerId: string | null
): SpeedCupsState {
  const revealTrays = state.phase === 'round_reveal' || state.phase === 'finished';

  return {
    ...state,
    deck: [],
    players: state.players.map((p) => ({
      ...p,
      currentTray:
        revealTrays || p.id === viewerPlayerId ? p.currentTray : emptyTray(),
    })),
  };
}

export function getSpeedCupsMatchSummary(state: SpeedCupsState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;
  const playerKills: Record<string, number> = {};
  const playerBurns: Record<string, number> = {};
  for (const p of state.players) {
    playerKills[p.id] = p.score;
    playerBurns[p.id] = p.wrongAttempts;
  }
  return {
    winnerPlayerIds: state.winnerPlayerIds,
    winnerTeamIndex: null,
    playerKills,
    playerBurns,
  };
}
