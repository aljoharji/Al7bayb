import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import type { LocalizedText } from '../../types/platform.js';
import type {
  SanitizedUnoState,
  UnoAction,
  UnoCard,
  UnoCardColor,
  UnoColor,
  UnoDrawModeRule,
  UnoModeId,
  UnoPlayerState,
  UnoRules,
  UnoStackingRule,
  UnoState,
  UnoTeamWinCondition,
  UnoWinModeRule,
} from './types.js';

export const DEFAULT_UNO_RULES: UnoRules = {
  stacking: 'matching',
  drawMode: 'single',
  sevenZero: false,
  jumpIn: false,
  unoCallPenalty: true,
  wildFourChallenge: false,
  winMode: 'single_round',
  teamWinCondition: 'first_member',
  turnTimerSeconds: 30,
};

const COLORS: UnoColor[] = ['red', 'yellow', 'green', 'blue'];

const COLOR_LABELS: Record<UnoColor, LocalizedText> = {
  red: { ar: 'الأحمر', en: 'Red' },
  yellow: { ar: 'الأصفر', en: 'Yellow' },
  green: { ar: 'الأخضر', en: 'Green' },
  blue: { ar: 'الأزرق', en: 'Blue' },
};

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithSeed<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  const rng = createSeededRng(seed);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createUnoDeck(deckCount: number, seed: number): UnoCard[] {
  const cards: UnoCard[] = [];
  let seq = 0;

  for (let d = 0; d < deckCount; d++) {
    for (const color of COLORS) {
      cards.push({ id: `u_${d}_${seq++}`, color, kind: 'number', value: 0 });
      for (let num = 1; num <= 9; num++) {
        cards.push({ id: `u_${d}_${seq++}`, color, kind: 'number', value: num });
        cards.push({ id: `u_${d}_${seq++}`, color, kind: 'number', value: num });
      }
      for (let copy = 0; copy < 2; copy++) {
        cards.push({ id: `u_${d}_${seq++}`, color, kind: 'skip', value: null });
        cards.push({ id: `u_${d}_${seq++}`, color, kind: 'reverse', value: null });
        cards.push({ id: `u_${d}_${seq++}`, color, kind: 'draw2', value: null });
      }
    }
    for (let copy = 0; copy < 4; copy++) {
      cards.push({ id: `u_${d}_${seq++}`, color: 'wild', kind: 'wild', value: null });
      cards.push({ id: `u_${d}_${seq++}`, color: 'wild', kind: 'wild4', value: null });
    }
  }

  return shuffleWithSeed(cards, seed);
}

export function normalizeUnoRules(raw: Record<string, unknown>): UnoRules {
  const stacking: UnoStackingRule =
    raw.stacking === 'none' || raw.stacking === 'matching' || raw.stacking === 'full'
      ? raw.stacking
      : DEFAULT_UNO_RULES.stacking;

  const drawMode: UnoDrawModeRule =
    raw.drawMode === 'single' || raw.drawMode === 'until_playable'
      ? raw.drawMode
      : DEFAULT_UNO_RULES.drawMode;

  const winMode: UnoWinModeRule =
    raw.winMode === 'single_round' || raw.winMode === 'points_200' || raw.winMode === 'points_500'
      ? raw.winMode
      : DEFAULT_UNO_RULES.winMode;

  const teamWinCondition: UnoTeamWinCondition =
    raw.teamWinCondition === 'first_member' || raw.teamWinCondition === 'both_members'
      ? raw.teamWinCondition
      : DEFAULT_UNO_RULES.teamWinCondition;

  const rawTimer = Number(raw.turnTimerSeconds);
  const turnTimerSeconds = [0, 15, 30, 45, 60].includes(rawTimer)
    ? rawTimer
    : DEFAULT_UNO_RULES.turnTimerSeconds;

  return {
    stacking,
    drawMode,
    sevenZero: typeof raw.sevenZero === 'boolean' ? raw.sevenZero : DEFAULT_UNO_RULES.sevenZero,
    jumpIn: typeof raw.jumpIn === 'boolean' ? raw.jumpIn : DEFAULT_UNO_RULES.jumpIn,
    unoCallPenalty:
      typeof raw.unoCallPenalty === 'boolean' ? raw.unoCallPenalty : DEFAULT_UNO_RULES.unoCallPenalty,
    wildFourChallenge:
      typeof raw.wildFourChallenge === 'boolean'
        ? raw.wildFourChallenge
        : DEFAULT_UNO_RULES.wildFourChallenge,
    winMode,
    teamWinCondition,
    turnTimerSeconds,
  };
}

export function getCardPoints(card: UnoCard): number {
  if (card.kind === 'number') return card.value ?? 0;
  if (card.kind === 'wild' || card.kind === 'wild4') return 50;
  return 20;
}

export function getCardLabel(card: UnoCard): LocalizedText {
  if (card.kind === 'wild') return { ar: 'تغيير اللون', en: 'Wild' };
  if (card.kind === 'wild4') return { ar: 'سحب +4 وتغيير اللون', en: 'Wild +4' };
  const colorName = COLOR_LABELS[card.color as UnoColor];
  switch (card.kind) {
    case 'number':
      return { ar: `${card.value} ${colorName.ar}`, en: `${colorName.en} ${card.value}` };
    case 'skip':
      return { ar: `منع ${colorName.ar}`, en: `${colorName.en} Skip` };
    case 'reverse':
      return { ar: `عكس ${colorName.ar}`, en: `${colorName.en} Reverse` };
    case 'draw2':
      return { ar: `+2 ${colorName.ar}`, en: `${colorName.en} +2` };
  }
}

function appendLog(state: UnoState, text: LocalizedText): void {
  state.lastActionNote = text;
  state.actionLog = [
    ...state.actionLog.slice(-24),
    {
      id: `ulog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      text,
      timestamp: Date.now(),
    },
  ];
}

function activeSeats(state: UnoState): UnoPlayerState[] {
  return state.players.filter((p) => !p.finishedRound);
}

function getNextActiveSeat(state: UnoState, fromSeat: number, steps = 1): number {
  const n = state.players.length;
  let seat = fromSeat;
  let remaining = steps;
  let guard = 0;

  while (remaining > 0 && guard < n * 4) {
    seat = (seat + state.direction + n) % n;
    if (!state.players[seat].finishedRound) {
      remaining--;
    }
    guard++;
  }
  return seat;
}

function drawCardsFromPile(state: UnoState, count: number): UnoCard[] {
  const drawn: UnoCard[] = [];
  for (let i = 0; i < count; i++) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length <= 1) break;
      const top = state.discardPile[state.discardPile.length - 1];
      const recycled = state.discardPile.slice(0, -1);
      state.discardPile = [top];
      state.seed = (state.seed + 7919) >>> 0;
      state.drawPile = shuffleWithSeed(recycled, state.seed);
    }
    const card = state.drawPile.pop();
    if (card) drawn.push(card);
  }
  return drawn;
}

function clearUnoVulnerabilityExcept(state: UnoState, exceptSeat: number | null): void {
  for (const p of state.players) {
    if (p.seatIndex !== exceptSeat) {
      p.unoVulnerable = false;
    }
  }
}

function syncPlayerUnoFlagsAfterDraw(player: UnoPlayerState): void {
  if (player.hand.length !== 1) {
    player.calledUno = false;
    player.unoVulnerable = false;
  }
}

export function canPlayUnoCard(state: UnoState, card: UnoCard, ignoreDrawnRestriction = false): boolean {
  if (state.phase !== 'playing') return false;
  if (!ignoreDrawnRestriction && state.drawnCardIdThisTurn && card.id !== state.drawnCardIdThisTurn) {
    return false;
  }

  if (state.pendingDrawCount > 0) {
    if (state.rules.stacking === 'none') return false;
    if (state.pendingDrawMinType === 'draw2') {
      if (card.kind === 'draw2') return true;
      if (state.rules.stacking === 'full' && card.kind === 'wild4') return true;
      return false;
    }
    if (state.pendingDrawMinType === 'wild4') {
      return card.kind === 'wild4';
    }
    return false;
  }

  if (card.kind === 'wild' || card.kind === 'wild4') return true;
  if (card.color === state.activeColor) return true;

  const top = state.discardPile[state.discardPile.length - 1];
  if (!top) return true;
  if (card.kind === 'number' && top.kind === 'number' && card.value === top.value) return true;
  if (card.kind !== 'number' && card.kind === top.kind) return true;

  return false;
}

export function canJumpInCard(state: UnoState, card: UnoCard): boolean {
  if (!state.rules.jumpIn || state.phase !== 'playing') return false;
  if (state.pendingDrawCount > 0 || state.drawnCardIdThisTurn !== null) return false;
  const top = state.discardPile[state.discardPile.length - 1];
  if (!top) return false;
  if (card.color !== top.color || card.kind !== top.kind) return false;
  if (card.kind === 'number') return card.value === top.value;
  return true;
}

function dealRoundState(
  players: UnoPlayerState[],
  modeId: UnoModeId,
  rules: UnoRules,
  teamCount: number,
  roundNumber: number,
  seed: number
): UnoState {
  const deckCount = players.length >= 6 ? 2 : 1;
  const deck = createUnoDeck(deckCount, seed);

  const dealtPlayers: UnoPlayerState[] = players.map((p) => ({
    ...p,
    hand: deck.splice(0, 7),
    calledUno: false,
    unoVulnerable: false,
    finishedRound: false,
  }));

  // Pick a clean colored number card as starting discard so turn 0 is fair & clear
  let firstIdx = deck.findIndex((c) => c.kind === 'number' && c.color !== 'wild');
  if (firstIdx < 0) firstIdx = 0;
  const [firstCard] = deck.splice(firstIdx, 1);
  const activeColor: UnoColor =
    firstCard.color === 'wild' ? 'red' : (firstCard.color as UnoColor);

  const state: UnoState = {
    gameId: 'uno',
    modeId,
    rules,
    phase: 'playing',
    players: dealtPlayers,
    teamCount,
    currentTurnSeat: (roundNumber - 1) % dealtPlayers.length,
    direction: 1,
    drawPile: deck,
    discardPile: [firstCard],
    activeColor,
    pendingDrawCount: 0,
    pendingDrawMinType: null,
    drawnCardIdThisTurn: null,
    swapActorSeat: null,
    wild4Challenge: null,
    roundNumber,
    lastRoundSummary: null,
    winnerPlayerIds: [],
    winnerTeamIndex: null,
    lastActionNote: null,
    actionLog: [],
    seed,
  };

  appendLog(state, {
    ar: `بدأت الجولة ${roundNumber} — الورقة الأولى: ${getCardLabel(firstCard).ar}`,
    en: `Round ${roundNumber} started — First card: ${getCardLabel(firstCard).en}`,
  });

  return state;
}

export function createInitialUnoState(params: {
  modeId: string;
  rules: UnoRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number }>;
  seed?: number;
}): UnoState {
  const modeId = params.modeId as UnoModeId;
  const teamCount = modeId === '4p_2v2' ? 2 : 0;
  const seed = params.seed ?? Date.now();
  const sortedPlayers = [...params.players]
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map<UnoPlayerState>((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      hand: [],
      score: 0,
      calledUno: false,
      unoVulnerable: false,
      finishedRound: false,
    }));

  return dealRoundState(sortedPlayers, modeId, params.rules, teamCount, 1, seed);
}

function resolveRoundWin(
  state: UnoState,
  winner: UnoPlayerState,
  events: GameEngineEvent[]
): { state: UnoState; events: GameEngineEvent[] } {
  const isTeamMode = state.teamCount > 0;
  let roundWinners: UnoPlayerState[] = [winner];
  let winnerTeamIndex: number | null = null;

  if (isTeamMode) {
    winnerTeamIndex = winner.teamIndex;
    roundWinners = state.players.filter((p) => p.teamIndex === winnerTeamIndex);
  }

  // Calculate points from opponents' remaining hands
  const pointsAwarded = state.players
    .filter((p) => (isTeamMode ? p.teamIndex !== winnerTeamIndex : p.id !== winner.id))
    .reduce((sum, p) => sum + p.hand.reduce((s, c) => s + getCardPoints(c), 0), 0);

  for (const w of roundWinners) {
    w.score += pointsAwarded;
  }

  const targetScore =
    state.rules.winMode === 'points_200' ? 200 : state.rules.winMode === 'points_500' ? 500 : 0;

  const reachedMatchTarget =
    state.rules.winMode === 'single_round' ||
    roundWinners.some((w) => w.score >= targetScore);

  state.lastRoundSummary = {
    roundNumber: state.roundNumber,
    winnerPlayerIds: roundWinners.map((w) => w.id),
    winnerTeamIndex,
    pointsAwarded,
  };

  if (reachedMatchTarget) {
    state.phase = 'finished';
    state.winnerPlayerIds = roundWinners.map((w) => w.id);
    state.winnerTeamIndex = winnerTeamIndex;
    const msg: LocalizedText = isTeamMode
      ? {
          ar: `فاز الفريق ${(winnerTeamIndex ?? 0) + 1} بالمباراة!`,
          en: `Team ${(winnerTeamIndex ?? 0) + 1} wins the match!`,
        }
      : {
          ar: `فاز ${winner.name} بالمباراة!`,
          en: `${winner.name} wins the match!`,
        };
    appendLog(state, msg);
    events.push({ type: 'win', actorId: winner.id, message: msg });
  } else {
    state.phase = 'round_over';
    const msg: LocalizedText = isTeamMode
      ? {
          ar: `فاز الفريق ${(winnerTeamIndex ?? 0) + 1} بالجولة (+${pointsAwarded} نقطة)!`,
          en: `Team ${(winnerTeamIndex ?? 0) + 1} wins the round (+${pointsAwarded} pts)!`,
        }
      : {
          ar: `فاز ${winner.name} بالجولة (+${pointsAwarded} نقطة)!`,
          en: `${winner.name} wins the round (+${pointsAwarded} pts)!`,
        };
    appendLog(state, msg);
    events.push({ type: 'safe', actorId: winner.id, message: msg });
  }

  return { state, events };
}

function afterCardPlayedResolution(
  state: UnoState,
  actor: UnoPlayerState,
  card: UnoCard,
  previousActiveColor: UnoColor,
  sourceHadMatchingColor: boolean,
  chosenColor: UnoColor | undefined,
  events: GameEngineEvent[]
): { state: UnoState; events: GameEngineEvent[] } {
  // Check UNO status if player is down to 1 card
  if (actor.hand.length === 1) {
    if (state.rules.unoCallPenalty && !actor.calledUno) {
      actor.unoVulnerable = true;
    }
  } else {
    actor.calledUno = false;
    actor.unoVulnerable = false;
  }

  // Check if player emptied their hand
  if (actor.hand.length === 0) {
    if (state.teamCount > 0 && state.rules.teamWinCondition === 'both_members') {
      actor.finishedRound = true;
      const teamDone = state.players
        .filter((p) => p.teamIndex === actor.teamIndex)
        .every((p) => p.finishedRound);
      if (teamDone) {
        return resolveRoundWin(state, actor, events);
      }
      const note: LocalizedText = {
        ar: `${actor.name} أنهى أوراقه! بانتظار زميله في الفريق`,
        en: `${actor.name} emptied their hand! Waiting for teammate`,
      };
      appendLog(state, note);
      events.push({ type: 'safe', actorId: actor.id, message: note });
    } else {
      return resolveRoundWin(state, actor, events);
    }
  }

  // Apply active color
  if (card.color === 'wild') {
    state.activeColor = chosenColor ?? state.activeColor;
  } else {
    state.activeColor = card.color as UnoColor;
  }

  const remainingActive = activeSeats(state).length;

  // Apply card special effects
  if (card.kind === 'reverse') {
    if (remainingActive === 2) {
      // Classic 2-player rule: Reverse acts as Skip
      state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 2);
    } else {
      state.direction = state.direction === 1 ? -1 : 1;
      state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
    }
    return { state, events };
  }

  if (card.kind === 'skip') {
    state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 2);
    return { state, events };
  }

  if (card.kind === 'draw2') {
    state.pendingDrawCount += 2;
    state.pendingDrawMinType = state.pendingDrawMinType === 'wild4' ? 'wild4' : 'draw2';
    state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
    return { state, events };
  }

  if (card.kind === 'wild4') {
    if (
      state.rules.wildFourChallenge &&
      state.pendingDrawCount === 0 &&
      actor.hand.length > 0
    ) {
      const nextSeat = getNextActiveSeat(state, actor.seatIndex, 1);
      state.phase = 'awaiting_wild4_challenge';
      state.wild4Challenge = {
        sourceSeat: actor.seatIndex,
        challengerSeat: nextSeat,
        previousActiveColor,
        sourceHadMatchingColor,
      };
      state.currentTurnSeat = nextSeat;
      return { state, events };
    }
    state.pendingDrawCount += 4;
    state.pendingDrawMinType = 'wild4';
    state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
    return { state, events };
  }

  // 7-0 Rule
  if (state.rules.sevenZero && card.kind === 'number' && card.value === 7 && actor.hand.length > 0) {
    const others = state.players.filter((p) => !p.finishedRound && p.seatIndex !== actor.seatIndex);
    if (others.length === 1) {
      const target = others[0];
      const temp = actor.hand;
      actor.hand = target.hand;
      target.hand = temp;
      actor.calledUno = false;
      actor.unoVulnerable = false;
      target.calledUno = false;
      target.unoVulnerable = false;
      appendLog(state, {
        ar: `${actor.name} بدّل أوراقه مع ${target.name} ببطاقة 7`,
        en: `${actor.name} swapped hands with ${target.name} using 7`,
      });
      events.push({ type: 'swap', actorId: actor.id, targetId: target.id, message: state.lastActionNote! });
      state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
      return { state, events };
    }
    if (others.length > 1) {
      state.phase = 'awaiting_swap_target';
      state.swapActorSeat = actor.seatIndex;
      state.currentTurnSeat = actor.seatIndex;
      return { state, events };
    }
  }

  if (state.rules.sevenZero && card.kind === 'number' && card.value === 0 && actor.hand.length > 0) {
    const active = activeSeats(state);
    if (active.length > 1) {
      // Rotate hands in play direction
      const ordered = [...active].sort((a, b) => a.seatIndex - b.seatIndex);
      const hands = ordered.map((p) => p.hand);
      for (let i = 0; i < ordered.length; i++) {
        const donorIdx =
          state.direction === 1
            ? (i - 1 + ordered.length) % ordered.length
            : (i + 1) % ordered.length;
        ordered[i].hand = hands[donorIdx];
        ordered[i].calledUno = false;
        ordered[i].unoVulnerable = false;
      }
      const msg: LocalizedText = {
        ar: `${actor.name} لعب 0 — دارت الأوراق على الجميع!`,
        en: `${actor.name} played 0 — all hands rotated!`,
      };
      appendLog(state, msg);
      events.push({ type: 'swap', actorId: actor.id, message: msg });
    }
  }

  state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
  return { state, events };
}

export function applyUnoAction(
  prevState: UnoState,
  playerId: string,
  action: UnoAction
): { state: UnoState; events: GameEngineEvent[]; error?: LocalizedText } {
  const state: UnoState = structuredClone(prevState);
  const actor = state.players.find((p) => p.id === playerId);
  if (!actor) {
    return { state: prevState, events: [], error: { ar: 'اللاعب غير موجود', en: 'Player not found' } };
  }

  const events: GameEngineEvent[] = [];

  if (action.type === 'next_round') {
    if (state.phase !== 'round_over') {
      return { state: prevState, events: [], error: { ar: 'الجولة لم تنتهِ بعد', en: 'Round is not over' } };
    }
    const nextState = dealRoundState(
      state.players,
      state.modeId,
      state.rules,
      state.teamCount,
      state.roundNumber + 1,
      (state.seed + 1337) >>> 0
    );
    return {
      state: nextState,
      events: [{ type: 'deal', message: { ar: `بدأت الجولة ${nextState.roundNumber}`, en: `Round ${nextState.roundNumber} started` } }],
    };
  }

  if (action.type === 'call_uno') {
    if (!state.rules.unoCallPenalty) {
      return { state: prevState, events: [], error: { ar: 'قانون أونو غير مفعّل', en: 'UNO call rule is disabled' } };
    }
    if (actor.hand.length === 2 || (actor.hand.length === 1 && actor.unoVulnerable)) {
      actor.calledUno = true;
      actor.unoVulnerable = false;
      const msg: LocalizedText = { ar: `${actor.name} صاح: أونو!`, en: `${actor.name} shouted UNO!` };
      appendLog(state, msg);
      events.push({ type: 'safe', actorId: actor.id, message: msg });
      return { state, events };
    }
    return {
      state: prevState,
      events: [],
      error: { ar: 'تقدر تضغط أونو فقط لما يكون معك ورقتين أو ورقة واحدة', en: 'You can only call UNO with 2 or 1 cards' },
    };
  }

  if (action.type === 'catch_uno') {
    if (!state.rules.unoCallPenalty) {
      return { state: prevState, events: [], error: { ar: 'قانون التبليغ غير مفعّل', en: 'UNO catch rule is disabled' } };
    }
    const target = state.players[action.targetSeat];
    if (!target || !target.unoVulnerable || target.hand.length !== 1) {
      return { state: prevState, events: [], error: { ar: 'لا يمكن التبليغ على هذا اللاعب حالياً', en: 'Player cannot be caught right now' } };
    }
    const drawn = drawCardsFromPile(state, 2);
    target.hand.push(...drawn);
    target.unoVulnerable = false;
    target.calledUno = false;
    const msg: LocalizedText = {
      ar: `${actor.name} صاد ${target.name} ناسي أونو! (+2 أوراق)`,
      en: `${actor.name} caught ${target.name} without UNO! (+2 cards)`,
    };
    appendLog(state, msg);
    events.push({ type: 'force_burn', actorId: actor.id, targetId: target.id, message: msg });
    return { state, events };
  }

  if (action.type === 'choose_swap_target') {
    if (state.phase !== 'awaiting_swap_target' || state.swapActorSeat !== actor.seatIndex) {
      return { state: prevState, events: [], error: { ar: 'ليس وقت اختيار التبديل', en: 'Not awaiting swap target' } };
    }
    const target = state.players[action.targetSeat];
    if (!target || target.seatIndex === actor.seatIndex || target.finishedRound) {
      return { state: prevState, events: [], error: { ar: 'هدف غير صالح للتبديل', en: 'Invalid swap target' } };
    }
    const temp = actor.hand;
    actor.hand = target.hand;
    target.hand = temp;
    actor.calledUno = false;
    actor.unoVulnerable = false;
    target.calledUno = false;
    target.unoVulnerable = false;
    state.phase = 'playing';
    state.swapActorSeat = null;
    state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
    const msg: LocalizedText = {
      ar: `${actor.name} بدّل أوراقه مع ${target.name} ببطاقة 7`,
      en: `${actor.name} swapped hands with ${target.name} using 7`,
    };
    appendLog(state, msg);
    events.push({ type: 'swap', actorId: actor.id, targetId: target.id, message: msg });
    return { state, events };
  }

  if (action.type === 'respond_wild4_challenge') {
    if (state.phase !== 'awaiting_wild4_challenge' || !state.wild4Challenge) {
      return { state: prevState, events: [], error: { ar: 'لا يوجد تحدي +4 حالياً', en: 'No active Wild +4 challenge' } };
    }
    if (actor.seatIndex !== state.wild4Challenge.challengerSeat) {
      return { state: prevState, events: [], error: { ar: 'ليس دورك للرد على التحدي', en: 'Not your turn to respond' } };
    }

    const ctx = state.wild4Challenge;
    const source = state.players[ctx.sourceSeat];
    state.wild4Challenge = null;
    state.phase = 'playing';

    if (!action.challenge) {
      const drawn = drawCardsFromPile(state, 4);
      actor.hand.push(...drawn);
      syncPlayerUnoFlagsAfterDraw(actor);
      state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
      const msg: LocalizedText = {
        ar: `${actor.name} قبل الـ +4 وسحب 4 أوراق`,
        en: `${actor.name} accepted Wild +4 and drew 4 cards`,
      };
      appendLog(state, msg);
      events.push({ type: 'eat', actorId: actor.id, message: msg });
      return { state, events };
    }

    if (ctx.sourceHadMatchingColor) {
      const drawn = drawCardsFromPile(state, 4);
      source.hand.push(...drawn);
      syncPlayerUnoFlagsAfterDraw(source);
      state.currentTurnSeat = actor.seatIndex;
      const msg: LocalizedText = {
        ar: `${actor.name} كشف خدعة ${source.name}! ${source.name} سحب 4 أوراق`,
        en: `${actor.name} won the challenge! ${source.name} drew 4 cards`,
      };
      appendLog(state, msg);
      events.push({ type: 'burn', actorId: actor.id, targetId: source.id, message: msg });
      return { state, events };
    } else {
      const drawn = drawCardsFromPile(state, 6);
      actor.hand.push(...drawn);
      syncPlayerUnoFlagsAfterDraw(actor);
      state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
      const msg: LocalizedText = {
        ar: `فشل تحدي ${actor.name}! سحب 6 أوراق وخسر دوره`,
        en: `${actor.name} lost the challenge! Drew 6 cards and lost turn`,
      };
      appendLog(state, msg);
      events.push({ type: 'force_burn', actorId: actor.id, targetId: source.id, message: msg });
      return { state, events };
    }
  }

  if (action.type === 'jump_in') {
    if (actor.finishedRound) {
      return { state: prevState, events: [], error: { ar: 'لقد أنهيت أوراقك بالفعل', en: 'You already finished' } };
    }
    const cardIdx = actor.hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx < 0) {
      return { state: prevState, events: [], error: { ar: 'الورقة غير موجودة في يدك', en: 'Card not in hand' } };
    }
    const card = actor.hand[cardIdx];
    if (!canJumpInCard(state, card)) {
      return { state: prevState, events: [], error: { ar: 'لا يمكنك قطع الدور بهذه الورقة', en: 'Cannot jump in with this card' } };
    }
    if ((card.kind === 'wild' || card.kind === 'wild4') && !action.chosenColor) {
      return { state: prevState, events: [], error: { ar: 'اختر اللون الجديد', en: 'Choose a wild color' } };
    }

    clearUnoVulnerabilityExcept(state, actor.seatIndex);
    const previousActiveColor = state.activeColor;
    const sourceHadMatchingColor = actor.hand.some((c) => c.id !== card.id && c.color === previousActiveColor);
    actor.hand.splice(cardIdx, 1);
    state.discardPile.push(card);

    const msg: LocalizedText = {
      ar: `${actor.name} قطع الدور بـ ${getCardLabel(card).ar}!`,
      en: `${actor.name} jumped in with ${getCardLabel(card).en}!`,
    };
    appendLog(state, msg);
    events.push({ type: 'move', actorId: actor.id, message: msg });

    return afterCardPlayedResolution(
      state,
      actor,
      card,
      previousActiveColor,
      sourceHadMatchingColor,
      action.chosenColor,
      events
    );
  }

  // Remaining actions require it to be actor's turn in 'playing' phase
  if (state.phase !== 'playing') {
    return { state: prevState, events: [], error: { ar: 'لا يمكن تنفيذ هذا الإجراء الآن', en: 'Action not allowed in current phase' } };
  }
  if (state.currentTurnSeat !== actor.seatIndex) {
    return { state: prevState, events: [], error: { ar: 'ليس دورك الآن', en: 'Not your turn' } };
  }

  if (action.type === 'pass_turn') {
    if (!state.drawnCardIdThisTurn) {
      return { state: prevState, events: [], error: { ar: 'اسحب ورقة أولاً قبل تمرير الدور', en: 'Draw a card first before passing' } };
    }
    state.drawnCardIdThisTurn = null;
    state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
    const msg: LocalizedText = { ar: `${actor.name} مرّر الدور`, en: `${actor.name} passed turn` };
    appendLog(state, msg);
    events.push({ type: 'move', actorId: actor.id, message: msg });
    return { state, events };
  }

  if (action.type === 'draw_card') {
    clearUnoVulnerabilityExcept(state, null);

    if (state.pendingDrawCount > 0) {
      const count = state.pendingDrawCount;
      const drawn = drawCardsFromPile(state, count);
      actor.hand.push(...drawn);
      syncPlayerUnoFlagsAfterDraw(actor);
      state.pendingDrawCount = 0;
      state.pendingDrawMinType = null;
      state.drawnCardIdThisTurn = null;
      state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
      const msg: LocalizedText = {
        ar: `${actor.name} سحب ${drawn.length} أوراق`,
        en: `${actor.name} drew ${drawn.length} cards`,
      };
      appendLog(state, msg);
      events.push({ type: 'eat', actorId: actor.id, message: msg });
      return { state, events };
    }

    if (state.drawnCardIdThisTurn !== null) {
      return { state: prevState, events: [], error: { ar: 'لقد سحبت بالفعل في هذا الدور', en: 'Already drew this turn' } };
    }

    if (state.rules.drawMode === 'single') {
      const drawn = drawCardsFromPile(state, 1);
      if (drawn.length === 0) {
        state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
        const msg: LocalizedText = { ar: `نفد الكوم — مرّر ${actor.name} الدور`, en: `Deck empty — ${actor.name} passed` };
        appendLog(state, msg);
        return { state, events };
      }
      const card = drawn[0];
      actor.hand.push(card);
      syncPlayerUnoFlagsAfterDraw(actor);

      if (canPlayUnoCard(state, card, true)) {
        state.drawnCardIdThisTurn = card.id;
        const msg: LocalizedText = {
          ar: `${actor.name} سحب ورقة صالحة للعب`,
          en: `${actor.name} drew a playable card`,
        };
        appendLog(state, msg);
        events.push({ type: 'deal', actorId: actor.id, message: msg });
        return { state, events };
      } else {
        state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
        const msg: LocalizedText = {
          ar: `${actor.name} سحب ورقة ومرّر الدور`,
          en: `${actor.name} drew a card and passed`,
        };
        appendLog(state, msg);
        events.push({ type: 'deal', actorId: actor.id, message: msg });
        return { state, events };
      }
    } else {
      // drawMode === 'until_playable'
      let drawnCount = 0;
      let playableCard: UnoCard | null = null;
      while (drawnCount < 25) {
        const drawn = drawCardsFromPile(state, 1);
        if (drawn.length === 0) break;
        const card = drawn[0];
        actor.hand.push(card);
        drawnCount++;
        if (canPlayUnoCard(state, card, true)) {
          playableCard = card;
          break;
        }
      }
      syncPlayerUnoFlagsAfterDraw(actor);
      if (playableCard) {
        state.drawnCardIdThisTurn = playableCard.id;
        const msg: LocalizedText = {
          ar: `${actor.name} سحب ${drawnCount} أوراق ووجد ورقة صالحة`,
          en: `${actor.name} drew ${drawnCount} card(s) and found a playable card`,
        };
        appendLog(state, msg);
        events.push({ type: 'deal', actorId: actor.id, message: msg });
        return { state, events };
      } else {
        state.currentTurnSeat = getNextActiveSeat(state, actor.seatIndex, 1);
        const msg: LocalizedText = {
          ar: `${actor.name} سحب ${drawnCount} أوراق ولم يجد ورقة صالحة`,
          en: `${actor.name} drew ${drawnCount} card(s) with no playable match`,
        };
        appendLog(state, msg);
        events.push({ type: 'deal', actorId: actor.id, message: msg });
        return { state, events };
      }
    }
  }

  if (action.type === 'play_card') {
    const cardIdx = actor.hand.findIndex((c) => c.id === action.cardId);
    if (cardIdx < 0) {
      return { state: prevState, events: [], error: { ar: 'الورقة غير موجودة في يدك', en: 'Card not in hand' } };
    }
    const card = actor.hand[cardIdx];
    if (!canPlayUnoCard(state, card)) {
      return { state: prevState, events: [], error: { ar: 'هذه الورقة لا تطابق اللون أو الرقم الحالي', en: 'Card cannot be played right now' } };
    }
    if ((card.kind === 'wild' || card.kind === 'wild4') && !action.chosenColor) {
      return { state: prevState, events: [], error: { ar: 'اختر اللون الجديد', en: 'Choose a wild color' } };
    }

    clearUnoVulnerabilityExcept(state, actor.seatIndex);
    state.drawnCardIdThisTurn = null;
    const previousActiveColor = state.activeColor;
    const sourceHadMatchingColor = actor.hand.some((c) => c.id !== card.id && c.color === previousActiveColor);

    actor.hand.splice(cardIdx, 1);
    state.discardPile.push(card);

    const colorNote =
      card.color === 'wild' && action.chosenColor
        ? {
            ar: ` (${COLOR_LABELS[action.chosenColor].ar})`,
            en: ` (${COLOR_LABELS[action.chosenColor].en})`,
          }
        : { ar: '', en: '' };
    const msg: LocalizedText = {
      ar: `${actor.name} لعب ${getCardLabel(card).ar}${colorNote.ar}`,
      en: `${actor.name} played ${getCardLabel(card).en}${colorNote.en}`,
    };
    appendLog(state, msg);
    events.push({ type: 'move', actorId: actor.id, message: msg });

    return afterCardPlayedResolution(
      state,
      actor,
      card,
      previousActiveColor,
      sourceHadMatchingColor,
      action.chosenColor,
      events
    );
  }

  return { state: prevState, events: [], error: { ar: 'إجراء غير معروف', en: 'Unknown action' } };
}

export function resolveUnoTimeout(prevState: UnoState): { state: UnoState; events: GameEngineEvent[] } {
  if (prevState.phase === 'finished' || prevState.phase === 'round_over') {
    return { state: prevState, events: [] };
  }

  if (prevState.phase === 'awaiting_wild4_challenge' && prevState.wild4Challenge) {
    const challenger = prevState.players[prevState.wild4Challenge.challengerSeat];
    if (challenger) {
      return applyUnoAction(prevState, challenger.id, { type: 'respond_wild4_challenge', challenge: false });
    }
  }

  if (prevState.phase === 'awaiting_swap_target' && prevState.swapActorSeat !== null) {
    const actor = prevState.players[prevState.swapActorSeat];
    const target = prevState.players.find((p) => !p.finishedRound && p.seatIndex !== prevState.swapActorSeat);
    if (actor && target) {
      return applyUnoAction(prevState, actor.id, { type: 'choose_swap_target', targetSeat: target.seatIndex });
    }
  }

  const current = prevState.players[prevState.currentTurnSeat];
  if (!current) return { state: prevState, events: [] };

  if (prevState.drawnCardIdThisTurn) {
    return applyUnoAction(prevState, current.id, { type: 'pass_turn' });
  }

  const res = applyUnoAction(prevState, current.id, { type: 'draw_card' });
  if (res.state.drawnCardIdThisTurn) {
    return applyUnoAction(res.state, current.id, { type: 'pass_turn' });
  }
  return res;
}

export function sanitizeUnoState(state: UnoState, viewerPlayerId: string | null): SanitizedUnoState {
  const topCard = state.discardPile.length > 0 ? state.discardPile[state.discardPile.length - 1] : null;
  return {
    gameId: 'uno',
    modeId: state.modeId,
    rules: { ...state.rules },
    phase: state.phase,
    players: state.players.map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex: p.teamIndex,
      hand: p.id === viewerPlayerId ? [...p.hand] : [],
      handCount: p.hand.length,
      score: p.score,
      calledUno: p.calledUno,
      unoVulnerable: p.unoVulnerable,
      finishedRound: p.finishedRound,
    })),
    teamCount: state.teamCount,
    currentTurnSeat: state.currentTurnSeat,
    direction: state.direction,
    drawPileCount: state.drawPile.length,
    discardPile: state.discardPile.slice(-4),
    topCard,
    activeColor: state.activeColor,
    pendingDrawCount: state.pendingDrawCount,
    pendingDrawMinType: state.pendingDrawMinType,
    drawnCardIdThisTurn: state.drawnCardIdThisTurn,
    swapActorSeat: state.swapActorSeat,
    wild4Challenge: state.wild4Challenge
      ? {
          sourceSeat: state.wild4Challenge.sourceSeat,
          challengerSeat: state.wild4Challenge.challengerSeat,
          previousActiveColor: state.wild4Challenge.previousActiveColor,
        }
      : null,
    roundNumber: state.roundNumber,
    lastRoundSummary: state.lastRoundSummary ? { ...state.lastRoundSummary } : null,
    winnerPlayerIds: [...state.winnerPlayerIds],
    winnerTeamIndex: state.winnerTeamIndex,
    lastActionNote: state.lastActionNote,
    actionLog: [...state.actionLog],
  };
}

export function getUnoMatchSummary(state: UnoState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;
  return {
    winnerPlayerIds: [...state.winnerPlayerIds],
    winnerTeamIndex: state.winnerTeamIndex,
    playerKills: {},
    playerBurns: {},
  };
}
