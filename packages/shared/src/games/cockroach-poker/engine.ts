import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import type {
  CockroachPokerAction,
  CockroachPokerPlayer,
  CockroachPokerRules,
  CockroachPokerState,
  CritterCard,
  CritterMeta,
  CritterType,
  SanitizedCockroachPokerState,
} from './types.js';

export const CRITTER_TYPES: CritterType[] = [
  'cockroach',
  'spider',
  'rat',
  'bat',
  'frog',
  'scorpion',
  'fly',
  'ladybug',
];

export const CRITTER_META: Record<CritterType, CritterMeta> = {
  cockroach: {
    id: 'cockroach',
    label: { ar: 'صرصور', en: 'Cockroach' },
    accent: '#B45309',
    bgTint: 'rgba(180, 83, 9, 0.14)',
  },
  spider: {
    id: 'spider',
    label: { ar: 'عنكبوت', en: 'Spider' },
    accent: '#7C3AED',
    bgTint: 'rgba(124, 58, 237, 0.14)',
  },
  rat: {
    id: 'rat',
    label: { ar: 'فأر', en: 'Rat' },
    accent: '#0F766E',
    bgTint: 'rgba(15, 118, 110, 0.14)',
  },
  bat: {
    id: 'bat',
    label: { ar: 'خفاش', en: 'Bat' },
    accent: '#3730A3',
    bgTint: 'rgba(55, 48, 163, 0.14)',
  },
  frog: {
    id: 'frog',
    label: { ar: 'ضفدع', en: 'Frog' },
    accent: '#15803D',
    bgTint: 'rgba(21, 128, 61, 0.14)',
  },
  scorpion: {
    id: 'scorpion',
    label: { ar: 'عقرب', en: 'Scorpion' },
    accent: '#C2410C',
    bgTint: 'rgba(194, 65, 12, 0.14)',
  },
  fly: {
    id: 'fly',
    label: { ar: 'ذبابة', en: 'Fly' },
    accent: '#0284C7',
    bgTint: 'rgba(2, 132, 199, 0.14)',
  },
  ladybug: {
    id: 'ladybug',
    label: { ar: 'دعسوقة', en: 'Ladybug' },
    accent: '#DC2626',
    bgTint: 'rgba(220, 38, 38, 0.14)',
  },
};

export const DEFAULT_COCKROACH_POKER_RULES: CockroachPokerRules = {
  twoPlayerDeckMode: 'remove_10',
  lossThreshold: 4,
  winScoringMode: 'official_survivors',
  localPrivacyCurtain: true,
  turnTimerSeconds: 0,
};

export function normalizeCockroachPokerRules(raw: Record<string, unknown>): CockroachPokerRules {
  const twoPlayerDeckMode = raw.twoPlayerDeckMode === 'full_64' ? 'full_64' : 'remove_10';
  const rawThreshold = Number(raw.lossThreshold);
  const lossThreshold = rawThreshold === 3 || rawThreshold === 5 ? rawThreshold : 4;
  const winScoringMode = raw.winScoringMode === 'fewest_cards' ? 'fewest_cards' : 'official_survivors';
  const localPrivacyCurtain = typeof raw.localPrivacyCurtain === 'boolean' ? raw.localPrivacyCurtain : true;
  const rawTimer = Number(raw.turnTimerSeconds);
  const turnTimerSeconds = [0, 30, 45, 60].includes(rawTimer) ? rawTimer : 0;

  return {
    twoPlayerDeckMode,
    lossThreshold,
    winScoringMode,
    localPrivacyCurtain,
    turnTimerSeconds,
  };
}

function nextSeed(seed: number): number {
  return (seed * 1664525 + 1013904223) >>> 0;
}

function shuffleWithSeed<T>(items: T[], seed: number): { items: T[]; nextRng: number } {
  const arr = [...items];
  let rng = seed >>> 0 || 1;
  for (let i = arr.length - 1; i > 0; i--) {
    rng = nextSeed(rng);
    const j = rng % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return { items: arr, nextRng: rng };
}

export function createEmptyExposed(): Record<CritterType, number> {
  return {
    cockroach: 0,
    spider: 0,
    rat: 0,
    bat: 0,
    frog: 0,
    scorpion: 0,
    fly: 0,
    ladybug: 0,
  };
}

export function createCockroachPokerDeck(): CritterCard[] {
  const deck: CritterCard[] = [];
  for (const critter of CRITTER_TYPES) {
    for (let i = 1; i <= 8; i++) {
      deck.push({
        id: `${critter}_${i}`,
        critter,
      });
    }
  }
  return deck;
}

export function createInitialCockroachPokerState(params: {
  modeId: string;
  rules: CockroachPokerRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number }>;
  seed?: number;
}): CockroachPokerState {
  const rules = normalizeCockroachPokerRules(params.rules as unknown as Record<string, unknown>);
  const sortedPlayers = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const playerCount = sortedPlayers.length;

  const baseDeck = createCockroachPokerDeck();
  const { items: shuffledDeck, nextRng } = shuffleWithSeed(baseDeck, params.seed ?? Date.now());

  let playableDeck = shuffledDeck;
  let removedCount = 0;

  if (playerCount === 2 && rules.twoPlayerDeckMode === 'remove_10') {
    removedCount += 10;
    playableDeck = shuffledDeck.slice(10);
  }

  const cardsPerPlayer = Math.floor(playableDeck.length / playerCount);
  const totalDealt = cardsPerPlayer * playerCount;
  removedCount += playableDeck.length - totalDealt;

  const players: CockroachPokerPlayer[] = sortedPlayers.map((p, idx) => {
    const start = idx * cardsPerPlayer;
    const hand = playableDeck.slice(start, start + cardsPerPlayer);
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      hand,
      exposed: createEmptyExposed(),
      totalExposed: 0,
    };
  });

  return {
    modeId: params.modeId,
    rules,
    players,
    phase: 'select_pass',
    turnPlayerId: players[0]?.id ?? '',
    activeChain: null,
    removedCount,
    roundNumber: 1,
    lastResolution: null,
    loserPlayerId: null,
    lossReason: null,
    winnerPlayerIds: [],
    rngState: nextRng,
  };
}

export function getEligiblePassTargets(state: CockroachPokerState): CockroachPokerPlayer[] {
  if (!state.activeChain) return [];
  const seen = new Set(state.activeChain.seenByPlayerIds);
  const receiverId = state.activeChain.currentReceiverId;
  return state.players.filter((p) => p.id !== receiverId && !seen.has(p.id));
}

function computeWinners(players: CockroachPokerPlayer[], loserId: string, mode: CockroachPokerRules['winScoringMode']): string[] {
  const survivors = players.filter((p) => p.id !== loserId);
  if (survivors.length === 0) return [];
  if (players.length === 2 || mode === 'official_survivors') {
    return survivors.map((p) => p.id);
  }
  const minExposed = Math.min(...survivors.map((p) => p.totalExposed));
  return survivors.filter((p) => p.totalExposed === minExposed).map((p) => p.id);
}

export function applyCockroachPokerAction(
  state: CockroachPokerState,
  playerId: string,
  action: CockroachPokerAction,
): { state: CockroachPokerState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  if (state.phase === 'finished') {
    return {
      state,
      events: [],
      error: { ar: 'انتهت الجولة بالفعل', en: 'Match is already finished' },
    };
  }

  if (playerId !== state.turnPlayerId) {
    return {
      state,
      events: [],
      error: { ar: 'ليس دورك الآن', en: 'Not your turn' },
    };
  }

  if (action.type === 'pass_from_hand') {
    if (state.phase !== 'select_pass') {
      return {
        state,
        events: [],
        error: { ar: 'لا يمكنك تمرير بطاقة جديدة الآن', en: 'Cannot pass a new card right now' },
      };
    }

    const senderIdx = state.players.findIndex((p) => p.id === playerId);
    const sender = state.players[senderIdx];
    if (!sender) {
      return { state, events: [], error: { ar: 'اللاعب غير موجود', en: 'Player not found' } };
    }

    if (action.targetPlayerId === playerId) {
      return {
        state,
        events: [],
        error: { ar: 'لا يمكنك تمرير البطاقة لنفسك', en: 'Cannot pass a card to yourself' },
      };
    }

    const target = state.players.find((p) => p.id === action.targetPlayerId);
    if (!target) {
      return { state, events: [], error: { ar: 'اللاعب المستهدف غير موجود', en: 'Target player not found' } };
    }

    if (!CRITTER_TYPES.includes(action.claimedCritter)) {
      return { state, events: [], error: { ar: 'نوع الكائن غير صالح', en: 'Invalid critter type' } };
    }

    const cardIdx = sender.hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx === -1) {
      return { state, events: [], error: { ar: 'البطاقة غير موجودة في يدك', en: 'Card not in hand' } };
    }

    const card = sender.hand[cardIdx];
    const updatedPlayers = state.players.map((p, idx) =>
      idx === senderIdx
        ? { ...p, hand: p.hand.filter((c) => c.id !== card.id) }
        : p,
    );

    const claimedMeta = CRITTER_META[action.claimedCritter];
    const nextState: CockroachPokerState = {
      ...state,
      players: updatedPlayers,
      phase: 'respond',
      turnPlayerId: target.id,
      activeChain: {
        card,
        currentSenderId: sender.id,
        currentReceiverId: target.id,
        claimedCritter: action.claimedCritter,
        seenByPlayerIds: [sender.id],
        hasPeeked: false,
        passHistory: [
          {
            fromId: sender.id,
            toId: target.id,
            claimedCritter: action.claimedCritter,
          },
        ],
      },
    };

    return {
      state: nextState,
      events: [
        {
          type: 'move',
          actorId: sender.id,
          targetId: target.id,
          message: {
            ar: `${sender.name} مرّر بطاقة إلى ${target.name} وقال: «هذه ${claimedMeta.label.ar}»`,
            en: `${sender.name} passed a card to ${target.name} claiming: "${claimedMeta.label.en}"`,
          },
        },
      ],
    };
  }

  if (action.type === 'peek_card') {
    if (state.phase !== 'respond' || !state.activeChain) {
      return { state, events: [], error: { ar: 'لا توجد بطاقة قيد التمرير', en: 'No active card chain' } };
    }
    if (state.activeChain.hasPeeked) {
      return { state, events: [], error: { ar: 'لقد نظرت إلى البطاقة بالفعل، اختر لاعباً لتمريرها', en: 'Already peeked; choose a player to pass to' } };
    }
    const eligible = getEligiblePassTargets(state);
    if (eligible.length === 0) {
      return {
        state,
        events: [],
        error: { ar: 'أنت آخر لاعب في السلسلة — يجب عليك التصديق أو التكذيب', en: 'You are the last player — you must Believe or Doubt' },
      };
    }

    const receiver = state.players.find((p) => p.id === playerId);
    const nextState: CockroachPokerState = {
      ...state,
      activeChain: {
        ...state.activeChain,
        hasPeeked: true,
        seenByPlayerIds: [...state.activeChain.seenByPlayerIds, playerId],
      },
    };

    return {
      state: nextState,
      events: [
        {
          type: 'safe',
          actorId: playerId,
          message: {
            ar: `${receiver?.name ?? ''} نظر سراً إلى البطاقة ويستعد لتمريرها`,
            en: `${receiver?.name ?? ''} peeked secretly and is passing it on`,
          },
        },
      ],
    };
  }

  if (action.type === 'pass_peeked') {
    if (state.phase !== 'respond' || !state.activeChain) {
      return { state, events: [], error: { ar: 'لا توجد بطاقة قيد التمرير', en: 'No active card chain' } };
    }
    if (!state.activeChain.hasPeeked) {
      return { state, events: [], error: { ar: 'انظر إلى البطاقة أولاً قبل تمريرها', en: 'Peek at the card before passing' } };
    }
    if (!CRITTER_TYPES.includes(action.claimedCritter)) {
      return { state, events: [], error: { ar: 'نوع الكائن غير صالح', en: 'Invalid critter type' } };
    }

    const eligible = getEligiblePassTargets(state);
    const target = eligible.find((p) => p.id === action.targetPlayerId);
    if (!target) {
      return {
        state,
        events: [],
        error: { ar: 'لا يمكنك تمرير البطاقة للاعب سبق أن رآها', en: 'Cannot pass to a player who already saw this card' },
      };
    }

    const sender = state.players.find((p) => p.id === playerId);
    const claimedMeta = CRITTER_META[action.claimedCritter];
    const nextState: CockroachPokerState = {
      ...state,
      turnPlayerId: target.id,
      activeChain: {
        ...state.activeChain,
        currentSenderId: playerId,
        currentReceiverId: target.id,
        claimedCritter: action.claimedCritter,
        hasPeeked: false,
        passHistory: [
          ...state.activeChain.passHistory,
          {
            fromId: playerId,
            toId: target.id,
            claimedCritter: action.claimedCritter,
          },
        ],
      },
    };

    return {
      state: nextState,
      events: [
        {
          type: 'move',
          actorId: playerId,
          targetId: target.id,
          message: {
            ar: `${sender?.name ?? ''} مرّر البطاقة إلى ${target.name} وقال: «هذه ${claimedMeta.label.ar}»`,
            en: `${sender?.name ?? ''} passed the card to ${target.name} claiming: "${claimedMeta.label.en}"`,
          },
        },
      ],
    };
  }

  if (action.type === 'respond_claim') {
    if (state.phase !== 'respond' || !state.activeChain) {
      return { state, events: [], error: { ar: 'لا توجد بطاقة قيد التمرير', en: 'No active card chain' } };
    }
    if (state.activeChain.hasPeeked) {
      return {
        state,
        events: [],
        error: { ar: 'بعد النظر إلى البطاقة يجب تمريرها للاعب آخر', en: 'After peeking you must pass the card to another player' },
      };
    }

    const chain = state.activeChain;
    const wasTruth = chain.card.critter === chain.claimedCritter;
    const receiverCorrect =
      (action.verdict === 'believe' && wasTruth) ||
      (action.verdict === 'doubt' && !wasTruth);

    const penaltyPlayerId = receiverCorrect ? chain.currentSenderId : chain.currentReceiverId;
    const updatedPlayers = state.players.map((p) => {
      if (p.id !== penaltyPlayerId) return p;
      const nextExposed = {
        ...p.exposed,
        [chain.card.critter]: (p.exposed[chain.card.critter] ?? 0) + 1,
      };
      return {
        ...p,
        exposed: nextExposed,
        totalExposed: p.totalExposed + 1,
      };
    });

    const penaltyPlayer = updatedPlayers.find((p) => p.id === penaltyPlayerId)!;
    const receiver = updatedPlayers.find((p) => p.id === chain.currentReceiverId)!;
    const critterMeta = CRITTER_META[chain.card.critter];

    const resolution = {
      card: chain.card,
      senderId: chain.currentSenderId,
      receiverId: chain.currentReceiverId,
      claimedCritter: chain.claimedCritter,
      verdict: action.verdict,
      wasTruth,
      receiverCorrect,
      penaltyPlayerId,
      roundNumber: state.roundNumber,
    };

    const events: GameEngineEvent[] = [
      {
        type: receiverCorrect ? 'safe' : 'burn',
        actorId: chain.currentReceiverId,
        targetId: penaltyPlayerId,
        message: {
          ar: `${receiver.name} ${action.verdict === 'believe' ? 'صدّق' : 'كذّب'} — البطاقة كانت ${critterMeta.label.ar}! استقرّت أمام ${penaltyPlayer.name}`,
          en: `${receiver.name} chose ${action.verdict} — it was a ${critterMeta.label.en}! Placed in front of ${penaltyPlayer.name}`,
        },
      },
    ];

    // Check loss condition 1: reached lossThreshold of same critter
    if (penaltyPlayer.exposed[chain.card.critter] >= state.rules.lossThreshold) {
      const winnerPlayerIds = computeWinners(updatedPlayers, penaltyPlayer.id, state.rules.winScoringMode);
      events.push({
        type: 'win',
        actorId: penaltyPlayer.id,
        message: {
          ar: `خسر ${penaltyPlayer.name} بجمع ${state.rules.lossThreshold} بطاقات ${critterMeta.label.ar}!`,
          en: `${penaltyPlayer.name} lost by collecting ${state.rules.lossThreshold} ${critterMeta.label.en} cards!`,
        },
      });
      return {
        state: {
          ...state,
          players: updatedPlayers,
          phase: 'finished',
          turnPlayerId: penaltyPlayer.id,
          activeChain: null,
          lastResolution: resolution,
          loserPlayerId: penaltyPlayer.id,
          lossReason: 'four_of_a_kind',
          winnerPlayerIds,
        },
        events,
      };
    }

    // Check loss condition 2: penaltyPlayer starts next turn with empty hand
    if (penaltyPlayer.hand.length === 0) {
      const winnerPlayerIds = computeWinners(updatedPlayers, penaltyPlayer.id, state.rules.winScoringMode);
      events.push({
        type: 'win',
        actorId: penaltyPlayer.id,
        message: {
          ar: `خسر ${penaltyPlayer.name} لنفاد البطاقات في يده عند بدء دوره!`,
          en: `${penaltyPlayer.name} lost with no cards left in hand on their turn!`,
        },
      });
      return {
        state: {
          ...state,
          players: updatedPlayers,
          phase: 'finished',
          turnPlayerId: penaltyPlayer.id,
          activeChain: null,
          lastResolution: resolution,
          loserPlayerId: penaltyPlayer.id,
          lossReason: 'empty_hand',
          winnerPlayerIds,
        },
        events,
      };
    }

    return {
      state: {
        ...state,
        players: updatedPlayers,
        phase: 'select_pass',
        turnPlayerId: penaltyPlayer.id,
        activeChain: null,
        roundNumber: state.roundNumber + 1,
        lastResolution: resolution,
      },
      events,
    };
  }

  return { state, events: [], error: { ar: 'إجراء غير معروف', en: 'Unknown action' } };
}

export function sanitizeCockroachPokerState(
  state: CockroachPokerState,
  viewerPlayerId: string | null,
): SanitizedCockroachPokerState {
  const players = state.players.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    seatIndex: p.seatIndex,
    teamIndex: p.teamIndex,
    hand: viewerPlayerId && p.id === viewerPlayerId ? p.hand : [],
    handCount: p.hand.length,
    exposed: p.exposed,
    totalExposed: p.totalExposed,
  }));

  let sanitizedChain = null;
  if (state.activeChain) {
    const canSeeCard =
      !!viewerPlayerId &&
      (viewerPlayerId === state.activeChain.currentSenderId ||
        state.activeChain.seenByPlayerIds.includes(viewerPlayerId));

    sanitizedChain = {
      card: canSeeCard ? state.activeChain.card : null,
      currentSenderId: state.activeChain.currentSenderId,
      currentReceiverId: state.activeChain.currentReceiverId,
      claimedCritter: state.activeChain.claimedCritter,
      seenByPlayerIds: state.activeChain.seenByPlayerIds,
      hasPeeked: state.activeChain.hasPeeked,
      passHistory: state.activeChain.passHistory,
    };
  }

  return {
    modeId: state.modeId,
    rules: state.rules,
    players,
    phase: state.phase,
    turnPlayerId: state.turnPlayerId,
    activeChain: sanitizedChain,
    removedCount: state.removedCount,
    roundNumber: state.roundNumber,
    lastResolution: state.lastResolution,
    loserPlayerId: state.loserPlayerId,
    lossReason: state.lossReason,
    winnerPlayerIds: state.winnerPlayerIds,
  };
}

export function getCockroachPokerCurrentTurnPlayerId(state: CockroachPokerState): string | null {
  if (state.phase === 'finished') return null;
  return state.turnPlayerId;
}

export function resolveCockroachPokerTimeout(state: CockroachPokerState): {
  state: CockroachPokerState;
  events: GameEngineEvent[];
} {
  if (state.phase === 'finished') return { state, events: [] };

  if (state.phase === 'select_pass') {
    const player = state.players.find((p) => p.id === state.turnPlayerId);
    const target = state.players.find((p) => p.id !== state.turnPlayerId);
    const card = player?.hand[0];
    if (!player || !target || !card) return { state, events: [] };
    return applyCockroachPokerAction(state, player.id, {
      type: 'pass_from_hand',
      cardId: card.id,
      targetPlayerId: target.id,
      claimedCritter: card.critter,
    });
  }

  if (state.phase === 'respond' && state.activeChain) {
    if (state.activeChain.hasPeeked) {
      const eligible = getEligiblePassTargets(state);
      const target = eligible[0];
      if (!target) return { state, events: [] };
      return applyCockroachPokerAction(state, state.turnPlayerId, {
        type: 'pass_peeked',
        targetPlayerId: target.id,
        claimedCritter: state.activeChain.card.critter,
      });
    }
    return applyCockroachPokerAction(state, state.turnPlayerId, {
      type: 'respond_claim',
      verdict: 'believe',
    });
  }

  return { state, events: [] };
}

export function getCockroachPokerMatchSummary(state: CockroachPokerState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;
  const playerKills: Record<string, number> = {};
  const playerBurns: Record<string, number> = {};
  for (const p of state.players) {
    playerKills[p.id] = state.winnerPlayerIds.includes(p.id) ? 1 : 0;
    playerBurns[p.id] = p.totalExposed;
  }
  return {
    winnerPlayerIds: state.winnerPlayerIds,
    winnerTeamIndex: null,
    playerKills,
    playerBurns,
  };
}
