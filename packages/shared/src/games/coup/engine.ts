import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import type { LocalizedText } from '../../types/platform.js';
import type {
  CoupActionKind,
  CoupCard,
  CoupClientAction,
  CoupLogEntry,
  CoupPendingAction,
  CoupPendingLoss,
  CoupPlayer,
  CoupRole,
  CoupRules,
  CoupState,
} from './types.js';

export const ALL_COUP_ROLES: CoupRole[] = [
  'duke',
  'assassin',
  'captain',
  'ambassador',
  'contessa',
  'inquisitor',
];

export const ROLE_LABELS: Record<CoupRole, LocalizedText> = {
  duke: { ar: 'الدوق', en: 'Duke' },
  assassin: { ar: 'القاتل', en: 'Assassin' },
  captain: { ar: 'الكابتن', en: 'Captain' },
  ambassador: { ar: 'السفيرة', en: 'Ambassador' },
  contessa: { ar: 'الكونتيسة', en: 'Contessa' },
  inquisitor: { ar: 'المحقق', en: 'Inquisitor' },
};

export const DEFAULT_COUP_RULES: CoupRules = {
  reactionTimerSeconds: 15,
  turnTimerSeconds: 0,
  assassinChoosesVictimCard: false,
  allowUndo: false,
};

export function normalizeCoupRules(raw: Record<string, unknown>): CoupRules {
  const reaction = Number(raw.reactionTimerSeconds);
  const turn = Number(raw.turnTimerSeconds);
  return {
    reactionTimerSeconds: [0, 10, 15, 20, 30].includes(reaction) ? reaction : 15,
    turnTimerSeconds: [0, 30, 45, 60, 90].includes(turn) ? turn : 0,
    assassinChoosesVictimCard: Boolean(raw.assassinChoosesVictimCard),
    allowUndo: Boolean(raw.allowUndo),
  };
}

function nextRng(seed: number): { value: number; nextSeed: number } {
  const nextSeed = (seed * 1664525 + 1013904223) >>> 0;
  return { value: nextSeed / 4294967296, nextSeed };
}

function shuffleWithSeed<T>(items: T[], seed: number): { shuffled: T[]; nextSeed: number } {
  const arr = [...items];
  let s = seed >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    const r = nextRng(s);
    s = r.nextSeed;
    const j = Math.floor(r.value * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return { shuffled: arr, nextSeed: s };
}

function cloneState(state: CoupState): CoupState {
  return JSON.parse(JSON.stringify(state)) as CoupState;
}

function getPlayer(state: CoupState, playerId: string): CoupPlayer | undefined {
  return state.players.find((p) => p.id === playerId);
}

function getAlivePlayers(state: CoupState): CoupPlayer[] {
  return state.players.filter((p) => !p.eliminated);
}

function addLog(
  state: CoupState,
  tone: CoupLogEntry['tone'],
  message: LocalizedText,
): void {
  state.logs.unshift({
    id: `log_${state.turnNumber}_${state.logs.length}_${state.rngSeed}`,
    turnNumber: state.turnNumber,
    message,
    tone,
  });
  if (state.logs.length > 40) {
    state.logs.length = 40;
  }
}

function drawFromDeck(state: CoupState): CoupRole {
  if (state.deck.length === 0) {
    return 'duke';
  }
  return state.deck.shift()!;
}

function returnToDeckAndShuffle(state: CoupState, role: CoupRole): void {
  state.deck.push(role);
  const res = shuffleWithSeed(state.deck, state.rngSeed);
  state.deck = res.shuffled;
  state.rngSeed = res.nextSeed;
}

function checkWinner(state: CoupState, events: GameEngineEvent[]): boolean {
  const alive = getAlivePlayers(state);
  if (alive.length <= 1) {
    state.phase = 'finished';
    state.pendingAction = null;
    state.pendingLoss = null;
    state.exchangePool = null;
    state.examinedCard = null;
    state.winnerPlayerId = alive[0]?.id ?? null;
    if (alive[0]) {
      const msg: LocalizedText = {
        ar: `🏆 ${alive[0].name} هو الناجي الأخير وفاز بجولة كوب!`,
        en: `🏆 ${alive[0].name} is the last survivor and wins Coup!`,
      };
      addLog(state, 'win', msg);
      events.push({ type: 'win', actorId: alive[0].id, message: msg });
    }
    return true;
  }
  return false;
}

function advanceTurn(state: CoupState, events: GameEngineEvent[]): void {
  state.pendingAction = null;
  state.pendingLoss = null;
  state.exchangePool = null;
  state.exchangeKeepCount = 0;
  state.examinedCard = null;

  if (checkWinner(state, events)) return;

  const total = state.turnOrder.length;
  for (let step = 1; step <= total; step++) {
    const idx = (state.currentTurnIndex + step) % total;
    const p = getPlayer(state, state.turnOrder[idx]);
    if (p && !p.eliminated) {
      state.currentTurnIndex = idx;
      state.turnNumber += 1;
      state.phase = 'choose_action';
      return;
    }
  }
}

function revealCardAt(
  state: CoupState,
  player: CoupPlayer,
  cardIndex: number,
  killerId: string | undefined,
  events: GameEngineEvent[],
): void {
  const card = player.cards[cardIndex];
  if (!card || card.revealed) return;
  card.revealed = true;
  const roleLabel = ROLE_LABELS[card.role];
  const msg: LocalizedText = {
    ar: `💀 خسر ${player.name} بطاقة (${roleLabel.ar}) وكُشفت للجميع`,
    en: `💀 ${player.name} lost influence (${roleLabel.en})`,
  };
  addLog(state, 'loss', msg);
  events.push({
    type: 'burn',
    actorId: killerId,
    targetId: player.id,
    message: msg,
  });

  if (killerId && killerId !== player.id) {
    state.burns[killerId] = (state.burns[killerId] ?? 0) + 1;
  }

  const remaining = player.cards.filter((c) => !c.revealed);
  if (remaining.length === 0) {
    player.eliminated = true;
    const elimMsg: LocalizedText = {
      ar: `🚪 خرج ${player.name} من اللعبة بعد فقدان كل نفوذه`,
      en: `🚪 ${player.name} has been eliminated from the game`,
    };
    addLog(state, 'loss', elimMsg);
    if (killerId && killerId !== player.id) {
      state.kills[killerId] = (state.kills[killerId] ?? 0) + 1;
    }
  }
}

function triggerLoss(
  state: CoupState,
  loss: CoupPendingLoss,
  killerId: string | undefined,
  events: GameEngineEvent[],
): void {
  const victim = getPlayer(state, loss.playerId);
  if (!victim || victim.eliminated) {
    continueAfterLoss(state, loss.nextStep, events);
    return;
  }

  const unrevealedIndices = victim.cards
    .map((c, idx) => (c.revealed ? -1 : idx))
    .filter((idx) => idx >= 0);

  if (unrevealedIndices.length === 0) {
    victim.eliminated = true;
    continueAfterLoss(state, loss.nextStep, events);
    return;
  }

  // If losing 2 cards (e.g., target challenged assassin and lost) or only 1 card left: auto-reveal!
  if (loss.count >= unrevealedIndices.length) {
    for (const idx of unrevealedIndices) {
      revealCardAt(state, victim, idx, killerId, events);
    }
    if (checkWinner(state, events)) return;
    continueAfterLoss(state, loss.nextStep, events);
    return;
  }

  // Otherwise victim (or assassin if assassinChoosesVictimCard) must choose 1 of 2 cards
  state.phase = 'choose_loss';
  state.pendingLoss = loss;
}

function continueAfterLoss(
  state: CoupState,
  nextStep: CoupPendingLoss['nextStep'],
  events: GameEngineEvent[],
): void {
  if (checkWinner(state, events)) return;

  if (nextStep.type === 'next_turn') {
    advanceTurn(state, events);
    return;
  }
  if (nextStep.type === 'open_block') {
    const action = nextStep.action;
    const target = action.targetId ? getPlayer(state, action.targetId) : undefined;
    if (!target || target.eliminated) {
      advanceTurn(state, events);
      return;
    }
    state.pendingAction = { ...action, respondedPlayerIds: [] };
    state.phase = 'awaiting_block';
    return;
  }
  if (nextStep.type === 'resolve_action') {
    resolveAction(state, nextStep.action, events);
  }
}

function getEligibleBlockResponders(state: CoupState, pending: CoupPendingAction): string[] {
  if (pending.kind === 'income_2') {
    return getAlivePlayers(state)
      .filter((p) => p.id !== pending.actorId)
      .map((p) => p.id);
  }
  if (pending.kind === 'assassinate' || pending.kind === 'steal') {
    const target = pending.targetId ? getPlayer(state, pending.targetId) : undefined;
    return target && !target.eliminated ? [target.id] : [];
  }
  return [];
}

function getEligibleChallengeResponders(state: CoupState, claimantId: string): string[] {
  return getAlivePlayers(state)
    .filter((p) => p.id !== claimantId)
    .map((p) => p.id);
}

function resolveAction(
  state: CoupState,
  pending: CoupPendingAction,
  events: GameEngineEvent[],
): void {
  const actor = getPlayer(state, pending.actorId);
  if (!actor || actor.eliminated) {
    advanceTurn(state, events);
    return;
  }

  switch (pending.kind) {
    case 'income_2': {
      actor.coins += 2;
      const msg: LocalizedText = {
        ar: `🪙 أخذ ${actor.name} عملتين (دخل)`,
        en: `🪙 ${actor.name} took 2 coins (Income)`,
      };
      addLog(state, 'action', msg);
      events.push({ type: 'move', actorId: actor.id, message: msg });
      advanceTurn(state, events);
      return;
    }

    case 'tax': {
      actor.coins += 3;
      const msg: LocalizedText = {
        ar: `👑 أخذ ${actor.name} 3 عملات بقدرة الدوق`,
        en: `👑 ${actor.name} took 3 coins with Duke`,
      };
      addLog(state, 'action', msg);
      events.push({ type: 'move', actorId: actor.id, message: msg });
      advanceTurn(state, events);
      return;
    }

    case 'steal': {
      const target = pending.targetId ? getPlayer(state, pending.targetId) : undefined;
      if (!target || target.eliminated) {
        advanceTurn(state, events);
        return;
      }
      const stolen = Math.min(2, target.coins);
      target.coins -= stolen;
      actor.coins += stolen;
      const msg: LocalizedText = {
        ar: `🏴‍☠️ سرق ${actor.name} ${stolen} عملات من ${target.name}`,
        en: `🏴‍☠️ ${actor.name} stole ${stolen} coins from ${target.name}`,
      };
      addLog(state, 'action', msg);
      events.push({ type: 'eat', actorId: actor.id, targetId: target.id, message: msg });
      advanceTurn(state, events);
      return;
    }

    case 'assassinate': {
      const target = pending.targetId ? getPlayer(state, pending.targetId) : undefined;
      if (!target || target.eliminated) {
        advanceTurn(state, events);
        return;
      }
      const chooserId = state.rules.assassinChoosesVictimCard ? actor.id : target.id;
      triggerLoss(
        state,
        {
          playerId: target.id,
          chooserId,
          reason: 'assassinate',
          count: 1,
          nextStep: { type: 'next_turn' },
        },
        actor.id,
        events,
      );
      return;
    }

    case 'exchange': {
      const unrevealed = actor.cards.filter((c) => !c.revealed);
      const drawn: CoupCard[] = [
        { id: `ex_${state.turnNumber}_1_${state.rngSeed}`, role: drawFromDeck(state), revealed: false },
        { id: `ex_${state.turnNumber}_2_${state.rngSeed}`, role: drawFromDeck(state), revealed: false },
      ];
      state.exchangePool = [...unrevealed, ...drawn];
      state.exchangeKeepCount = unrevealed.length;
      state.phase = 'ambassador_exchange';
      return;
    }

    case 'inquisitor_exchange': {
      const unrevealed = actor.cards.filter((c) => !c.revealed);
      const drawn: CoupCard[] = [
        { id: `inx_${state.turnNumber}_1_${state.rngSeed}`, role: drawFromDeck(state), revealed: false },
      ];
      state.exchangePool = [...unrevealed, ...drawn];
      state.exchangeKeepCount = unrevealed.length;
      state.phase = 'inquisitor_exchange';
      return;
    }

    case 'inquisitor_examine': {
      const target = pending.targetId ? getPlayer(state, pending.targetId) : undefined;
      if (!target || target.eliminated) {
        advanceTurn(state, events);
        return;
      }
      const unrevealedIndices = target.cards
        .map((c, i) => (c.revealed ? -1 : i))
        .filter((i) => i >= 0);
      if (unrevealedIndices.length === 1) {
        const idx = unrevealedIndices[0];
        state.examinedCard = {
          targetId: target.id,
          cardIndex: idx,
          role: target.cards[idx].role,
        };
        state.phase = 'inquisitor_examine_decide';
      } else {
        state.phase = 'inquisitor_examine_choose';
      }
      return;
    }

    default:
      advanceTurn(state, events);
  }
}

function proceedAfterChallengePassed(
  state: CoupState,
  pending: CoupPendingAction,
  events: GameEngineEvent[],
): void {
  // Character action was NOT challenged (or challenger lost)
  if (pending.kind === 'assassinate' || pending.kind === 'steal') {
    const target = pending.targetId ? getPlayer(state, pending.targetId) : undefined;
    if (!target || target.eliminated) {
      advanceTurn(state, events);
      return;
    }
    state.pendingAction = { ...pending, respondedPlayerIds: [] };
    state.phase = 'awaiting_block';
    return;
  }
  resolveAction(state, pending, events);
}

export function createInitialCoupState(params: {
  modeId: string;
  rules: CoupRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number }>;
  seed?: number;
}): CoupState {
  const seed = (params.seed ?? Date.now()) >>> 0;
  // Build 18-card deck (3 of each of the 6 characters)
  const rawDeck: CoupRole[] = [];
  for (const role of ALL_COUP_ROLES) {
    rawDeck.push(role, role, role);
  }
  const { shuffled, nextSeed } = shuffleWithSeed(rawDeck, seed);

  const sortedPlayers = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);
  const deck = [...shuffled];

  const players: CoupPlayer[] = sortedPlayers.map((p) => {
    const c1 = deck.shift()!;
    const c2 = deck.shift()!;
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      coins: 2,
      cards: [
        { id: `${p.id}_c0`, role: c1, revealed: false },
        { id: `${p.id}_c1`, role: c2, revealed: false },
      ],
      eliminated: false,
    };
  });

  const kills: Record<string, number> = {};
  const burns: Record<string, number> = {};
  for (const p of players) {
    kills[p.id] = 0;
    burns[p.id] = 0;
  }

  return {
    modeId: params.modeId,
    rules: params.rules,
    players,
    deck,
    turnOrder: players.map((p) => p.id),
    currentTurnIndex: 0,
    turnNumber: 1,
    phase: 'choose_action',
    pendingAction: null,
    pendingLoss: null,
    exchangePool: null,
    exchangeKeepCount: 0,
    examinedCard: null,
    winnerPlayerId: null,
    logs: [
      {
        id: 'log_start',
        turnNumber: 1,
        tone: 'neutral',
        message: {
          ar: '🃏 بدأت جولة كوب! لكل لاعب بطاقتان سريتان وعملتان.',
          en: '🃏 Coup match started! Each player begins with 2 hidden cards and 2 coins.',
        },
      },
    ],
    rngSeed: nextSeed,
    kills,
    burns,
  };
}

export function applyCoupAction(
  prevState: CoupState,
  playerId: string,
  action: CoupClientAction,
): { state: CoupState; events: GameEngineEvent[]; error?: LocalizedText } {
  if (prevState.phase === 'finished') {
    return {
      state: prevState,
      events: [],
      error: { ar: 'انتهت الجولة بالفعل', en: 'The match is already finished' },
    };
  }

  const state = cloneState(prevState);
  const events: GameEngineEvent[] = [];
  const actor = getPlayer(state, playerId);
  if (!actor) {
    return { state: prevState, events: [], error: { ar: 'لاعب غير موجود', en: 'Player not found' } };
  }

  // 1. CHOOSE ACTION
  if (state.phase === 'choose_action') {
    const activeId = state.turnOrder[state.currentTurnIndex];
    if (playerId !== activeId) {
      return { state: prevState, events: [], error: { ar: 'ليس دورك الآن', en: 'Not your turn' } };
    }
    if (action.type !== 'declare_action') {
      return { state: prevState, events: [], error: { ar: 'اختر إجراءً في دورك', en: 'Choose an action for your turn' } };
    }

    if (actor.coins >= 10 && action.kind !== 'coup') {
      return {
        state: prevState,
        events: [],
        error: {
          ar: 'لديك 10 عملات أو أكثر — يجب تنفيذ انقلاب (Coup)!',
          en: 'You have 10+ coins — you must launch a Coup!',
        },
      };
    }

    const needsTarget: CoupActionKind[] = ['coup', 'assassinate', 'steal', 'inquisitor_examine'];
    let target: CoupPlayer | undefined;
    if (needsTarget.includes(action.kind)) {
      target = action.targetId ? getPlayer(state, action.targetId) : undefined;
      if (!target || target.eliminated || target.id === actor.id) {
        return { state: prevState, events: [], error: { ar: 'اختر خصماً صالحاً', en: 'Select a valid opponent' } };
      }
    }

    switch (action.kind) {
      case 'income_1': {
        actor.coins += 1;
        const msg: LocalizedText = {
          ar: `🪙 أخذ ${actor.name} عملة واحدة (دخل آمن)`,
          en: `🪙 ${actor.name} took 1 coin (Safe Income)`,
        };
        addLog(state, 'action', msg);
        events.push({ type: 'move', actorId: actor.id, message: msg });
        advanceTurn(state, events);
        return { state, events };
      }

      case 'income_2': {
        const pending: CoupPendingAction = {
          kind: 'income_2',
          actorId: actor.id,
          costPaid: 0,
          respondedPlayerIds: [],
        };
        state.pendingAction = pending;
        state.phase = 'awaiting_block';
        const msg: LocalizedText = {
          ar: `💰 يطلب ${actor.name} أخذ عملتين — هل يمنعه الدوق؟`,
          en: `💰 ${actor.name} attempts to take 2 coins — any Duke block?`,
        };
        addLog(state, 'action', msg);
        return { state, events };
      }

      case 'coup': {
        if (actor.coins < 7) {
          return { state: prevState, events: [], error: { ar: 'تحتاج 7 عملات للانقلاب', en: 'Need 7 coins for Coup' } };
        }
        actor.coins -= 7;
        const msg: LocalizedText = {
          ar: `💥 نفّذ ${actor.name} انقلاباً (Coup) ضد ${target!.name}!`,
          en: `💥 ${actor.name} launched a Coup against ${target!.name}!`,
        };
        addLog(state, 'action', msg);
        events.push({ type: 'force_burn', actorId: actor.id, targetId: target!.id, message: msg });
        triggerLoss(
          state,
          {
            playerId: target!.id,
            chooserId: target!.id,
            reason: 'coup',
            count: 1,
            nextStep: { type: 'next_turn' },
          },
          actor.id,
          events,
        );
        return { state, events };
      }

      case 'tax': {
        state.pendingAction = {
          kind: 'tax',
          actorId: actor.id,
          claimedRole: 'duke',
          costPaid: 0,
          respondedPlayerIds: [],
        };
        state.phase = 'awaiting_challenge';
        const msg: LocalizedText = {
          ar: `👑 يدّعي ${actor.name} أنه (الدوق) لأخذ 3 عملات`,
          en: `👑 ${actor.name} claims Duke to take 3 coins`,
        };
        addLog(state, 'action', msg);
        return { state, events };
      }

      case 'assassinate': {
        if (actor.coins < 3) {
          return { state: prevState, events: [], error: { ar: 'تحتاج 3 عملات للاغتيال', en: 'Need 3 coins to Assassinate' } };
        }
        actor.coins -= 3;
        state.pendingAction = {
          kind: 'assassinate',
          actorId: actor.id,
          targetId: target!.id,
          claimedRole: 'assassin',
          costPaid: 3,
          respondedPlayerIds: [],
        };
        state.phase = 'awaiting_challenge';
        const msg: LocalizedText = {
          ar: `🗡️ يدّعي ${actor.name} أنه (القاتل) لاغتيال ${target!.name}`,
          en: `🗡️ ${actor.name} claims Assassin to assassinate ${target!.name}`,
        };
        addLog(state, 'action', msg);
        return { state, events };
      }

      case 'steal': {
        state.pendingAction = {
          kind: 'steal',
          actorId: actor.id,
          targetId: target!.id,
          claimedRole: 'captain',
          costPaid: 0,
          respondedPlayerIds: [],
        };
        state.phase = 'awaiting_challenge';
        const msg: LocalizedText = {
          ar: `🏴‍☠️ يدّعي ${actor.name} أنه (الكابتن) للسرقة من ${target!.name}`,
          en: `🏴‍☠️ ${actor.name} claims Captain to steal from ${target!.name}`,
        };
        addLog(state, 'action', msg);
        return { state, events };
      }

      case 'exchange': {
        state.pendingAction = {
          kind: 'exchange',
          actorId: actor.id,
          claimedRole: 'ambassador',
          costPaid: 0,
          respondedPlayerIds: [],
        };
        state.phase = 'awaiting_challenge';
        const msg: LocalizedText = {
          ar: `📜 يدّعي ${actor.name} أنه (السفيرة) لاستبدال البطاقات`,
          en: `📜 ${actor.name} claims Ambassador to exchange cards`,
        };
        addLog(state, 'action', msg);
        return { state, events };
      }

      case 'inquisitor_exchange': {
        state.pendingAction = {
          kind: 'inquisitor_exchange',
          actorId: actor.id,
          claimedRole: 'inquisitor',
          costPaid: 0,
          respondedPlayerIds: [],
        };
        state.phase = 'awaiting_challenge';
        const msg: LocalizedText = {
          ar: `🔍 يدّعي ${actor.name} أنه (المحقق) لتبديل ورقة`,
          en: `🔍 ${actor.name} claims Inquisitor to exchange a card`,
        };
        addLog(state, 'action', msg);
        return { state, events };
      }

      case 'inquisitor_examine': {
        state.pendingAction = {
          kind: 'inquisitor_examine',
          actorId: actor.id,
          targetId: target!.id,
          claimedRole: 'inquisitor',
          costPaid: 0,
          respondedPlayerIds: [],
        };
        state.phase = 'awaiting_challenge';
        const msg: LocalizedText = {
          ar: `🔍 يدّعي ${actor.name} أنه (المحقق) لفحص بطاقة ${target!.name}`,
          en: `🔍 ${actor.name} claims Inquisitor to examine ${target!.name}'s card`,
        };
        addLog(state, 'action', msg);
        return { state, events };
      }
    }
  }

  // 2. AWAITING CHALLENGE (Character Action)
  if (state.phase === 'awaiting_challenge' && state.pendingAction) {
    const pending = state.pendingAction;
    if (actor.eliminated || actor.id === pending.actorId) {
      return { state: prevState, events: [], error: { ar: 'لا يمكنك الرد على هذا الإجراء', en: 'Cannot respond to this action' } };
    }

    if (action.type === 'accept') {
      if (!pending.respondedPlayerIds.includes(actor.id)) {
        pending.respondedPlayerIds.push(actor.id);
      }
      const eligible = getEligibleChallengeResponders(state, pending.actorId);
      if (eligible.every((id) => pending.respondedPlayerIds.includes(id))) {
        proceedAfterChallengePassed(state, pending, events);
      }
      return { state, events };
    }

    if (action.type === 'challenge') {
      const claimant = getPlayer(state, pending.actorId)!;
      const claimedRole = pending.claimedRole!;
      const matchingCardIdx = claimant.cards.findIndex((c) => !c.revealed && c.role === claimedRole);

      if (matchingCardIdx >= 0) {
        // Claimant is HONEST!
        const roleLabel = ROLE_LABELS[claimedRole];
        const msg: LocalizedText = {
          ar: `✅ كذّب ${actor.name} اللاعب ${claimant.name} لكنه كان صادقاً (${roleLabel.ar})!`,
          en: `✅ ${actor.name} challenged ${claimant.name}, who was HONEST (${roleLabel.en})!`,
        };
        addLog(state, 'challenge', msg);

        // Swap revealed card with deck
        returnToDeckAndShuffle(state, claimedRole);
        claimant.cards[matchingCardIdx] = {
          id: `${claimant.id}_swap_${state.turnNumber}_${state.rngSeed}`,
          role: drawFromDeck(state),
          revealed: false,
        };

        // Custom double-loss rule: if target challenged Assassin and lost, target loses ALL cards!
        const isTargetChallengingAssassin =
          pending.kind === 'assassinate' && actor.id === pending.targetId;

        if (isTargetChallengingAssassin) {
          const dblMsg: LocalizedText = {
            ar: `💥💀 ${actor.name} كذّب القاتل وخسر التحدي — يفقد كل بطاقتيه فوراً!`,
            en: `💥💀 ${actor.name} challenged the Assassin and lost — loses ALL cards!`,
          };
          addLog(state, 'loss', dblMsg);
          triggerLoss(
            state,
            {
              playerId: actor.id,
              chooserId: actor.id,
              reason: 'challenge_failed',
              count: 2,
              nextStep: { type: 'next_turn' },
            },
            claimant.id,
            events,
          );
          return { state, events };
        }

        // Otherwise challenger loses 1 card, then action proceeds (or opens block window)
        const nextStep: CoupPendingLoss['nextStep'] =
          pending.kind === 'assassinate' || pending.kind === 'steal'
            ? { type: 'open_block', action: pending }
            : { type: 'resolve_action', action: pending };

        triggerLoss(
          state,
          {
            playerId: actor.id,
            chooserId: actor.id,
            reason: 'challenge_failed',
            count: 1,
            nextStep,
          },
          claimant.id,
          events,
        );
        return { state, events };
      } else {
        // Claimant LIED!
        const roleLabel = ROLE_LABELS[claimedRole];
        const msg: LocalizedText = {
          ar: `🚨 كشف ${actor.name} كذب ${claimant.name}! لم يكن يملك (${roleLabel.ar})`,
          en: `🚨 ${actor.name} caught ${claimant.name} bluffing (${roleLabel.en})!`,
        };
        addLog(state, 'challenge', msg);

        // Refund Assassin cost if bluff failed
        if (pending.costPaid > 0) {
          claimant.coins += pending.costPaid;
        }

        triggerLoss(
          state,
          {
            playerId: claimant.id,
            chooserId: claimant.id,
            reason: 'challenge_failed',
            count: 1,
            nextStep: { type: 'next_turn' },
          },
          actor.id,
          events,
        );
        return { state, events };
      }
    }
  }

  // 3. AWAITING BLOCK
  if (state.phase === 'awaiting_block' && state.pendingAction) {
    const pending = state.pendingAction;
    const eligible = getEligibleBlockResponders(state, pending);
    if (!eligible.includes(actor.id)) {
      return { state: prevState, events: [], error: { ar: 'ليس دورك للمنع', en: 'Not eligible to block' } };
    }

    if (action.type === 'accept') {
      if (!pending.respondedPlayerIds.includes(actor.id)) {
        pending.respondedPlayerIds.push(actor.id);
      }
      if (eligible.every((id) => pending.respondedPlayerIds.includes(id))) {
        resolveAction(state, pending, events);
      }
      return { state, events };
    }

    if (action.type === 'block') {
      const allowedBlockRoles: Record<string, CoupRole[]> = {
        income_2: ['duke'],
        assassinate: ['contessa'],
        steal: ['captain', 'ambassador', 'inquisitor'],
      };
      const validRoles = allowedBlockRoles[pending.kind] ?? [];
      if (!validRoles.includes(action.role)) {
        return { state: prevState, events: [], error: { ar: 'هذه الشخصية لا تمنع هذا الإجراء', en: 'This role cannot block this action' } };
      }

      pending.blockerId = actor.id;
      pending.blockClaimedRole = action.role;
      pending.respondedPlayerIds = [];
      state.phase = 'awaiting_block_challenge';

      const roleLabel = ROLE_LABELS[action.role];
      const msg: LocalizedText = {
        ar: `🛡️ منع ${actor.name} الإجراء بادّعاء (${roleLabel.ar})!`,
        en: `🛡️ ${actor.name} blocks by claiming ${roleLabel.en}!`,
      };
      addLog(state, 'block', msg);
      return { state, events };
    }
  }

  // 4. AWAITING BLOCK CHALLENGE
  if (state.phase === 'awaiting_block_challenge' && state.pendingAction) {
    const pending = state.pendingAction;
    const blockerId = pending.blockerId!;
    if (actor.eliminated || actor.id === blockerId) {
      return { state: prevState, events: [], error: { ar: 'لا يمكنك الاعتراض على نفسك', en: 'Cannot challenge yourself' } };
    }

    if (action.type === 'accept') {
      if (!pending.respondedPlayerIds.includes(actor.id)) {
        pending.respondedPlayerIds.push(actor.id);
      }
      const eligible = getEligibleChallengeResponders(state, blockerId);
      if (eligible.every((id) => pending.respondedPlayerIds.includes(id))) {
        const msg: LocalizedText = {
          ar: `🛡️ تم قبول المنع — فشل الإجراء`,
          en: `🛡️ Block accepted — action blocked`,
        };
        addLog(state, 'block', msg);
        advanceTurn(state, events);
      }
      return { state, events };
    }

    if (action.type === 'challenge') {
      const blocker = getPlayer(state, blockerId)!;
      const claimedRole = pending.blockClaimedRole!;
      const matchingCardIdx = blocker.cards.findIndex((c) => !c.revealed && c.role === claimedRole);

      if (matchingCardIdx >= 0) {
        // Blocker was HONEST!
        const roleLabel = ROLE_LABELS[claimedRole];
        const msg: LocalizedText = {
          ar: `✅ كذّب ${actor.name} منع ${blocker.name} لكنه كان صادقاً (${roleLabel.ar})!`,
          en: `✅ ${actor.name} challenged ${blocker.name}'s block, who was HONEST (${roleLabel.en})!`,
        };
        addLog(state, 'challenge', msg);

        returnToDeckAndShuffle(state, claimedRole);
        blocker.cards[matchingCardIdx] = {
          id: `${blocker.id}_bswap_${state.turnNumber}_${state.rngSeed}`,
          role: drawFromDeck(state),
          revealed: false,
        };

        triggerLoss(
          state,
          {
            playerId: actor.id,
            chooserId: actor.id,
            reason: 'challenge_failed',
            count: 1,
            nextStep: { type: 'next_turn' },
          },
          blocker.id,
          events,
        );
        return { state, events };
      } else {
        // Blocker LIED! Blocker loses 1 card AND original action succeeds!
        const roleLabel = ROLE_LABELS[claimedRole];
        const msg: LocalizedText = {
          ar: `🚨 كشف ${actor.name} كذب منع ${blocker.name} (${roleLabel.ar})! ينفّذ الإجراء الأصلي`,
          en: `🚨 ${actor.name} caught ${blocker.name}'s bluff (${roleLabel.en})! Original action succeeds`,
        };
        addLog(state, 'challenge', msg);

        triggerLoss(
          state,
          {
            playerId: blocker.id,
            chooserId: blocker.id,
            reason: 'challenge_failed',
            count: 1,
            nextStep: { type: 'resolve_action', action: pending },
          },
          actor.id,
          events,
        );
        return { state, events };
      }
    }
  }

  // 5. CHOOSE LOSS
  if (state.phase === 'choose_loss' && state.pendingLoss) {
    const loss = state.pendingLoss;
    if (actor.id !== loss.chooserId) {
      return { state: prevState, events: [], error: { ar: 'ليس دورك لاختيار البطاقة', en: 'Not your turn to choose card' } };
    }
    if (action.type !== 'choose_loss') {
      return { state: prevState, events: [], error: { ar: 'اختر البطاقة التي ستُكشف', en: 'Select a card to reveal' } };
    }
    const victim = getPlayer(state, loss.playerId)!;
    const card = victim.cards[action.cardIndex];
    if (!card || card.revealed) {
      return { state: prevState, events: [], error: { ar: 'بطاقة غير صالحة', en: 'Invalid card' } };
    }
    const killerId = loss.chooserId !== loss.playerId ? loss.chooserId : state.pendingAction?.actorId;
    revealCardAt(state, victim, action.cardIndex, killerId, events);
    if (checkWinner(state, events)) return { state, events };
    continueAfterLoss(state, loss.nextStep, events);
    return { state, events };
  }

  // 6. AMBASSADOR / INQUISITOR EXCHANGE
  if (
    (state.phase === 'ambassador_exchange' || state.phase === 'inquisitor_exchange') &&
    state.pendingAction &&
    state.exchangePool
  ) {
    if (actor.id !== state.pendingAction.actorId) {
      return { state: prevState, events: [], error: { ar: 'ليس دورك للتبديل', en: 'Not your turn to exchange' } };
    }
    if (action.type !== 'confirm_exchange') {
      return { state: prevState, events: [], error: { ar: 'اختر البطاقات التي ستحتفظ بها', en: 'Select cards to keep' } };
    }
    const uniqueIds = Array.from(new Set(action.keepCardIds));
    if (uniqueIds.length !== state.exchangeKeepCount) {
      return {
        state: prevState,
        events: [],
        error: {
          ar: `يجب اختيار ${state.exchangeKeepCount} بطاقة بالضبط`,
          en: `Must select exactly ${state.exchangeKeepCount} card(s)`,
        },
      };
    }

    const kept: CoupCard[] = [];
    const returned: CoupRole[] = [];
    for (const c of state.exchangePool) {
      if (uniqueIds.includes(c.id)) {
        kept.push({ ...c, revealed: false });
      } else {
        returned.push(c.role);
      }
    }
    if (kept.length !== state.exchangeKeepCount) {
      return { state: prevState, events: [], error: { ar: 'بطاقات غير صالحة', en: 'Invalid card selection' } };
    }

    const revealedCards = actor.cards.filter((c) => c.revealed);
    actor.cards = [...revealedCards, ...kept];
    for (const r of returned) {
      returnToDeckAndShuffle(state, r);
    }

    const msg: LocalizedText = {
      ar: `🔄 أكمل ${actor.name} تبديل بطاقاته مع الرزمة`,
      en: `🔄 ${actor.name} completed exchanging cards with the Court Deck`,
    };
    addLog(state, 'action', msg);
    events.push({ type: 'exchange', actorId: actor.id, message: msg });
    advanceTurn(state, events);
    return { state, events };
  }

  // 7. INQUISITOR EXAMINE — TARGET CHOOSES CARD TO SHOW
  if (state.phase === 'inquisitor_examine_choose' && state.pendingAction) {
    if (actor.id !== state.pendingAction.targetId) {
      return { state: prevState, events: [], error: { ar: 'ينتظر اختيار الخصم لبطاقة', en: 'Waiting for target to pick a card' } };
    }
    if (action.type !== 'examine_choose_card') {
      return { state: prevState, events: [], error: { ar: 'اختر بطاقة لعرضها للمحقق', en: 'Select a card to show the Inquisitor' } };
    }
    const card = actor.cards[action.cardIndex];
    if (!card || card.revealed) {
      return { state: prevState, events: [], error: { ar: 'بطاقة غير صالحة', en: 'Invalid card' } };
    }
    state.examinedCard = {
      targetId: actor.id,
      cardIndex: action.cardIndex,
      role: card.role,
    };
    state.phase = 'inquisitor_examine_decide';
    return { state, events };
  }

  // 8. INQUISITOR EXAMINE — INQUISITOR DECIDES KEEP OR FORCE SWAP
  if (state.phase === 'inquisitor_examine_decide' && state.pendingAction && state.examinedCard) {
    if (actor.id !== state.pendingAction.actorId) {
      return { state: prevState, events: [], error: { ar: 'ينتظر قرار المحقق', en: 'Waiting for Inquisitor decision' } };
    }
    if (action.type !== 'examine_decide') {
      return { state: prevState, events: [], error: { ar: 'قرر إبقاء البطاقة أو إجبار التبديل', en: 'Decide to keep or force swap' } };
    }
    const target = getPlayer(state, state.examinedCard.targetId)!;
    if (action.forceSwap) {
      const oldRole = target.cards[state.examinedCard.cardIndex].role;
      returnToDeckAndShuffle(state, oldRole);
      target.cards[state.examinedCard.cardIndex] = {
        id: `${target.id}_fswap_${state.turnNumber}_${state.rngSeed}`,
        role: drawFromDeck(state),
        revealed: false,
      };
      const msg: LocalizedText = {
        ar: `🔍 أجبر ${actor.name} اللاعب ${target.name} على تبديل بطاقته!`,
        en: `🔍 ${actor.name} forced ${target.name} to swap their examined card!`,
      };
      addLog(state, 'action', msg);
    } else {
      const msg: LocalizedText = {
        ar: `🔍 فحص ${actor.name} بطاقة ${target.name} وسمح له بإبقائها`,
        en: `🔍 ${actor.name} examined ${target.name}'s card and let them keep it`,
      };
      addLog(state, 'action', msg);
    }
    advanceTurn(state, events);
    return { state, events };
  }

  return { state: prevState, events: [], error: { ar: 'إجراء غير متاح حالياً', en: 'Action not available right now' } };
}

export function resolveCoupTimeout(prevState: CoupState): { state: CoupState; events: GameEngineEvent[] } {
  if (prevState.phase === 'finished') {
    return { state: prevState, events: [] };
  }

  const state = cloneState(prevState);
  const events: GameEngineEvent[] = [];

  if (state.phase === 'awaiting_challenge' && state.pendingAction) {
    proceedAfterChallengePassed(state, state.pendingAction, events);
    return { state, events };
  }

  if (state.phase === 'awaiting_block' && state.pendingAction) {
    resolveAction(state, state.pendingAction, events);
    return { state, events };
  }

  if (state.phase === 'awaiting_block_challenge' && state.pendingAction) {
    const msg: LocalizedText = {
      ar: `⏱️ انتهى الوقت — تم قبول المنع`,
      en: `⏱️ Time expired — block accepted`,
    };
    addLog(state, 'block', msg);
    advanceTurn(state, events);
    return { state, events };
  }

  if (state.phase === 'choose_action') {
    const activeId = state.turnOrder[state.currentTurnIndex];
    const active = getPlayer(state, activeId);
    if (active && active.coins >= 10) {
      const opp = getAlivePlayers(state).find((p) => p.id !== active.id);
      if (opp) {
        return applyCoupAction(state, active.id, { type: 'declare_action', kind: 'coup', targetId: opp.id });
      }
    }
    return applyCoupAction(state, activeId, { type: 'declare_action', kind: 'income_1' });
  }

  if (state.phase === 'choose_loss' && state.pendingLoss) {
    const victim = getPlayer(state, state.pendingLoss.playerId);
    const idx = victim?.cards.findIndex((c) => !c.revealed) ?? 0;
    return applyCoupAction(state, state.pendingLoss.chooserId, {
      type: 'choose_loss',
      cardIndex: Math.max(0, idx),
    });
  }

  if (
    (state.phase === 'ambassador_exchange' || state.phase === 'inquisitor_exchange') &&
    state.pendingAction &&
    state.exchangePool
  ) {
    const keepIds = state.exchangePool.slice(0, state.exchangeKeepCount).map((c) => c.id);
    return applyCoupAction(state, state.pendingAction.actorId, {
      type: 'confirm_exchange',
      keepCardIds: keepIds,
    });
  }

  if (state.phase === 'inquisitor_examine_choose' && state.pendingAction) {
    const target = getPlayer(state, state.pendingAction.targetId!);
    const idx = target?.cards.findIndex((c) => !c.revealed) ?? 0;
    return applyCoupAction(state, state.pendingAction.targetId!, {
      type: 'examine_choose_card',
      cardIndex: Math.max(0, idx),
    });
  }

  if (state.phase === 'inquisitor_examine_decide' && state.pendingAction) {
    return applyCoupAction(state, state.pendingAction.actorId, {
      type: 'examine_decide',
      forceSwap: false,
    });
  }

  return { state: prevState, events: [] };
}

export function sanitizeCoupState(state: CoupState, viewerPlayerId: string | null): unknown {
  const isFinished = state.phase === 'finished';
  return {
    ...state,
    deck: [], // never leak deck order
    deckCount: state.deck.length,
    players: state.players.map((p) => ({
      ...p,
      cards: p.cards.map((c) => {
        const canSee = isFinished || c.revealed || p.id === viewerPlayerId;
        return canSee
          ? c
          : { id: c.id, role: 'hidden' as unknown as CoupRole, revealed: false };
      }),
    })),
    exchangePool:
      state.pendingAction?.actorId === viewerPlayerId ? state.exchangePool : null,
    examinedCard:
      state.pendingAction?.actorId === viewerPlayerId ? state.examinedCard : null,
  };
}

export function getCoupMatchSummary(state: CoupState): GameMatchSummary | null {
  if (state.phase !== 'finished' || !state.winnerPlayerId) return null;
  return {
    winnerPlayerIds: [state.winnerPlayerId],
    winnerTeamIndex: null,
    playerKills: state.kills,
    playerBurns: state.burns,
  };
}
