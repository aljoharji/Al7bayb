import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import type { LocalizedText } from '../../types/platform.js';
import { BUILTIN_CARD_MAP, getCardsForPackSelection } from './cards.js';
import type {
  DixitAction,
  DixitCardDef,
  DixitPlayerState,
  DixitRoundScoreEntry,
  DixitRules,
  DixitState,
  DixitTableCard,
} from './types.js';

export const DEFAULT_DIXIT_RULES: DixitRules = {
  targetScore: 30,
  packSelection: 'all',
  turnTimerSeconds: 60,
  allowVoiceClue: true,
};

export function normalizeDixitRules(raw: Record<string, unknown>): DixitRules {
  const targetScore = Number(raw.targetScore);
  const validTarget = [20, 30, 40].includes(targetScore) ? targetScore : 30;

  const packSelection = typeof raw.packSelection === 'string' ? raw.packSelection : 'all';
  const validPack = ['all', 'dreams_eastern', 'forest_time', 'dreams', 'eastern', 'forest', 'time'].includes(packSelection)
    ? packSelection
    : 'all';

  const timer = Number(raw.turnTimerSeconds);
  const validTimer = [0, 45, 60, 90, 120].includes(timer) ? timer : 60;

  return {
    targetScore: validTarget,
    packSelection: validPack,
    turnTimerSeconds: validTimer,
    allowVoiceClue: raw.allowVoiceClue !== false,
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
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

export function createInitialDixitState(params: {
  modeId: string;
  rules: DixitRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
  seed?: number;
}): DixitState {
  const seed = params.seed ?? Date.now();
  const sortedPlayers = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const handSize = sortedPlayers.length === 3 ? 7 : 6;
  const requiredSubmissions = sortedPlayers.length === 3 ? 2 : 1;

  const selectedCards = getCardsForPackSelection(params.rules.packSelection);
  const cardCatalog: Record<string, DixitCardDef> = { ...BUILTIN_CARD_MAP };
  for (const c of selectedCards) {
    cardCatalog[c.id] = c;
  }

  let deck = shuffleWithSeed(
    selectedCards.map((c) => c.id),
    seed
  );

  const players: DixitPlayerState[] = sortedPlayers.map((p) => {
    const hand = deck.slice(0, handSize);
    deck = deck.slice(handSize);
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      color: p.color,
      seatIndex: p.seatIndex,
      score: 0,
      previousScore: 0,
      hand,
      handCount: hand.length,
    };
  });

  return {
    modeId: params.modeId,
    rules: params.rules,
    phase: 'clue',
    round: 1,
    seed,
    players,
    storytellerIndex: 0,
    handSize,
    requiredSubmissions,
    deck,
    discardPile: [],
    cardCatalog,
    customCards: [],
    customPackMode: 'append',
    clueText: '',
    clueMode: 'text',
    storytellerCardId: null,
    submissions: {},
    submittedPlayerIds: [],
    tableCards: [],
    votes: {},
    votedPlayerIds: [],
    readyForNextRound: [],
    lastRoundResult: null,
    winnerPlayerIds: [],
    endReason: null,
  };
}

function transitionToVotePhase(state: DixitState): DixitState {
  const storyteller = state.players[state.storytellerIndex];
  const rawPool: Array<{ cardId: string; ownerId: string; isStoryteller: boolean }> = [];

  if (state.storytellerCardId) {
    rawPool.push({
      cardId: state.storytellerCardId,
      ownerId: storyteller.id,
      isStoryteller: true,
    });
  }

  for (const player of state.players) {
    if (player.id === storyteller.id) continue;
    const submitted = state.submissions[player.id] ?? [];
    for (const cardId of submitted) {
      rawPool.push({
        cardId,
        ownerId: player.id,
        isStoryteller: false,
      });
    }
  }

  const shuffled = shuffleWithSeed(rawPool, state.seed + state.round * 997);
  const tableCards: DixitTableCard[] = shuffled.map((item, idx) => ({
    slotNumber: idx + 1,
    cardId: item.cardId,
    ownerId: item.ownerId,
    isStoryteller: item.isStoryteller,
    voters: [],
  }));

  return {
    ...state,
    phase: 'vote',
    tableCards,
    votes: {},
    votedPlayerIds: [],
  };
}

function resolveRevealAndScoring(state: DixitState): { state: DixitState; events: GameEngineEvent[] } {
  const storyteller = state.players[state.storytellerIndex];
  const nonStorytellers = state.players.filter((p) => p.id !== storyteller.id);

  // Attach voters to tableCards
  const tableCards: DixitTableCard[] = state.tableCards.map((tc) => ({
    ...tc,
    voters: Object.entries(state.votes)
      .filter(([, slot]) => slot === tc.slotNumber)
      .map(([voterId]) => voterId),
  }));

  const storytellerTableCard = tableCards.find((tc) => tc.isStoryteller);
  const votesForStoryteller = storytellerTableCard ? storytellerTableCard.voters.length : 0;
  const totalVoters = nonStorytellers.length;

  let outcome: 'all_guessed' | 'none_guessed' | 'some_guessed';
  if (votesForStoryteller === totalVoters) {
    outcome = 'all_guessed';
  } else if (votesForStoryteller === 0) {
    outcome = 'none_guessed';
  } else {
    outcome = 'some_guessed';
  }

  const entries: DixitRoundScoreEntry[] = [];
  const nextPlayers = state.players.map((p) => {
    const isStoryteller = p.id === storyteller.id;
    let basePoints = 0;
    let decoyBonus = 0;
    let guessedCorrectly = false;
    let reason: LocalizedText;

    if (isStoryteller) {
      if (outcome === 'some_guessed') {
        basePoints = 3;
        reason = { ar: 'تلميح متوازن (+3)', en: 'Balanced clue (+3)' };
      } else if (outcome === 'all_guessed') {
        basePoints = 0;
        reason = { ar: 'خمنها الجميع (0)', en: 'Everyone guessed it (0)' };
      } else {
        basePoints = 0;
        reason = { ar: 'لم يخمنها أحد (0)', en: 'Nobody guessed it (0)' };
      }
    } else {
      const playerVoteSlot = state.votes[p.id];
      guessedCorrectly = Boolean(storytellerTableCard && playerVoteSlot === storytellerTableCard.slotNumber);

      // Count votes on this player's own submitted card(s)
      decoyBonus = tableCards
        .filter((tc) => tc.ownerId === p.id)
        .reduce((sum, tc) => sum + tc.voters.length, 0);

      if (outcome === 'some_guessed') {
        basePoints = guessedCorrectly ? 3 : 0;
        reason = guessedCorrectly
          ? { ar: 'تخمين صحيح (+3)', en: 'Correct guess (+3)' }
          : { ar: 'تخمين خاطئ (0)', en: 'Missed storyteller (0)' };
      } else {
        basePoints = 2;
        reason = { ar: 'تعويض الجولة (+2)', en: 'Round bonus (+2)' };
      }
    }

    const totalGained = basePoints + decoyBonus;
    entries.push({
      playerId: p.id,
      basePoints,
      decoyBonus,
      totalGained,
      guessedCorrectly,
      reason,
    });

    return {
      ...p,
      previousScore: p.score,
      score: p.score + totalGained,
    };
  });

  // Check if anyone reached targetScore immediately or if we show reveal first
  const reachedTarget = nextPlayers.some((p) => p.score >= state.rules.targetScore);

  const events: GameEngineEvent[] = [
    {
      type: 'safe',
      message:
        outcome === 'some_guessed'
          ? { ar: 'انكشفت البطاقات! تلميح متوازن للراوي', en: 'Cards revealed! Balanced clue!' }
          : { ar: 'انكشفت البطاقات! الراوي لم يحصد نقاطاً هذه الجولة', en: 'Cards revealed! 0 pts for storyteller' },
    },
  ];

  if (reachedTarget) {
    events.push({
      type: 'win',
      message: { ar: 'وصل لاعب إلى نقطة النهاية!', en: 'A player reached the target score!' },
    });
  }

  return {
    state: {
      ...state,
      phase: 'reveal',
      players: nextPlayers,
      tableCards,
      readyForNextRound: [],
      lastRoundResult: {
        round: state.round,
        storytellerId: storyteller.id,
        storytellerCardId: state.storytellerCardId ?? '',
        clueText: state.clueText,
        clueMode: state.clueMode,
        clueAudioDataUrl: state.clueAudioDataUrl,
        outcome,
        entries,
      },
    },
    events,
  };
}

function advanceFromReveal(state: DixitState): { state: DixitState; events: GameEngineEvent[] } {
  // 1. Check if target score was reached
  const maxScore = Math.max(...state.players.map((p) => p.score));
  if (maxScore >= state.rules.targetScore) {
    const winners = state.players.filter((p) => p.score === maxScore).map((p) => p.id);
    return {
      state: {
        ...state,
        phase: 'finished',
        winnerPlayerIds: winners,
        endReason: 'target_reached',
      },
      events: [
        {
          type: 'win',
          message: { ar: 'انتهت الحكاية! مبروك للفائز', en: 'Game over! Congratulations to the winner!' },
        },
      ],
    };
  }

  // 2. Discard used table cards
  const usedIds = state.tableCards.map((tc) => tc.cardId);
  const nextDiscard = [...state.discardPile, ...usedIds];

  // 3. Calculate how many cards are needed to refill all hands
  const cardsNeeded = state.players.reduce((sum, p) => sum + Math.max(0, state.handSize - p.hand.length), 0);

  // If deck doesn't have enough cards, check if we even have enough if we don't reshuffle, or per official rules:
  // "إذا نفدت بطاقات السحب قبل وصول أحد إلى 30 نقطة، يفوز صاحب أعلى نقاط."
  if (state.deck.length < cardsNeeded) {
    const winners = state.players.filter((p) => p.score === maxScore).map((p) => p.id);
    return {
      state: {
        ...state,
        phase: 'finished',
        discardPile: nextDiscard,
        winnerPlayerIds: winners,
        endReason: 'deck_exhausted',
      },
      events: [
        {
          type: 'win',
          message: { ar: 'نفدت بطاقات السحب! الفوز لصاحب أعلى نقاط', en: 'Draw deck exhausted! Highest score wins!' },
        },
      ],
    };
  }

  // 4. Deal cards back to handSize
  let deck = [...state.deck];
  const nextPlayers = state.players.map((p) => {
    const need = Math.max(0, state.handSize - p.hand.length);
    const drawn = deck.slice(0, need);
    deck = deck.slice(need);
    const hand = [...p.hand, ...drawn];
    return {
      ...p,
      hand,
      handCount: hand.length,
    };
  });

  const nextStorytellerIndex = (state.storytellerIndex + 1) % nextPlayers.length;

  return {
    state: {
      ...state,
      phase: 'clue',
      round: state.round + 1,
      players: nextPlayers,
      storytellerIndex: nextStorytellerIndex,
      deck,
      discardPile: nextDiscard,
      clueText: '',
      clueMode: 'text',
      clueAudioDataUrl: undefined,
      storytellerCardId: null,
      submissions: {},
      submittedPlayerIds: [],
      tableCards: [],
      votes: {},
      votedPlayerIds: [],
      readyForNextRound: [],
    },
    events: [
      {
        type: 'deal',
        message: { ar: 'جولة جديدة! تم سحب البطاقات وتدوير دور الراوي', en: 'New round! Cards drawn and storyteller rotated.' },
      },
    ],
  };
}

export function applyDixitAction(
  state: DixitState,
  playerId: string,
  action: DixitAction
): { state: DixitState; events: GameEngineEvent[]; error?: LocalizedText } {
  if (action.type === 'update_custom_pack') {
    const actor = state.players.find((p) => p.id === playerId);
    if (!actor) {
      return { state, events: [], error: { ar: 'لاعب غير موجود', en: 'Player not found' } };
    }

    const newCustomDefs: DixitCardDef[] = action.cards.slice(0, 80).map((c) => ({
      id: c.id,
      packId: 'custom',
      imagePath: c.imageDataUrl,
      title: { ar: c.title || 'بطاقة مخصصة', en: c.title || 'Custom Card' },
      isCustom: true,
      addedByName: actor.name,
    }));

    const nextCatalog: Record<string, DixitCardDef> = { ...state.cardCatalog };
    for (const def of newCustomDefs) {
      nextCatalog[def.id] = def;
    }

    const builtinIds = getCardsForPackSelection(state.rules.packSelection).map((c) => c.id);
    const customIds = newCustomDefs.map((c) => c.id);

    // Keep cards already in hands or on table out of the new draw pile
    const inUse = new Set<string>();
    for (const p of state.players) {
      for (const id of p.hand) inUse.add(id);
    }
    if (state.storytellerCardId) inUse.add(state.storytellerCardId);
    for (const tc of state.tableCards) inUse.add(tc.cardId);

    const pool =
      action.mode === 'only' && customIds.length >= state.players.length * state.handSize
        ? customIds
        : [...builtinIds, ...customIds];

    const nextDeck = shuffleWithSeed(
      pool.filter((id) => !inUse.has(id)),
      state.seed + Date.now()
    );

    return {
      state: {
        ...state,
        cardCatalog: nextCatalog,
        customCards: newCustomDefs,
        customPackMode: action.mode,
        deck: nextDeck,
      },
      events: [
        {
          type: 'deal',
          actorId: playerId,
          message: {
            ar: `تم تحديث حزمة البطاقات المخصصة (${newCustomDefs.length} بطاقة)`,
            en: `Custom card pack updated (${newCustomDefs.length} cards)`,
          },
        },
      ],
    };
  }

  if (state.phase === 'finished') {
    return { state, events: [], error: { ar: 'انتهت اللعبة بالفعل', en: 'Game already finished' } };
  }

  const storyteller = state.players[state.storytellerIndex];

  if (action.type === 'submit_clue') {
    if (state.phase !== 'clue') {
      return { state, events: [], error: { ar: 'ليس وقت تقديم التلميح', en: 'Not in clue phase' } };
    }
    if (playerId !== storyteller.id) {
      return { state, events: [], error: { ar: 'دور الراوي فقط', en: 'Only the storyteller can give a clue' } };
    }
    const actor = state.players.find((p) => p.id === playerId);
    if (!actor || !actor.hand.includes(action.cardId)) {
      return { state, events: [], error: { ar: 'البطاقة غير موجودة في يدك', en: 'Card not in your hand' } };
    }
    const trimmed = action.clueText.trim();
    const clueMode = action.clueMode ?? 'text';
    if (!trimmed && clueMode === 'text') {
      return { state, events: [], error: { ar: 'اكتب تلميحاً أولاً', en: 'Enter a clue first' } };
    }

    const displayClue =
      trimmed ||
      (clueMode === 'voice_live'
        ? '🎙️ تلميح صوتي مباشر'
        : clueMode === 'audio'
          ? '🔊 مقطع صوتي مسجّل'
          : '✨');

    const nextPlayers = state.players.map((p) =>
      p.id === playerId
        ? {
            ...p,
            hand: p.hand.filter((id) => id !== action.cardId),
            handCount: p.hand.length - 1,
          }
        : p
    );

    return {
      state: {
        ...state,
        phase: 'submit',
        players: nextPlayers,
        storytellerCardId: action.cardId,
        clueText: displayClue,
        clueMode,
        clueAudioDataUrl: action.clueAudioDataUrl,
        submissions: {},
        submittedPlayerIds: [],
      },
      events: [
        {
          type: 'card' as unknown as GameEngineEvent['type'],
          actorId: playerId,
          message: { ar: `أرسل ${actor.name} تلميحه! اختر بطاقتك سراً`, en: `${actor.name} gave a clue! Pick your card secretly.` },
        },
      ],
    };
  }

  if (action.type === 'submit_cards') {
    if (state.phase !== 'submit') {
      return { state, events: [], error: { ar: 'ليس وقت اختيار البطاقات', en: 'Not in card submission phase' } };
    }
    if (playerId === storyteller.id) {
      return { state, events: [], error: { ar: 'الراوي قدّم بطاقته بالفعل', en: 'Storyteller already submitted' } };
    }
    if (state.submittedPlayerIds.includes(playerId)) {
      return { state, events: [], error: { ar: 'لقد قدّمت بطاقتك بالفعل', en: 'You already submitted' } };
    }
    const actor = state.players.find((p) => p.id === playerId);
    if (!actor) {
      return { state, events: [], error: { ar: 'لاعب غير موجود', en: 'Player not found' } };
    }
    const uniqueIds = Array.from(new Set(action.cardIds));
    if (uniqueIds.length !== state.requiredSubmissions) {
      return {
        state,
        events: [],
        error: {
          ar: `يجب اختيار ${state.requiredSubmissions} بطاقة`,
          en: `Select ${state.requiredSubmissions} card(s)`,
        },
      };
    }
    if (!uniqueIds.every((id) => actor.hand.includes(id))) {
      return { state, events: [], error: { ar: 'بطاقة غير صالحة', en: 'Invalid card selection' } };
    }

    const nextPlayers = state.players.map((p) =>
      p.id === playerId
        ? {
            ...p,
            hand: p.hand.filter((id) => !uniqueIds.includes(id)),
            handCount: p.hand.length - uniqueIds.length,
          }
        : p
    );

    const nextSubmissions = { ...state.submissions, [playerId]: uniqueIds };
    const nextSubmittedIds = [...state.submittedPlayerIds, playerId];

    let nextState: DixitState = {
      ...state,
      players: nextPlayers,
      submissions: nextSubmissions,
      submittedPlayerIds: nextSubmittedIds,
    };

    const nonStorytellerCount = state.players.length - 1;
    const events: GameEngineEvent[] = [
      {
        type: 'deal',
        actorId: playerId,
        message: { ar: `وضع ${actor.name} بطاقته مقلوبة`, en: `${actor.name} placed a card face-down` },
      },
    ];

    if (nextSubmittedIds.length >= nonStorytellerCount) {
      nextState = transitionToVotePhase(nextState);
      events.push({
        type: 'exchange',
        message: { ar: 'تم خلط البطاقات! حان وقت التصويت السري', en: 'Cards shuffled! Secret voting begins.' },
      });
    }

    return { state: nextState, events };
  }

  if (action.type === 'cast_vote') {
    if (state.phase !== 'vote') {
      return { state, events: [], error: { ar: 'ليس وقت التصويت', en: 'Not in voting phase' } };
    }
    if (playerId === storyteller.id) {
      return { state, events: [], error: { ar: 'الراوي لا يصوّت', en: 'Storyteller does not vote' } };
    }
    if (state.votedPlayerIds.includes(playerId)) {
      return { state, events: [], error: { ar: 'لقد صوّتَ بالفعل', en: 'You already voted' } };
    }
    const targetCard = state.tableCards.find((tc) => tc.slotNumber === action.slotNumber);
    if (!targetCard) {
      return { state, events: [], error: { ar: 'رقم بطاقة غير صالح', en: 'Invalid card number' } };
    }
    if (targetCard.ownerId === playerId) {
      return { state, events: [], error: { ar: 'لا يمكنك التصويت لبطاقتك الخاصة', en: 'You cannot vote for your own card' } };
    }

    const nextVotes = { ...state.votes, [playerId]: action.slotNumber };
    const nextVotedIds = [...state.votedPlayerIds, playerId];

    const intermediateState: DixitState = {
      ...state,
      votes: nextVotes,
      votedPlayerIds: nextVotedIds,
    };

    const nonStorytellerCount = state.players.length - 1;
    if (nextVotedIds.length >= nonStorytellerCount) {
      return resolveRevealAndScoring(intermediateState);
    }

    return {
      state: intermediateState,
      events: [
        {
          type: 'move',
          actorId: playerId,
          message: { ar: 'تم تسجيل صوت سري', en: 'Secret vote cast' },
        },
      ],
    };
  }

  if (action.type === 'ready_next_round') {
    if (state.phase !== 'reveal') {
      return { state, events: [], error: { ar: 'اللعبة ليست في مرحلة الكشف', en: 'Not in reveal phase' } };
    }
    if (state.readyForNextRound.includes(playerId)) {
      return { state, events: [] };
    }
    const nextReady = [...state.readyForNextRound, playerId];
    if (nextReady.length >= state.players.length) {
      return advanceFromReveal({ ...state, readyForNextRound: nextReady });
    }
    return {
      state: { ...state, readyForNextRound: nextReady },
      events: [],
    };
  }

  if (action.type === 'force_next_round') {
    if (state.phase !== 'reveal') {
      return { state, events: [], error: { ar: 'اللعبة ليست في مرحلة الكشف', en: 'Not in reveal phase' } };
    }
    return advanceFromReveal(state);
  }

  return { state, events: [], error: { ar: 'إجراء غير معروف', en: 'Unknown action' } };
}

export function resolveDixitTimeout(state: DixitState): { state: DixitState; events: GameEngineEvent[] } {
  const storyteller = state.players[state.storytellerIndex];

  if (state.phase === 'clue') {
    const firstCard = storyteller.hand[0];
    if (!firstCard) return { state, events: [] };
    const res = applyDixitAction(state, storyteller.id, {
      type: 'submit_clue',
      cardId: firstCard,
      clueText: 'حكاية بلا كلمات ✨',
      clueMode: 'text',
    });
    return { state: res.state, events: res.events };
  }

  if (state.phase === 'submit') {
    let cur = state;
    const events: GameEngineEvent[] = [];
    for (const p of state.players) {
      if (p.id === storyteller.id || cur.submittedPlayerIds.includes(p.id)) continue;
      const autoCards = p.hand.slice(0, cur.requiredSubmissions);
      if (autoCards.length === cur.requiredSubmissions) {
        const res = applyDixitAction(cur, p.id, { type: 'submit_cards', cardIds: autoCards });
        cur = res.state;
        events.push(...res.events);
      }
    }
    return { state: cur, events };
  }

  if (state.phase === 'vote') {
    let cur = state;
    const events: GameEngineEvent[] = [];
    for (const p of state.players) {
      if (p.id === storyteller.id || cur.votedPlayerIds.includes(p.id)) continue;
      const eligible = cur.tableCards.find((tc) => tc.ownerId !== p.id);
      if (eligible) {
        const res = applyDixitAction(cur, p.id, { type: 'cast_vote', slotNumber: eligible.slotNumber });
        cur = res.state;
        events.push(...res.events);
      }
    }
    return { state: cur, events };
  }

  return { state, events: [] };
}

export function sanitizeDixitState(state: DixitState, viewerPlayerId: string | null): DixitState {
  const revealAll = state.phase === 'reveal' || state.phase === 'finished';

  const sanitizedPlayers = state.players.map((p) => ({
    ...p,
    hand: p.id === viewerPlayerId ? p.hand : [],
    handCount: p.hand.length,
  }));

  let sanitizedTableCards: DixitTableCard[] = [];
  if (state.phase === 'vote') {
    sanitizedTableCards = state.tableCards.map((tc) => ({
      slotNumber: tc.slotNumber,
      cardId: tc.cardId,
      ownerId: tc.ownerId === viewerPlayerId ? tc.ownerId : '',
      isStoryteller: false,
      voters: [],
      isOwnCard: tc.ownerId === viewerPlayerId,
    }));
  } else if (revealAll) {
    sanitizedTableCards = state.tableCards.map((tc) => ({
      ...tc,
      isOwnCard: tc.ownerId === viewerPlayerId,
    }));
  }

  return {
    ...state,
    players: sanitizedPlayers,
    deck: [], // never leak upcoming deck order
    discardPile: [],
    storytellerCardId: revealAll || viewerPlayerId === state.players[state.storytellerIndex]?.id ? state.storytellerCardId : null,
    submissions: viewerPlayerId && state.submissions[viewerPlayerId] ? { [viewerPlayerId]: state.submissions[viewerPlayerId] } : {},
    tableCards: sanitizedTableCards,
    votes: revealAll
      ? state.votes
      : viewerPlayerId && state.votes[viewerPlayerId] !== undefined
        ? { [viewerPlayerId]: state.votes[viewerPlayerId] }
        : {},
  };
}

export function getDixitMatchSummary(state: DixitState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;
  const playerKills: Record<string, number> = {};
  const playerBurns: Record<string, number> = {};
  for (const p of state.players) {
    playerKills[p.id] = p.score;
    playerBurns[p.id] = 0;
  }
  return {
    winnerPlayerIds: state.winnerPlayerIds,
    winnerTeamIndex: null,
    playerKills,
    playerBurns,
  };
}
