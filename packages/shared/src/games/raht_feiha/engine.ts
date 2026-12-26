import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import type { LocalizedText } from '../../types/platform.js';
import { RAHT_FEIHA_CARD_META } from './cards.js';
import type {
  PendingNopeAction,
  RahtFeihaAction,
  RahtFeihaCard,
  RahtFeihaCardType,
  RahtFeihaLogEntry,
  RahtFeihaModeId,
  RahtFeihaPlayer,
  RahtFeihaRules,
  RahtFeihaState,
  SanitizedRahtFeihaState,
} from './types.js';

export const DEFAULT_RAHT_FEIHA_RULES: RahtFeihaRules = {
  rahtFeihaCountMode: 'auto',
  turnTimerSeconds: 30,
  startingHandSize: 4,
  startingBishtCount: 1,
  extraBishtInDeck: true,
  enableNope: true,
  nopeWindowSeconds: 5,
  enableCombos: true,
  stackAttacks: true,
  showProbability: true,
  allowUndo: true,
};

function nextRand(rngState: number): { value: number; nextState: number } {
  let t = (rngState + 0x6d2b79f5) | 0;
  let nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

function shuffleWithSeed<T>(arr: T[], seed: number): { items: T[]; nextSeed: number } {
  const copy = [...arr];
  let rng = seed | 0;
  for (let i = copy.length - 1; i > 0; i--) {
    const r = nextRand(rng);
    rng = r.nextState;
    const j = Math.floor(r.value * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return { items: copy, nextSeed: rng };
}

function cloneState(state: RahtFeihaState): RahtFeihaState {
  return JSON.parse(JSON.stringify(state)) as RahtFeihaState;
}

function pushLog(
  state: RahtFeihaState,
  kind: RahtFeihaLogEntry['kind'],
  message: LocalizedText,
  actorId?: string
) {
  state.actionLog.unshift({
    id: `log_${Date.now()}_${state.actionLog.length}`,
    kind,
    message,
    actorId,
    timestamp: Date.now(),
  });
  if (state.actionLog.length > 40) {
    state.actionLog.length = 40;
  }
}

function findNextAlivePlayerIndex(players: RahtFeihaPlayer[], fromIndex: number): number {
  const total = players.length;
  for (let offset = 1; offset <= total; offset++) {
    const idx = (fromIndex + offset) % total;
    if (players[idx].alive) return idx;
  }
  return fromIndex;
}

function checkWinCondition(state: RahtFeihaState, events: GameEngineEvent[]): boolean {
  const alivePlayers = state.players.filter((p) => p.alive);
  if (alivePlayers.length === 0) return false;

  const isTeamMode = state.modeId === '4p_2v2';
  if (isTeamMode) {
    const aliveTeams = new Set(alivePlayers.map((p) => p.teamIndex));
    if (aliveTeams.size === 1) {
      const winningTeam = alivePlayers[0].teamIndex;
      const teamWinners = state.players.filter((p) => p.teamIndex === winningTeam).map((p) => p.id);
      state.phase = 'finished';
      state.winnerPlayerIds = teamWinners;
      state.winnerTeamIndex = winningTeam;
      const msg: LocalizedText = {
        ar: `🏆 فاز الفريق ${winningTeam === 0 ? 'الأول' : 'الثاني'}!`,
        en: `🏆 Team ${winningTeam + 1} wins the match!`,
      };
      pushLog(state, 'win', msg);
      events.push({ type: 'win', message: msg });
      return true;
    }
    return false;
  }

  if (alivePlayers.length === 1) {
    const winner = alivePlayers[0];
    state.phase = 'finished';
    state.winnerPlayerIds = [winner.id];
    state.winnerTeamIndex = null;
    const msg: LocalizedText = {
      ar: `🏆 ${winner.name} نجا حتى النهاية وفاز بالجولة!`,
      en: `🏆 ${winner.name} is the last survivor and wins!`,
    };
    pushLog(state, 'win', msg, winner.id);
    events.push({ type: 'win', actorId: winner.id, message: msg });
    return true;
  }
  return false;
}

function advanceTurn(state: RahtFeihaState) {
  if (state.turnsRemainingForCurrentPlayer > 1) {
    state.turnsRemainingForCurrentPlayer -= 1;
    return;
  }
  state.currentTurnIndex = findNextAlivePlayerIndex(state.players, state.currentTurnIndex);
  state.turnsRemainingForCurrentPlayer = 1;
  state.turnCount += 1;
}

export function createInitialRahtFeihaState(params: {
  modeId: RahtFeihaModeId;
  rules: RahtFeihaRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number }>;
  seed?: number;
}): RahtFeihaState {
  const { modeId, rules, players } = params;
  let rng = (params.seed ?? Date.now()) | 0;

  const sortedPlayers = [...players].sort((a, b) => a.seatIndex - b.seatIndex);
  let cardSeq = 1;
  const makeCard = (type: RahtFeihaCardType): RahtFeihaCard => ({
    id: `rf_${cardSeq++}_${type}`,
    type,
  });

  // Build base deck (action + character cards)
  const baseDeck: RahtFeihaCard[] = [];
  for (const meta of Object.values(RAHT_FEIHA_CARD_META)) {
    if (meta.type === 'raht_feiha' || meta.type === 'bisht') continue;
    if (meta.type === 'nope' && !rules.enableNope) continue;
    if (meta.category === 'combo' && !rules.enableCombos) continue;
    for (let i = 0; i < meta.deckCount; i++) {
      baseDeck.push(makeCard(meta.type));
    }
  }

  const shuffledBase = shuffleWithSeed(baseDeck, rng);
  rng = shuffledBase.nextSeed;
  const deck = shuffledBase.items;

  // Deal starting hands + starting bishts
  const rfPlayers: RahtFeihaPlayer[] = sortedPlayers.map((p) => {
    const hand: RahtFeihaCard[] = [];
    for (let i = 0; i < rules.startingHandSize; i++) {
      const card = deck.pop();
      if (card) hand.push(card);
    }
    for (let b = 0; b < rules.startingBishtCount; b++) {
      hand.push(makeCard('bisht'));
    }
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      alive: true,
      hand,
      eliminatedAtRound: null,
      defusesUsed: 0,
      attacksPlayed: 0,
      nopesPlayed: 0,
    };
  });

  // Extra Bisht cards in deck (standard has 6 total, so remaining up to 6 or at least 2)
  if (rules.extraBishtInDeck) {
    const totalUsedBishts = rfPlayers.length * rules.startingBishtCount;
    const extraCount = Math.max(2, 6 - totalUsedBishts);
    for (let i = 0; i < extraCount; i++) {
      deck.push(makeCard('bisht'));
    }
  }

  // Insert Raht Feiha cards
  const rahtFeihaCount =
    rules.rahtFeihaCountMode === 'auto'
      ? Math.max(1, rfPlayers.length - 1)
      : Math.max(1, Math.min(8, Number(rules.rahtFeihaCountMode) || rfPlayers.length - 1));

  for (let i = 0; i < rahtFeihaCount; i++) {
    deck.push(makeCard('raht_feiha'));
  }

  const finalShuffled = shuffleWithSeed(deck, rng);
  rng = finalShuffled.nextSeed;

  const state: RahtFeihaState = {
    gameId: 'raht_feiha',
    modeId,
    rules,
    phase: 'playing',
    players: rfPlayers,
    currentTurnIndex: 0,
    turnsRemainingForCurrentPlayer: 1,
    drawPile: finalShuffled.items,
    discardPile: [],
    pendingNope: null,
    pendingFavor: null,
    pendingDefuse: null,
    futurePeek: null,
    turnCount: 1,
    winnerPlayerIds: [],
    winnerTeamIndex: null,
    actionLog: [],
    lastDrawnCard: null,
    rngState: rng,
  };

  pushLog(state, 'system', {
    ar: `بدأت لعبة «رحت فيها»! تم وضع ${rahtFeihaCount} كروت «رحت فيها» داخل الرزمة (${state.drawPile.length} كرت).`,
    en: `Raht Feiha started! ${rahtFeihaCount} Raht Feiha cards shuffled into the ${state.drawPile.length}-card deck.`,
  });

  return state;
}

function executePendingAction(
  state: RahtFeihaState,
  pending: PendingNopeAction,
  events: GameEngineEvent[]
): void {
  const actor = state.players.find((p) => p.id === pending.actorId);
  if (!actor) return;

  switch (pending.kind) {
    case 'attack': {
      actor.attacksPlayed += 1;
      const nextIdx = findNextAlivePlayerIndex(state.players, state.currentTurnIndex);
      const addedTurns = 2;
      const nextTurns = state.rules.stackAttacks && state.turnsRemainingForCurrentPlayer > 1
        ? state.turnsRemainingForCurrentPlayer + addedTurns
        : addedTurns;
      state.currentTurnIndex = nextIdx;
      state.turnsRemainingForCurrentPlayer = nextTurns;
      state.turnCount += 1;
      const nextPlayer = state.players[nextIdx];
      const msg: LocalizedText = {
        ar: `⚡ ${actor.name} لعب هجوم! ${nextPlayer.name} عليه الآن ${nextTurns} أدوار متتالية.`,
        en: `⚡ ${actor.name} played Attack! ${nextPlayer.name} now takes ${nextTurns} turns.`,
      };
      pushLog(state, 'play', msg, actor.id);
      events.push({ type: 'force_burn', actorId: actor.id, targetId: nextPlayer.id, message: msg });
      break;
    }
    case 'skip': {
      const msg: LocalizedText = {
        ar: `⏭️ ${actor.name} تخطى دوره بدون سحب.`,
        en: `⏭️ ${actor.name} skipped drawing a card.`,
      };
      pushLog(state, 'play', msg, actor.id);
      events.push({ type: 'move', actorId: actor.id, message: msg });
      advanceTurn(state);
      break;
    }
    case 'shuffle': {
      const shuffled = shuffleWithSeed(state.drawPile, state.rngState);
      state.drawPile = shuffled.items;
      state.rngState = shuffled.nextSeed;
      const msg: LocalizedText = {
        ar: `🔀 ${actor.name} خلط رزمة السحب!`,
        en: `🔀 ${actor.name} shuffled the draw pile!`,
      };
      pushLog(state, 'play', msg, actor.id);
      events.push({ type: 'deal', actorId: actor.id, message: msg });
      break;
    }
    case 'see_future': {
      const top3 = state.drawPile.slice(0, 3);
      state.futurePeek = { playerId: actor.id, cards: top3 };
      const msg: LocalizedText = {
        ar: `🔮 ${actor.name} كشف أول ${top3.length} كروت من المستقبل.`,
        en: `🔮 ${actor.name} peeked at the top ${top3.length} cards.`,
      };
      pushLog(state, 'play', msg, actor.id);
      events.push({ type: 'move', actorId: actor.id, message: msg });
      break;
    }
    case 'favor': {
      const target = state.players.find((p) => p.id === pending.targetPlayerId && p.alive);
      if (!target || target.hand.length === 0) {
        pushLog(state, 'play', {
          ar: `${actor.name} طلب فزعة لكن الخصم لا يملك كروتاً.`,
          en: `${actor.name} played Favor, but target has no cards.`,
        });
        break;
      }
      state.phase = 'awaiting_favor';
      state.pendingFavor = { actorId: actor.id, targetPlayerId: target.id };
      const msg: LocalizedText = {
        ar: `🤝 ${actor.name} طلب فزعة من ${target.name} — بانتظار اختيار كرت.`,
        en: `🤝 ${actor.name} requested a Favor from ${target.name}.`,
      };
      pushLog(state, 'play', msg, actor.id);
      events.push({ type: 'exchange', actorId: actor.id, targetId: target.id, message: msg });
      break;
    }
    case 'combo_pair': {
      const target = state.players.find((p) => p.id === pending.targetPlayerId && p.alive);
      if (!target || target.hand.length === 0) {
        pushLog(state, 'steal', {
          ar: `${actor.name} لعب طقم كرتين لكن لا توجد كروت للسرقة.`,
          en: `${actor.name} played a pair combo, but target has no cards.`,
        });
        break;
      }
      const r = nextRand(state.rngState);
      state.rngState = r.nextState;
      const idx = Math.floor(r.value * target.hand.length);
      const [stolen] = target.hand.splice(idx, 1);
      actor.hand.push(stolen);
      const msg: LocalizedText = {
        ar: `🦊 ${actor.name} سرق كرتاً عشوائياً من ${target.name} بطقم كرتين!`,
        en: `🦊 ${actor.name} stole a random card from ${target.name} with a pair!`,
      };
      pushLog(state, 'steal', msg, actor.id);
      events.push({ type: 'swap', actorId: actor.id, targetId: target.id, message: msg });
      break;
    }
    case 'combo_triple': {
      const target = state.players.find((p) => p.id === pending.targetPlayerId && p.alive);
      const reqType = pending.requestedCardType;
      if (!target || !reqType) break;
      const foundIdx = target.hand.findIndex((c) => c.type === reqType);
      const cardTitle = RAHT_FEIHA_CARD_META[reqType].title;
      if (foundIdx >= 0) {
        const [stolen] = target.hand.splice(foundIdx, 1);
        actor.hand.push(stolen);
        const msg: LocalizedText = {
          ar: `🎯 ${actor.name} طلب «${cardTitle.ar}» من ${target.name} وأخذه بنجاح!`,
          en: `🎯 ${actor.name} named "${cardTitle.en}" and took it from ${target.name}!`,
        };
        pushLog(state, 'steal', msg, actor.id);
        events.push({ type: 'swap', actorId: actor.id, targetId: target.id, message: msg });
      } else {
        const msg: LocalizedText = {
          ar: `💨 ${actor.name} طلب «${cardTitle.ar}» من ${target.name} لكنه لم يجدها!`,
          en: `💨 ${actor.name} named "${cardTitle.en}" from ${target.name}, but they didn't have it!`,
        };
        pushLog(state, 'steal', msg, actor.id);
        events.push({ type: 'move', actorId: actor.id, targetId: target.id, message: msg });
      }
      break;
    }
    case 'combo_five': {
      const targetId = pending.targetDiscardCardId;
      if (!targetId) break;
      const idx = state.discardPile.findIndex((c) => c.id === targetId && c.type !== 'raht_feiha');
      if (idx >= 0) {
        const [recovered] = state.discardPile.splice(idx, 1);
        actor.hand.push(recovered);
        const cardTitle = RAHT_FEIHA_CARD_META[recovered.type].title;
        const msg: LocalizedText = {
          ar: `♻️ ${actor.name} لعب 5 كروت مختلفة وأخذ «${cardTitle.ar}» من الأرض!`,
          en: `♻️ ${actor.name} played 5 different cards and took "${cardTitle.en}" from the discard pile!`,
        };
        pushLog(state, 'steal', msg, actor.id);
        events.push({ type: 'deal', actorId: actor.id, message: msg });
      }
      break;
    }
  }
}

function resolvePendingNopeInternal(state: RahtFeihaState, events: GameEngineEvent[]) {
  const pending = state.pendingNope;
  if (!pending) return;
  state.pendingNope = null;
  state.phase = 'playing';

  if (pending.nopeCount % 2 === 1) {
    const msg: LocalizedText = {
      ar: `🚫 تم إلغاء الحركة بكرت «لا / وقف!»`,
      en: `🚫 Action was cancelled by a Nope!`,
    };
    pushLog(state, 'nope', msg);
    events.push({ type: 'burn', message: msg });
    return;
  }

  executePendingAction(state, pending, events);
}

function performDrawCard(state: RahtFeihaState, player: RahtFeihaPlayer, events: GameEngineEvent[]) {
  state.futurePeek = null;

  if (state.drawPile.length === 0) {
    // Reshuffle non-hazard discard cards if drawPile somehow emptied
    const recyclable = state.discardPile.filter((c) => c.type !== 'raht_feiha');
    if (recyclable.length === 0) {
      checkWinCondition(state, events);
      return;
    }
    state.discardPile = state.discardPile.filter((c) => c.type === 'raht_feiha');
    const reshuffled = shuffleWithSeed(recyclable, state.rngState);
    state.drawPile = reshuffled.items;
    state.rngState = reshuffled.nextSeed;
  }

  const drawn = state.drawPile.shift()!;
  if (drawn.type === 'raht_feiha') {
    const bishtIdx = player.hand.findIndex((c) => c.type === 'bisht');
    if (bishtIdx >= 0) {
      const [bishtCard] = player.hand.splice(bishtIdx, 1);
      state.discardPile.push(bishtCard);
      player.defusesUsed += 1;
      state.phase = 'awaiting_defuse_insert';
      state.pendingDefuse = { playerId: player.id, rahtFeihaCard: drawn };
      state.lastDrawnCard = { playerId: player.id, cardType: 'raht_feiha', survived: true };
      const msg: LocalizedText = {
        ar: `🛡️ ${player.name} سحب «رحت فيها!» لكنه نجا بكرت البشت!`,
        en: `🛡️ ${player.name} drew Raht Feiha but defused it with a Bisht!`,
      };
      pushLog(state, 'defuse', msg, player.id);
      events.push({ type: 'safe', actorId: player.id, message: msg });
      return;
    }

    // Eliminated!
    player.alive = false;
    player.eliminatedAtRound = state.turnCount;
    state.discardPile.push(drawn);
    state.lastDrawnCard = { playerId: player.id, cardType: 'raht_feiha', survived: false };
    const msg: LocalizedText = {
      ar: `💥 ${player.name} سحب «رحت فيها!» وخرج من اللعبة!`,
      en: `💥 ${player.name} drew Raht Feiha and is eliminated!`,
    };
    pushLog(state, 'eliminate', msg, player.id);
    events.push({ type: 'eat', actorId: player.id, message: msg });

    if (!checkWinCondition(state, events)) {
      state.currentTurnIndex = findNextAlivePlayerIndex(state.players, state.currentTurnIndex);
      state.turnsRemainingForCurrentPlayer = 1;
      state.turnCount += 1;
    }
    return;
  }

  // Safe card drawn
  player.hand.push(drawn);
  state.lastDrawnCard = { playerId: player.id, cardType: drawn.type, survived: true };
  const msg: LocalizedText = {
    ar: `🃏 ${player.name} سحب كرتاً وأنهى دوره بأمان.`,
    en: `🃏 ${player.name} drew a card safely.`,
  };
  pushLog(state, 'draw', msg, player.id);
  events.push({ type: 'deal', actorId: player.id, message: msg });
  advanceTurn(state);
}

export function applyRahtFeihaAction(
  rawState: RahtFeihaState,
  playerId: string,
  action: RahtFeihaAction
): { state: RahtFeihaState; events: GameEngineEvent[]; error?: LocalizedText } {
  const state = cloneState(rawState);
  const events: GameEngineEvent[] = [];

  if (state.phase === 'finished') {
    return {
      state: rawState,
      events,
      error: { ar: 'انتهت اللعبة بالفعل', en: 'Match has already finished' },
    };
  }

  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return { state: rawState, events, error: { ar: 'اللاعب غير موجود', en: 'Player not found' } };
  }

  if (action.type === 'dismiss_future_peek') {
    if (state.futurePeek?.playerId === playerId) {
      state.futurePeek = null;
    }
    return { state, events };
  }

  // Handle Nope Window actions
  if (state.phase === 'nope_window') {
    if (!state.pendingNope) {
      state.phase = 'playing';
      return { state, events };
    }

    if (action.type === 'play_nope') {
      if (!player.alive) {
        return { state: rawState, events, error: { ar: 'اللاعب خارج الجولة', en: 'Player is eliminated' } };
      }
      const nopeIdx = player.hand.findIndex((c) => c.id === action.cardId && c.type === 'nope');
      if (nopeIdx < 0) {
        return { state: rawState, events, error: { ar: 'لا تملك كرت لا / وقف', en: 'Nope card not found' } };
      }
      const [nopeCard] = player.hand.splice(nopeIdx, 1);
      state.discardPile.push(nopeCard);
      player.nopesPlayed += 1;
      state.pendingNope.nopeCount += 1;
      state.pendingNope.nopeHistory.push({ playerId: player.id, playerName: player.name });
      state.pendingNope.passedPlayerIds = [player.id];
      state.pendingNope.expiresAt = Date.now() + state.rules.nopeWindowSeconds * 1000;
      const msg: LocalizedText = {
        ar: `✋ ${player.name} لعب «لا / وقف!»`,
        en: `✋ ${player.name} played Nope!`,
      };
      pushLog(state, 'nope', msg, player.id);
      events.push({ type: 'burn', actorId: player.id, message: msg });
      return { state, events };
    }

    if (action.type === 'pass_nope') {
      if (!state.pendingNope.passedPlayerIds.includes(playerId)) {
        state.pendingNope.passedPlayerIds.push(playerId);
      }
      const aliveOthers = state.players.filter((p) => p.alive && p.id !== state.pendingNope!.actorId);
      const allPassed = aliveOthers.every((p) => state.pendingNope!.passedPlayerIds.includes(p.id));
      if (allPassed) {
        resolvePendingNopeInternal(state, events);
      }
      return { state, events };
    }

    if (action.type === 'resolve_nope') {
      resolvePendingNopeInternal(state, events);
      return { state, events };
    }

    return {
      state: rawState,
      events,
      error: { ar: 'بانتظار انتهاء نافذة كرت «لا / وقف»', en: 'Waiting for Nope window to resolve' },
    };
  }

  // Handle Awaiting Favor
  if (state.phase === 'awaiting_favor') {
    if (action.type !== 'give_favor_card' || state.pendingFavor?.targetPlayerId !== playerId) {
      return {
        state: rawState,
        events,
        error: { ar: 'بانتظار تسليم كرت الفزعة', en: 'Waiting for Favor card selection' },
      };
    }
    const cardIdx = player.hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx < 0) {
      return { state: rawState, events, error: { ar: 'الكرت غير موجود', en: 'Card not found' } };
    }
    const actor = state.players.find((p) => p.id === state.pendingFavor!.actorId);
    if (!actor) return { state: rawState, events };
    const [given] = player.hand.splice(cardIdx, 1);
    actor.hand.push(given);
    state.pendingFavor = null;
    state.phase = 'playing';
    const msg: LocalizedText = {
      ar: `🎁 ${player.name} أعطى كرتاً لـ ${actor.name}.`,
      en: `🎁 ${player.name} gave a card to ${actor.name}.`,
    };
    pushLog(state, 'steal', msg, player.id);
    events.push({ type: 'exchange', actorId: player.id, targetId: actor.id, message: msg });
    return { state, events };
  }

  // Handle Awaiting Defuse Insert
  if (state.phase === 'awaiting_defuse_insert') {
    if (action.type !== 'insert_raht_feiha' || state.pendingDefuse?.playerId !== playerId) {
      return {
        state: rawState,
        events,
        error: { ar: 'بانتظار إعادة كرت «رحت فيها» للرزمة', en: 'Waiting for Raht Feiha placement' },
      };
    }
    const card = state.pendingDefuse.rahtFeihaCard;
    const len = state.drawPile.length;
    let insertIdx = 0;
    if (action.position === 'top') insertIdx = 0;
    else if (action.position === 'second') insertIdx = Math.min(1, len);
    else if (action.position === 'bottom') insertIdx = len;
    else if (action.position === 'random') {
      const r = nextRand(state.rngState);
      state.rngState = r.nextState;
      insertIdx = Math.floor(r.value * (len + 1));
    } else if (typeof action.position === 'number') {
      insertIdx = Math.max(0, Math.min(len, Math.floor(action.position)));
    }
    state.drawPile.splice(insertIdx, 0, card);
    state.pendingDefuse = null;
    state.phase = 'playing';
    const msg: LocalizedText = {
      ar: `🤫 ${player.name} أعاد كرت «رحت فيها» سراً إلى الرزمة!`,
      en: `🤫 ${player.name} secretly placed Raht Feiha back into the deck!`,
    };
    pushLog(state, 'defuse', msg, player.id);
    events.push({ type: 'safe', actorId: player.id, message: msg });
    advanceTurn(state);
    return { state, events };
  }

  // Standard 'playing' phase: must be current player's turn
  const currentPlayer = state.players[state.currentTurnIndex];
  if (!currentPlayer || currentPlayer.id !== playerId || !player.alive) {
    return { state: rawState, events, error: { ar: 'ليس دورك الآن', en: 'Not your turn' } };
  }

  if (action.type === 'draw_card') {
    performDrawCard(state, player, events);
    return { state, events };
  }

  if (action.type === 'play_card') {
    const cardIdx = player.hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx < 0) {
      return { state: rawState, events, error: { ar: 'الكرت غير موجود في يدك', en: 'Card not in hand' } };
    }
    const card = player.hand[cardIdx];
    if (card.type === 'raht_feiha' || card.type === 'bisht' || card.type === 'nope') {
      return {
        state: rawState,
        events,
        error: { ar: 'لا يمكن لعب هذا الكرت بهذه الطريقة', en: 'This card cannot be played directly' },
      };
    }

    if (card.type === 'favor') {
      const target = state.players.find((p) => p.id === action.targetPlayerId && p.alive && p.id !== playerId);
      if (!target) {
        return { state: rawState, events, error: { ar: 'اختر لاعباً مستهدفاً صحيحاً', en: 'Select a valid target player' } };
      }
      if (target.hand.length === 0) {
        return { state: rawState, events, error: { ar: 'هذا اللاعب لا يملك أي كروت', en: 'Target player has no cards' } };
      }
    }

    // Remove card from hand to discardPile
    player.hand.splice(cardIdx, 1);
    state.discardPile.push(card);

    const pending: PendingNopeAction = {
      kind: card.type as PendingNopeAction['kind'],
      actorId: player.id,
      targetPlayerId: action.targetPlayerId,
      cardIds: [card.id],
      nopeCount: 0,
      nopeHistory: [],
      passedPlayerIds: [player.id],
      expiresAt: Date.now() + state.rules.nopeWindowSeconds * 1000,
    };

    if (state.rules.enableNope) {
      state.phase = 'nope_window';
      state.pendingNope = pending;
      const cardMeta = RAHT_FEIHA_CARD_META[card.type];
      pushLog(
        state,
        'play',
        {
          ar: `🃏 ${player.name} لعب «${cardMeta.title.ar}» — نافذة الرد بـ «لا» مفتوحة!`,
          en: `🃏 ${player.name} played ${cardMeta.title.en} — Nope window open!`,
        },
        player.id
      );
      events.push({
        type: 'move',
        actorId: player.id,
        message: { ar: `${player.name} لعب ${cardMeta.title.ar}`, en: `${player.name} played ${cardMeta.title.en}` },
      });
    } else {
      executePendingAction(state, pending, events);
    }

    return { state, events };
  }

  if (action.type === 'play_combo') {
    if (!state.rules.enableCombos) {
      return { state: rawState, events, error: { ar: 'الكومبو معطّل في القوانين', en: 'Combos are disabled' } };
    }
    const { cardIds, targetPlayerId, requestedCardType, targetDiscardCardId } = action;
    if (cardIds.length !== 2 && cardIds.length !== 3 && cardIds.length !== 5) {
      return {
        state: rawState,
        events,
        error: {
          ar: 'الكومبو يتطلب كرتين متطابقين، أو 3 متطابقة، أو 5 مختلفة',
          en: 'Combo requires 2 matching, 3 matching, or 5 different cards',
        },
      };
    }
    const uniqueIds = new Set(cardIds);
    if (uniqueIds.size !== cardIds.length) {
      return { state: rawState, events, error: { ar: 'كروت غير صالحة', en: 'Invalid cards' } };
    }
    const cards = cardIds.map((id) => player.hand.find((c) => c.id === id)).filter(Boolean) as RahtFeihaCard[];
    if (cards.length !== cardIds.length) {
      return { state: rawState, events, error: { ar: 'بعض الكروت غير موجودة في يدك', en: 'Some cards not in hand' } };
    }

    if (cardIds.length === 5) {
      const distinctTypes = new Set(cards.map((c) => c.type));
      if (distinctTypes.size !== 5) {
        return {
          state: rawState,
          events,
          error: { ar: 'يجب أن تكون الكروت الخمسة من أنواع مختلفة تماماً', en: 'All 5 cards must be different types' },
        };
      }
      const discardTarget = state.discardPile.find(
        (c) => c.id === targetDiscardCardId && c.type !== 'raht_feiha'
      );
      if (!discardTarget) {
        return {
          state: rawState,
          events,
          error: { ar: 'اختر ورقة صالحة من الورق المرمي في الأرض', en: 'Select a valid card from the discard pile' },
        };
      }

      player.hand = player.hand.filter((c) => !uniqueIds.has(c.id));
      state.discardPile.push(...cards);

      const pending: PendingNopeAction = {
        kind: 'combo_five',
        actorId: player.id,
        targetDiscardCardId: discardTarget.id,
        cardIds,
        nopeCount: 0,
        nopeHistory: [],
        passedPlayerIds: [player.id],
        expiresAt: Date.now() + state.rules.nopeWindowSeconds * 1000,
      };

      if (state.rules.enableNope) {
        state.phase = 'nope_window';
        state.pendingNope = pending;
        pushLog(
          state,
          'play',
          {
            ar: `♻️ ${player.name} لعب 5 كروت مختلفة لأخذ كرت من الأرض!`,
            en: `♻️ ${player.name} played 5 different cards to take a card from the discard pile!`,
          },
          player.id
        );
        events.push({
          type: 'deal',
          actorId: player.id,
          message: { ar: '5 كروت مختلفة', en: '5-card combo' },
        });
      } else {
        executePendingAction(state, pending, events);
      }
      return { state, events };
    }

    const firstType = cards[0].type;
    if (!cards.every((c) => c.type === firstType)) {
      return { state: rawState, events, error: { ar: 'يجب أن تكون جميع الكروت متطابقة', en: 'All combo cards must match' } };
    }
    const target = state.players.find((p) => p.id === targetPlayerId && p.alive && p.id !== playerId);
    if (!target) {
      return { state: rawState, events, error: { ar: 'اختر لاعباً مستهدفاً صحيحاً', en: 'Select a valid target player' } };
    }
    if (cardIds.length === 2 && target.hand.length === 0) {
      return { state: rawState, events, error: { ar: 'اللاعب المستهدف لا يملك كروتاً', en: 'Target has no cards' } };
    }
    if (cardIds.length === 3 && !requestedCardType) {
      return { state: rawState, events, error: { ar: 'حدد نوع الكرت المطلوب', en: 'Specify requested card type' } };
    }

    // Discard combo cards
    player.hand = player.hand.filter((c) => !uniqueIds.has(c.id));
    state.discardPile.push(...cards);

    const pending: PendingNopeAction = {
      kind: cardIds.length === 2 ? 'combo_pair' : 'combo_triple',
      actorId: player.id,
      targetPlayerId,
      requestedCardType,
      cardIds,
      nopeCount: 0,
      nopeHistory: [],
      passedPlayerIds: [player.id],
      expiresAt: Date.now() + state.rules.nopeWindowSeconds * 1000,
    };

    if (state.rules.enableNope) {
      state.phase = 'nope_window';
      state.pendingNope = pending;
      pushLog(
        state,
        'play',
        {
          ar: `✨ ${player.name} لعب طقم (${cardIds.length} كروت) ضد ${target.name}!`,
          en: `✨ ${player.name} played a ${cardIds.length}-card combo on ${target.name}!`,
        },
        player.id
      );
      events.push({
        type: 'swap',
        actorId: player.id,
        targetId: target.id,
        message: { ar: `طقم ضد ${target.name}`, en: `Combo on ${target.name}` },
      });
    } else {
      executePendingAction(state, pending, events);
    }
    return { state, events };
  }

  return { state: rawState, events, error: { ar: 'حركة غير مدعومة', en: 'Unsupported action' } };
}

export function resolveRahtFeihaTimeout(rawState: RahtFeihaState): {
  state: RahtFeihaState;
  events: GameEngineEvent[];
} {
  const state = cloneState(rawState);
  const events: GameEngineEvent[] = [];

  if (state.phase === 'finished') return { state, events };

  if (state.phase === 'nope_window') {
    resolvePendingNopeInternal(state, events);
    return { state, events };
  }

  if (state.phase === 'awaiting_favor' && state.pendingFavor) {
    const target = state.players.find((p) => p.id === state.pendingFavor!.targetPlayerId);
    if (target && target.hand.length > 0) {
      return applyRahtFeihaAction(state, target.id, {
        type: 'give_favor_card',
        cardId: target.hand[0].id,
      });
    }
    state.pendingFavor = null;
    state.phase = 'playing';
    return { state, events };
  }

  if (state.phase === 'awaiting_defuse_insert' && state.pendingDefuse) {
    return applyRahtFeihaAction(state, state.pendingDefuse.playerId, {
      type: 'insert_raht_feiha',
      position: 'random',
    });
  }

  if (state.phase === 'playing') {
    const current = state.players[state.currentTurnIndex];
    if (current && current.alive) {
      const drawnRes = applyRahtFeihaAction(state, current.id, { type: 'draw_card' });
      // If timeout caused defuse insert prompt, auto-insert randomly so game keeps flowing
      if (drawnRes.state.phase === 'awaiting_defuse_insert' && drawnRes.state.pendingDefuse) {
        const autoInsert = applyRahtFeihaAction(drawnRes.state, drawnRes.state.pendingDefuse.playerId, {
          type: 'insert_raht_feiha',
          position: 'random',
        });
        return { state: autoInsert.state, events: [...drawnRes.events, ...autoInsert.events] };
      }
      return { state: drawnRes.state, events: drawnRes.events };
    }
  }

  return { state, events };
}

export function sanitizeRahtFeihaState(
  state: RahtFeihaState,
  viewerPlayerId: string | null
): SanitizedRahtFeihaState {
  const rahtFeihaRemainingCount = state.drawPile.filter((c) => c.type === 'raht_feiha').length;
  return {
    gameId: 'raht_feiha',
    modeId: state.modeId,
    rules: state.rules,
    phase: state.phase,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      alive: p.alive,
      handCount: p.hand.length,
      hand: p.id === viewerPlayerId ? p.hand : null,
      eliminatedAtRound: p.eliminatedAtRound,
      defusesUsed: p.defusesUsed,
      attacksPlayed: p.attacksPlayed,
      nopesPlayed: p.nopesPlayed,
    })),
    currentTurnIndex: state.currentTurnIndex,
    turnsRemainingForCurrentPlayer: state.turnsRemainingForCurrentPlayer,
    drawPileCount: state.drawPile.length,
    rahtFeihaRemainingCount,
    discardPile: state.discardPile,
    pendingNope: state.pendingNope,
    pendingFavor: state.pendingFavor,
    pendingDefuse: state.pendingDefuse ? { playerId: state.pendingDefuse.playerId } : null,
    futurePeekCards:
      state.futurePeek && state.futurePeek.playerId === viewerPlayerId ? state.futurePeek.cards : null,
    turnCount: state.turnCount,
    winnerPlayerIds: state.winnerPlayerIds,
    winnerTeamIndex: state.winnerTeamIndex,
    actionLog: state.actionLog,
    lastDrawnCard: state.lastDrawnCard,
  };
}

export function getRahtFeihaMatchSummary(state: RahtFeihaState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;
  const playerKills: Record<string, number> = {};
  const playerBurns: Record<string, number> = {};
  for (const p of state.players) {
    playerKills[p.id] = p.attacksPlayed;
    playerBurns[p.id] = p.defusesUsed;
  }
  return {
    winnerPlayerIds: state.winnerPlayerIds,
    winnerTeamIndex: state.winnerTeamIndex,
    playerKills,
    playerBurns,
  };
}
