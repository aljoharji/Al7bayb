import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import type { LocalizedText } from '../../types/platform.js';
import { getBoardGeometry } from './geometry.js';
import type {
  Card,
  JackarooAction,
  JackarooModeId,
  JackarooPlayerState,
  JackarooRules,
  JackarooState,
  Marble,
  Rank,
  SanitizedJackarooState,
  Suit,
} from './types.js';

const SUITS: Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
const RANKS: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const DEAL_CYCLE_SIZES = [4, 4, 5] as const;

export const DEFAULT_JACKAROO_RULES: JackarooRules = {
  burningKing: true,
  tenBurnsNext: true,
  fiveMovesAnyMarble: true,
  sevenEatsPath: false,
  allowFourShortcut: true,
  baseProtectionBlocks: true,
  partnerCardExchange: true,
  allowUndo: true,
  turnTimerSeconds: 0,
};

/** Deterministic Mulberry32 PRNG step */
function nextRng(seed: number): { value: number; nextSeed: number } {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextSeed: (seed + 1) | 0 };
}

function createDecks(deckCount: number): Card[] {
  const cards: Card[] = [];
  for (let d = 0; d < deckCount; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({
          id: `d${d}_${rank}_${suit}`,
          suit,
          rank,
        });
      }
    }
  }
  return cards;
}

function shuffleCards(cards: Card[], rngState: number): { cards: Card[]; rngState: number } {
  const arr = [...cards];
  let seed = rngState;
  for (let i = arr.length - 1; i > 0; i--) {
    const r = nextRng(seed);
    seed = r.nextSeed;
    const j = Math.floor(r.value * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return { cards: arr, rngState: seed };
}

export function isTeamMode(modeId: JackarooModeId): boolean {
  return modeId === '4p_2v2' || modeId === '6p_3v3' || modeId === '6p_2v2v2';
}

export function getBoardVariantForMode(modeId: JackarooModeId): 'tri3' | 'square4' | 'pent5' | 'hex6' {
  if (modeId === '3p_ffa') return 'tri3';
  if (modeId === '5p_ffa') return 'pent5';
  return modeId.startsWith('6p') ? 'hex6' : 'square4';
}

export function getDeckCountForMode(modeId: JackarooModeId): number {
  return modeId === '5p_ffa' || modeId.startsWith('6p') ? 2 : 1;
}

export function getBoardSlotForSeat(modeId: JackarooModeId, seatIndex: number): number {
  if (modeId === '2p_1v1') {
    return seatIndex === 0 ? 0 : 2; // opposite sides on square4 board
  }
  return seatIndex;
}

export function getBaseIndexForSeat(
  state: { boardVariant: 'tri3' | 'square4' | 'pent5' | 'hex6'; players: Array<{ boardSlot: number }> },
  seatIndex: number
): number {
  const geom = getBoardGeometry(state.boardVariant);
  const player = state.players[seatIndex];
  return geom.baseIndices[player.boardSlot];
}

export function getSafeEntranceForSeat(
  state: { boardVariant: 'tri3' | 'square4' | 'pent5' | 'hex6'; players: Array<{ boardSlot: number }> },
  seatIndex: number
): number {
  const geom = getBoardGeometry(state.boardVariant);
  const player = state.players[seatIndex];
  return geom.safeEntranceIndices[player.boardSlot];
}

export function isSeatFinished(marbles: Marble[], seatIndex: number): boolean {
  const owned = marbles.filter((m) => m.ownerSeat === seatIndex);
  return owned.length === 4 && owned.every((m) => m.zone === 'safe');
}

/**
 * Seats whose marbles `actorSeat` currently controls:
 * - Own seat if not finished.
 * - Unfinished teammates' seats if actor has already finished all 4 marbles in a team mode.
 */
export function getControlledSeats(state: JackarooState, actorSeat: number): number[] {
  const actor = state.players[actorSeat];
  if (!actor) return [];
  if (!actor.finished) {
    return [actorSeat];
  }
  if (!isTeamMode(state.modeId)) {
    return [];
  }
  return state.players
    .filter((p) => p.teamIndex === actor.teamIndex && !p.finished)
    .map((p) => p.seatIndex);
}

/** Returns teammate seat who receives `seatIndex`'s exchanged card (clockwise within same team) */
export function getExchangeRecipientSeat(state: JackarooState, seatIndex: number): number | null {
  if (!isTeamMode(state.modeId)) return null;
  const sender = state.players[seatIndex];
  if (!sender) return null;
  const n = state.players.length;
  for (let offset = 1; offset < n; offset++) {
    const candidate = (seatIndex + offset) % n;
    if (state.players[candidate].teamIndex === sender.teamIndex) {
      return candidate;
    }
  }
  return null;
}

function cardLabel(card: Card): string {
  const suitSymbol: Record<Suit, string> = {
    spades: '♠',
    hearts: '♥',
    diamonds: '♦',
    clubs: '♣',
  };
  return `${card.rank}${suitSymbol[card.suit]}`;
}

function cloneState(state: JackarooState): JackarooState {
  return {
    ...state,
    rules: { ...state.rules },
    players: state.players.map((p) => ({ ...p, hand: [...p.hand] })),
    marbles: state.marbles.map((m) => ({ ...m })),
    deck: [...state.deck],
    discardPile: [...state.discardPile],
    winnerPlayerIds: [...state.winnerPlayerIds],
    lastAction: state.lastAction ? { ...state.lastAction } : null,
  };
}

function dealHand(state: JackarooState): void {
  const handSize = DEAL_CYCLE_SIZES[state.dealCycleIndex];
  const needed = handSize * state.players.length;

  if (state.deck.length < needed) {
    // Fresh deck(s) reshuffle (preserving nothing in hands since all hands are empty)
    const fresh = createDecks(getDeckCountForMode(state.modeId));
    const shuffled = shuffleCards(fresh, state.rngState);
    state.deck = shuffled.cards;
    state.discardPile = [];
    state.rngState = shuffled.rngState;
  }

  for (const player of state.players) {
    player.hand = state.deck.splice(0, handSize);
    player.exchangeCardId = null;
  }

  state.currentTurnSeat = (state.dealerSeat + 1) % state.players.length;
  state.forcedBurnTargetSeat = null;
  state.forcedBurnSourceSeat = null;

  if (state.rules.partnerCardExchange && isTeamMode(state.modeId)) {
    state.phase = 'exchange';
  } else {
    state.phase = 'playing';
  }
}

export function createInitialJackarooState(params: {
  modeId: JackarooModeId;
  rules: JackarooRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number }>;
  seed?: number;
}): JackarooState {
  const boardVariant = getBoardVariantForMode(params.modeId);
  const geom = getBoardGeometry(boardVariant);
  const sortedPlayers = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);

  const playerStates: JackarooPlayerState[] = sortedPlayers.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    seatIndex: p.seatIndex,
    boardSlot: getBoardSlotForSeat(params.modeId, p.seatIndex),
    teamIndex: p.teamIndex,
    hand: [],
    exchangeCardId: null,
    finished: false,
    kills: 0,
    burns: 0,
  }));

  const marbles: Marble[] = [];
  for (const p of playerStates) {
    for (let i = 0; i < 4; i++) {
      marbles.push({
        id: `m_${p.seatIndex}_${i}`,
        ownerSeat: p.seatIndex,
        marbleIndex: i,
        zone: 'home',
        trackIndex: null,
        safeIndex: null,
        protectedOnBase: false,
        stepsMoved: 0,
        canEnterSafe: true,
      });
    }
  }

  const initialSeed = params.seed ?? (Date.now() & 0x7fffffff);
  const shuffled = shuffleCards(createDecks(getDeckCountForMode(params.modeId)), initialSeed);

  const state: JackarooState = {
    modeId: params.modeId,
    boardVariant,
    trackLength: geom.trackLength,
    rules: { ...DEFAULT_JACKAROO_RULES, ...params.rules },
    phase: 'playing',
    players: playerStates,
    marbles,
    deck: shuffled.cards,
    discardPile: [],
    dealerSeat: 0,
    currentTurnSeat: 1 % playerStates.length,
    dealCycleIndex: 0,
    roundNumber: 1,
    forcedBurnTargetSeat: null,
    forcedBurnSourceSeat: null,
    winnerTeamIndex: null,
    winnerPlayerIds: [],
    lastAction: null,
    rngState: shuffled.rngState,
  };

  dealHand(state);
  return state;
}

interface MoveSimulationResult {
  valid: boolean;
  nextMarbles: Marble[];
  eatenMarbleIds: string[];
  enteredSafe: boolean;
}

function findTrackOccupant(marbles: Marble[], trackIndex: number, excludeId?: string): Marble | undefined {
  return marbles.find((m) => m.zone === 'track' && m.trackIndex === trackIndex && m.id !== excludeId);
}

function findSafeOccupant(marbles: Marble[], ownerSeat: number, safeIndex: number, excludeId?: string): Marble | undefined {
  return marbles.find(
    (m) => m.zone === 'safe' && m.ownerSeat === ownerSeat && m.safeIndex === safeIndex && m.id !== excludeId
  );
}

function sendMarbleHome(m: Marble): void {
  m.zone = 'home';
  m.trackIndex = null;
  m.safeIndex = null;
  m.protectedOnBase = false;
  m.stepsMoved = 0;
  m.canEnterSafe = true;
}

/**
 * Pure simulation of moving a single marble by `steps` (+forward or -4 backward).
 * Does NOT mutate input `marbles`.
 */
export function simulateSingleMove(params: {
  state: JackarooState;
  marbles: Marble[];
  marbleId: string;
  steps: number;
  enterSafe: boolean;
  eatAlongPath: boolean;
  actorSeat: number;
}): MoveSimulationResult {
  const { state, steps, enterSafe, eatAlongPath, actorSeat } = params;
  const marbles = params.marbles.map((m) => ({ ...m }));
  const marble = marbles.find((m) => m.id === params.marbleId);
  if (!marble || marble.zone === 'home') {
    return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
  }

  const controlledSeats = getControlledSeats(state, actorSeat);
  const isControlledMarble = controlledSeats.includes(marble.ownerSeat);

  // Moving a marble already inside Safe Zone
  if (marble.zone === 'safe') {
    if (steps <= 0 || !isControlledMarble || marble.safeIndex === null) {
      return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
    }
    const targetSafe = marble.safeIndex + steps;
    if (targetSafe > 3) {
      return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
    }
    // Cannot jump over or land on own marble in Safe Zone
    for (let s = marble.safeIndex + 1; s <= targetSafe; s++) {
      if (findSafeOccupant(marbles, marble.ownerSeat, s, marble.id)) {
        return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
      }
    }
    marble.safeIndex = targetSafe;
    marble.stepsMoved += steps;
    return { valid: true, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
  }

  // Outer track movement
  if (marble.trackIndex === null) {
    return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
  }

  const trackLength = state.trackLength;
  const ownerBase = getBaseIndexForSeat(state, marble.ownerSeat);
  const safeEntrance = getSafeEntranceForSeat(state, marble.ownerSeat);
  const eatenIds: string[] = [];

  // Backward movement (-4)
  if (steps < 0) {
    if (enterSafe || !isControlledMarble) {
      return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
    }
    const absSteps = Math.abs(steps);
    let cur = marble.trackIndex;
    let crossedBaseBackward = cur === ownerBase;

    for (let i = 1; i <= absSteps; i++) {
      cur = (cur - 1 + trackLength) % trackLength;
      if (cur === ownerBase) crossedBaseBackward = true;
      const occ = findTrackOccupant(marbles, cur, marble.id);
      if (i < absSteps) {
        if (occ?.protectedOnBase && state.rules.baseProtectionBlocks) {
          return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
        }
      } else {
        // Landing hole
        if (occ) {
          if (occ.protectedOnBase || occ.ownerSeat === marble.ownerSeat) {
            return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
          }
          sendMarbleHome(occ);
          eatenIds.push(occ.id);
        }
      }
    }

    marble.trackIndex = cur;
    marble.protectedOnBase = false;
    marble.stepsMoved += steps;
    if (crossedBaseBackward && !state.rules.allowFourShortcut && marble.stepsMoved <= 0) {
      marble.canEnterSafe = false;
    }
    return { valid: true, nextMarbles: marbles, eatenMarbleIds: eatenIds, enteredSafe: false };
  }

  // Forward movement (steps > 0)
  let cur = marble.trackIndex;
  const allowEnteringSafe = enterSafe && isControlledMarble && marble.canEnterSafe;
  let turnedIntoSafe = false;
  let crossedBaseForward = false;

  for (let i = 1; i <= steps; i++) {
    // Check if we turn into Safe Zone right after stepping off safeEntrance
    if (allowEnteringSafe && cur === safeEntrance) {
      const remaining = steps - i + 1;
      const targetSafe = remaining - 1; // 1 step into safe = index 0, 4 steps = index 3
      if (targetSafe < 0 || targetSafe > 3) {
        return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
      }
      for (let s = 0; s <= targetSafe; s++) {
        if (findSafeOccupant(marbles, marble.ownerSeat, s, marble.id)) {
          return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
        }
      }
      marble.zone = 'safe';
      marble.trackIndex = null;
      marble.safeIndex = targetSafe;
      marble.protectedOnBase = false;
      marble.stepsMoved += steps;
      turnedIntoSafe = true;
      break;
    }

    const next = (cur + 1) % trackLength;
    if (next === ownerBase) crossedBaseForward = true;
    const occ = findTrackOccupant(marbles, next, marble.id);

    if (i < steps) {
      if (occ) {
        if (occ.protectedOnBase && state.rules.baseProtectionBlocks) {
          return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
        }
        if (eatAlongPath && !occ.protectedOnBase && occ.ownerSeat !== marble.ownerSeat) {
          sendMarbleHome(occ);
          eatenIds.push(occ.id);
        }
      }
    } else {
      // Landing on outer track
      if (occ) {
        if (occ.protectedOnBase || occ.ownerSeat === marble.ownerSeat) {
          return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
        }
        sendMarbleHome(occ);
        eatenIds.push(occ.id);
      }
    }
    cur = next;
  }

  // If caller asked for enterSafe === true, it MUST have actually entered Safe Zone
  if (enterSafe && !turnedIntoSafe) {
    return { valid: false, nextMarbles: marbles, eatenMarbleIds: [], enteredSafe: false };
  }

  if (!turnedIntoSafe) {
    marble.trackIndex = cur;
    marble.protectedOnBase = false;
    marble.stepsMoved += steps;
    if (crossedBaseForward && marble.stepsMoved > 0) {
      marble.canEnterSafe = true;
    }
  }

  return {
    valid: true,
    nextMarbles: marbles,
    eatenMarbleIds: eatenIds,
    enteredSafe: turnedIntoSafe,
  };
}

function canSpawnMarble(state: JackarooState, marble: Marble): boolean {
  if (marble.zone !== 'home') return false;
  const baseIdx = getBaseIndexForSeat(state, marble.ownerSeat);
  const occ = findTrackOccupant(state.marbles, baseIdx);
  if (occ && (occ.ownerSeat === marble.ownerSeat || occ.protectedOnBase)) {
    return false;
  }
  return true;
}

function getNextPlayerWithCards(state: JackarooState, fromSeat: number): number | null {
  const n = state.players.length;
  for (let offset = 1; offset <= n; offset++) {
    const s = (fromSeat + offset) % n;
    if (state.players[s].hand.length > 0) {
      return s;
    }
  }
  return null;
}

/**
 * Computes ALL legal actions for `playerId` in the current state.
 * Enforces mandatory play: `burn_card` is only returned if NO playable action exists
 * (or during `forced_burn` phase when targeted by a 10).
 */
export function getLegalActionsForPlayer(state: JackarooState, playerId: string): JackarooAction[] {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) return [];
  if (state.phase === 'finished') return [];

  // Phase: partner card exchange
  if (state.phase === 'exchange') {
    if (player.exchangeCardId !== null) return [];
    return player.hand.map((c) => ({ type: 'select_exchange', cardId: c.id }));
  }

  // Phase: forced burn from opponent's 10
  if (state.phase === 'forced_burn') {
    if (state.forcedBurnTargetSeat !== player.seatIndex) return [];
    return player.hand.map((c) => ({ type: 'burn_card', cardId: c.id }));
  }

  // Phase: playing
  if (state.currentTurnSeat !== player.seatIndex) return [];

  const controlledSeats = getControlledSeats(state, player.seatIndex);
  const controlledMarbles = state.marbles.filter((m) => controlledSeats.includes(m.ownerSeat));
  const playable: JackarooAction[] = [];

  for (const card of player.hand) {
    const rank = card.rank;

    // Spawn with A or K
    if (rank === 'A' || rank === 'K') {
      // One representative home marble per controlled seat is enough? Better: allow picking any home marble (or first home marble of each controlled seat)
      for (const seat of controlledSeats) {
        const homeMarble = state.marbles.find((m) => m.ownerSeat === seat && m.zone === 'home');
        if (homeMarble && canSpawnMarble(state, homeMarble)) {
          playable.push({ type: 'spawn', cardId: card.id, marbleId: homeMarble.id });
        }
      }
    }

    // Standard single-marble forward / backward moves
    const stepChoices: number[] = [];
    if (rank === 'A') stepChoices.push(1, 11);
    else if (rank === 'K') stepChoices.push(13);
    else if (rank === 'Q') stepChoices.push(12);
    else if (rank === '10') stepChoices.push(10);
    else if (rank === '7') stepChoices.push(7);
    else if (rank === '5') stepChoices.push(5);
    else if (rank === '4') stepChoices.push(-4);
    else if (rank !== 'J') stepChoices.push(Number(rank));

    const eatAlongPath =
      (rank === 'K' && state.rules.burningKing) || (rank === '7' && state.rules.sevenEatsPath);

    for (const steps of stepChoices) {
      // Candidate marbles: for card 5 with fiveMovesAnyMarble, any unprotected track marble + own safe marbles
      const candidateMarbles =
        rank === '5' && state.rules.fiveMovesAnyMarble
          ? state.marbles.filter(
              (m) =>
                (m.zone === 'track' && !m.protectedOnBase) ||
                (m.zone === 'safe' && controlledSeats.includes(m.ownerSeat)) ||
                (m.zone === 'track' && m.protectedOnBase && controlledSeats.includes(m.ownerSeat))
            )
          : controlledMarbles.filter((m) => m.zone !== 'home');

      for (const marble of candidateMarbles) {
        if (steps > 0) {
          // Test entering safe zone (if track marble) and staying on track
          if (marble.zone === 'track') {
            const simSafe = simulateSingleMove({
              state,
              marbles: state.marbles,
              marbleId: marble.id,
              steps,
              enterSafe: true,
              eatAlongPath,
              actorSeat: player.seatIndex,
            });
            if (simSafe.valid) {
              playable.push({
                type: 'move',
                cardId: card.id,
                marbleId: marble.id,
                steps,
                enterSafe: true,
              });
            }
          }
          const simTrack = simulateSingleMove({
            state,
            marbles: state.marbles,
            marbleId: marble.id,
            steps,
            enterSafe: false,
            eatAlongPath,
            actorSeat: player.seatIndex,
          });
          if (simTrack.valid) {
            playable.push({
              type: 'move',
              cardId: card.id,
              marbleId: marble.id,
              steps,
              enterSafe: false,
            });
          }
        } else {
          // Backward -4
          const simBack = simulateSingleMove({
            state,
            marbles: state.marbles,
            marbleId: marble.id,
            steps,
            enterSafe: false,
            eatAlongPath: false,
            actorSeat: player.seatIndex,
          });
          if (simBack.valid) {
            playable.push({
              type: 'move',
              cardId: card.id,
              marbleId: marble.id,
              steps,
              enterSafe: false,
            });
          }
        }
      }
    }

    // J: Swap ONLY (controlled unprotected track marble <-> any other player's unprotected track marble)
    if (rank === 'J') {
      const ownTrack = controlledMarbles.filter((m) => m.zone === 'track' && !m.protectedOnBase);
      const otherTrack = state.marbles.filter(
        (m) => m.zone === 'track' && !m.protectedOnBase && !controlledSeats.includes(m.ownerSeat)
      );
      for (const mine of ownTrack) {
        for (const target of otherTrack) {
          playable.push({
            type: 'swap',
            cardId: card.id,
            marbleId: mine.id,
            targetMarbleId: target.id,
          });
        }
      }
    }

    // 10: Force next player to burn a card
    if (rank === '10' && state.rules.tenBurnsNext) {
      const nextSeat = (player.seatIndex + 1) % state.players.length;
      if (state.players[nextSeat].hand.length > 0) {
        playable.push({ type: 'force_burn_ten', cardId: card.id });
      }
    }

    // 7: Split 7 across two distinct controlled marbles
    if (rank === '7') {
      const activeControlled = controlledMarbles.filter((m) => m.zone !== 'home');
      if (activeControlled.length >= 2) {
        for (const m1 of activeControlled) {
          for (let firstSteps = 1; firstSteps <= 6; firstSteps++) {
            const secondSteps = 7 - firstSteps;
            const firstEnterOptions = m1.zone === 'track' ? [true, false] : [false];

            for (const firstEnterSafe of firstEnterOptions) {
              const sim1 = simulateSingleMove({
                state,
                marbles: state.marbles,
                marbleId: m1.id,
                steps: firstSteps,
                enterSafe: firstEnterSafe,
                eatAlongPath: state.rules.sevenEatsPath,
                actorSeat: player.seatIndex,
              });
              if (!sim1.valid) continue;

              for (const m2 of activeControlled) {
                if (m2.id === m1.id) continue;
                const m2After = sim1.nextMarbles.find((x) => x.id === m2.id);
                if (!m2After || m2After.zone === 'home') continue;

                const secondEnterOptions = m2After.zone === 'track' ? [true, false] : [false];
                for (const secondEnterSafe of secondEnterOptions) {
                  const sim2 = simulateSingleMove({
                    state,
                    marbles: sim1.nextMarbles,
                    marbleId: m2.id,
                    steps: secondSteps,
                    enterSafe: secondEnterSafe,
                    eatAlongPath: state.rules.sevenEatsPath,
                    actorSeat: player.seatIndex,
                  });
                  if (sim2.valid) {
                    playable.push({
                      type: 'split_seven',
                      cardId: card.id,
                      firstMarbleId: m1.id,
                      firstSteps,
                      firstEnterSafe,
                      secondMarbleId: m2.id,
                      secondSteps,
                      secondEnterSafe,
                    });
                  }
                }
              }
            }
          }
        }
      }
    }
  }

  // Mandatory play: only allow burning if ZERO playable moves exist
  if (playable.length === 0) {
    return player.hand.map((c) => ({ type: 'burn_card', cardId: c.id }));
  }

  return playable;
}

function actionsMatch(a: JackarooAction, b: JackarooAction): boolean {
  if (a.type !== b.type || a.cardId !== b.cardId) return false;
  switch (a.type) {
    case 'select_exchange':
    case 'force_burn_ten':
    case 'burn_card':
      return true;
    case 'spawn':
      return b.type === 'spawn' && a.marbleId === b.marbleId;
    case 'move':
      return (
        b.type === 'move' &&
        a.marbleId === b.marbleId &&
        a.steps === b.steps &&
        a.enterSafe === b.enterSafe
      );
    case 'swap':
      return b.type === 'swap' && a.marbleId === b.marbleId && a.targetMarbleId === b.targetMarbleId;
    case 'split_seven':
      return (
        b.type === 'split_seven' &&
        a.firstMarbleId === b.firstMarbleId &&
        a.firstSteps === b.firstSteps &&
        a.firstEnterSafe === b.firstEnterSafe &&
        a.secondMarbleId === b.secondMarbleId &&
        a.secondSteps === b.secondSteps &&
        a.secondEnterSafe === b.secondEnterSafe
      );
  }
}

function checkWinAndAdvanceTurn(state: JackarooState, completedSeat: number, events: GameEngineEvent[]): void {
  // Update finished status for all players
  for (const p of state.players) {
    const wasFinished = p.finished;
    p.finished = isSeatFinished(state.marbles, p.seatIndex);
    if (!wasFinished && p.finished && isTeamMode(state.modeId)) {
      events.push({
        type: 'safe',
        actorId: p.id,
        message: {
          ar: `${p.name} أدخل جميع أحجاره ويساعد خويه الآن!`,
          en: `${p.name} finished all marbles and is now assisting their team!`,
        },
      });
    }
  }

  // Check victory
  if (isTeamMode(state.modeId)) {
    const teams = Array.from(new Set(state.players.map((p) => p.teamIndex)));
    for (const teamIdx of teams) {
      const teamPlayers = state.players.filter((p) => p.teamIndex === teamIdx);
      if (teamPlayers.every((p) => p.finished)) {
        state.phase = 'finished';
        state.winnerTeamIndex = teamIdx;
        state.winnerPlayerIds = teamPlayers.map((p) => p.id);
        const names = teamPlayers.map((p) => p.name).join(' & ');
        events.push({
          type: 'win',
          message: {
            ar: `فاز الفريق (${names})! 🎉`,
            en: `Team (${names}) wins the game! 🎉`,
          },
        });
        return;
      }
    }
  } else {
    const winner = state.players.find((p) => p.finished);
    if (winner) {
      state.phase = 'finished';
      state.winnerTeamIndex = winner.teamIndex;
      state.winnerPlayerIds = [winner.id];
      events.push({
        type: 'win',
        actorId: winner.id,
        message: {
          ar: `فاز ${winner.name} باللعبة! 🎉`,
          en: `${winner.name} wins the game! 🎉`,
        },
      });
      return;
    }
  }

  // Check if all players are out of cards -> deal next hand in 4-4-5 cycle
  const allHandsEmpty = state.players.every((p) => p.hand.length === 0);
  if (allHandsEmpty) {
    state.dealCycleIndex = (state.dealCycleIndex + 1) % 3;
    if (state.dealCycleIndex === 0) {
      state.dealerSeat = (state.dealerSeat + 1) % state.players.length;
      state.roundNumber += 1;
      // Full deck reshuffle on new 4-4-5 cycle
      const fresh = createDecks(getDeckCountForMode(state.modeId));
      const shuffled = shuffleCards(fresh, state.rngState);
      state.deck = shuffled.cards;
      state.discardPile = [];
      state.rngState = shuffled.rngState;
    }
    dealHand(state);
    events.push({
      type: 'deal',
      message: {
        ar: `توزيع جديد (${DEAL_CYCLE_SIZES[state.dealCycleIndex]} أوراق لكل لاعب)`,
        en: `New deal (${DEAL_CYCLE_SIZES[state.dealCycleIndex]} cards each)`,
      },
    });
    return;
  }

  // Advance turn clockwise to next player with cards
  const nextSeat = getNextPlayerWithCards(state, completedSeat);
  if (nextSeat !== null) {
    state.currentTurnSeat = nextSeat;
  }
}

export function applyJackarooAction(
  prevState: JackarooState,
  playerId: string,
  action: JackarooAction
): { state: JackarooState; events: GameEngineEvent[]; error?: LocalizedText } {
  const legal = getLegalActionsForPlayer(prevState, playerId);
  // Allow spawn to match any home marble of the same controlled seat
  let resolvedAction = action;
  if (action.type === 'spawn') {
    const requestedMarble = prevState.marbles.find((m) => m.id === action.marbleId);
    if (requestedMarble && requestedMarble.zone === 'home') {
      const sameSeatLegal = legal.find(
        (l) =>
          l.type === 'spawn' &&
          l.cardId === action.cardId &&
          prevState.marbles.find((m) => m.id === l.marbleId)?.ownerSeat === requestedMarble.ownerSeat
      );
      if (sameSeatLegal) {
        resolvedAction = action;
      }
    }
  }

  const isLegal =
    legal.some((l) => actionsMatch(l, resolvedAction)) ||
    (action.type === 'spawn' &&
      legal.some(
        (l) =>
          l.type === 'spawn' &&
          l.cardId === action.cardId &&
          prevState.marbles.find((m) => m.id === l.marbleId)?.ownerSeat ===
            prevState.marbles.find((m) => m.id === action.marbleId)?.ownerSeat
      ));

  if (!isLegal) {
    return {
      state: prevState,
      events: [],
      error: {
        ar: 'هذه الحركة غير مسموحة حسب قوانين اللعبة',
        en: 'This move is not allowed under the current rules',
      },
    };
  }

  const state = cloneState(prevState);
  const events: GameEngineEvent[] = [];
  const actor = state.players.find((p) => p.id === playerId)!;
  const cardIndex = actor.hand.findIndex((c) => c.id === action.cardId);
  const card = actor.hand[cardIndex];

  // 1. Partner card exchange selection
  if (action.type === 'select_exchange') {
    actor.exchangeCardId = action.cardId;
    events.push({
      type: 'exchange',
      actorId: actor.id,
      message: {
        ar: `${actor.name} اختار ورقة التبادل`,
        en: `${actor.name} selected a card to exchange`,
      },
    });

    // If everyone has chosen -> execute simultaneous swap!
    if (state.players.every((p) => p.exchangeCardId !== null)) {
      const outgoing: Map<number, Card> = new Map();
      for (const p of state.players) {
        const idx = p.hand.findIndex((c) => c.id === p.exchangeCardId);
        const [removed] = p.hand.splice(idx, 1);
        outgoing.set(p.seatIndex, removed);
      }
      for (const p of state.players) {
        const recipientSeat = getExchangeRecipientSeat(state, p.seatIndex);
        const gift = outgoing.get(p.seatIndex);
        if (recipientSeat !== null && gift) {
          state.players[recipientSeat].hand.push(gift);
        }
        p.exchangeCardId = null;
      }
      state.phase = 'playing';
      state.lastAction = {
        actorId: actor.id,
        actorName: actor.name,
        description: {
          ar: 'تم تبادل الأوراق بين الأخوياء — يبدأ الدور!',
          en: 'Teammates exchanged cards — round begins!',
        },
        affectedMarbleIds: [],
        eatenMarbleIds: [],
        timestamp: Date.now(),
      };
      events.push({
        type: 'exchange',
        message: {
          ar: 'تم تبادل الأوراق بين الأخوياء!',
          en: 'Card exchange complete!',
        },
      });
    }

    return { state, events };
  }

  // Remove played/burned card from hand & push to discard pile
  actor.hand.splice(cardIndex, 1);
  state.discardPile.push(card);

  // 2. Burn card (either voluntary when no moves exist, or forced by opponent's 10)
  if (action.type === 'burn_card') {
    const wasForced = state.phase === 'forced_burn';
    actor.burns += 1;
    state.phase = 'playing';
    state.forcedBurnTargetSeat = null;
    state.forcedBurnSourceSeat = null;

    const desc: LocalizedText = wasForced
      ? {
          ar: `${actor.name} حرق ورقة (${cardLabel(card)}) بسبب الـ 10 وفاته الدور`,
          en: `${actor.name} burned ${cardLabel(card)} from a 10 and lost their turn`,
        }
      : {
          ar: `${actor.name} حرق ورقة (${cardLabel(card)}) لعدم توفر حركة`,
          en: `${actor.name} burned ${cardLabel(card)} (no legal move)`,
        };

    state.lastAction = {
      actorId: actor.id,
      actorName: actor.name,
      card,
      description: desc,
      affectedMarbleIds: [],
      eatenMarbleIds: [],
      timestamp: Date.now(),
    };
    events.push({ type: 'burn', actorId: actor.id, message: desc });
    checkWinAndAdvanceTurn(state, actor.seatIndex, events);
    return { state, events };
  }

  // 3. Force burn with 10
  if (action.type === 'force_burn_ten') {
    const nextSeat = (actor.seatIndex + 1) % state.players.length;
    const target = state.players[nextSeat];
    state.phase = 'forced_burn';
    state.forcedBurnTargetSeat = nextSeat;
    state.forcedBurnSourceSeat = actor.seatIndex;
    state.currentTurnSeat = nextSeat;

    const desc: LocalizedText = {
      ar: `${actor.name} لعب 10 لحرق ورقة على ${target.name}!`,
      en: `${actor.name} played 10 to force ${target.name} to burn a card!`,
    };
    state.lastAction = {
      actorId: actor.id,
      actorName: actor.name,
      card,
      description: desc,
      affectedMarbleIds: [],
      eatenMarbleIds: [],
      timestamp: Date.now(),
    };
    events.push({ type: 'force_burn', actorId: actor.id, targetId: target.id, message: desc });
    return { state, events };
  }

  // 4. Spawn marble onto Base (A or K)
  if (action.type === 'spawn') {
    const marble = state.marbles.find((m) => m.id === action.marbleId)!;
    const baseIdx = getBaseIndexForSeat(state, marble.ownerSeat);
    const occ = findTrackOccupant(state.marbles, baseIdx);
    const eatenIds: string[] = [];

    if (occ) {
      sendMarbleHome(occ);
      eatenIds.push(occ.id);
      actor.kills += 1;
    }

    marble.zone = 'track';
    marble.trackIndex = baseIdx;
    marble.safeIndex = null;
    marble.protectedOnBase = true;
    marble.stepsMoved = 0;
    marble.canEnterSafe = true;

    const desc: LocalizedText =
      eatenIds.length > 0
        ? {
            ar: `${actor.name} أخرج حجراً للقاعدة بـ ${cardLabel(card)} وأكل حجراً في القاعدة!`,
            en: `${actor.name} brought out a marble with ${cardLabel(card)} and captured on base!`,
          }
        : {
            ar: `${actor.name} أخرج حجراً للقاعدة بـ ${cardLabel(card)}`,
            en: `${actor.name} brought a marble out to base with ${cardLabel(card)}`,
          };

    state.lastAction = {
      actorId: actor.id,
      actorName: actor.name,
      card,
      description: desc,
      affectedMarbleIds: [marble.id],
      eatenMarbleIds: eatenIds,
      timestamp: Date.now(),
    };
    events.push({ type: eatenIds.length > 0 ? 'eat' : 'spawn', actorId: actor.id, message: desc });
    checkWinAndAdvanceTurn(state, actor.seatIndex, events);
    return { state, events };
  }

  // 5. Swap with J
  if (action.type === 'swap') {
    const m1 = state.marbles.find((m) => m.id === action.marbleId)!;
    const m2 = state.marbles.find((m) => m.id === action.targetMarbleId)!;
    const tmpTrack = m1.trackIndex;
    m1.trackIndex = m2.trackIndex;
    m2.trackIndex = tmpTrack;
    m1.protectedOnBase = false;
    m2.protectedOnBase = false;
    m1.canEnterSafe = true;
    m2.canEnterSafe = true;

    const targetOwner = state.players[m2.ownerSeat];
    const desc: LocalizedText = {
      ar: `${actor.name} بدّل حجره مع حجر ${targetOwner.name} بـ ${cardLabel(card)}`,
      en: `${actor.name} swapped marbles with ${targetOwner.name} using ${cardLabel(card)}`,
    };
    state.lastAction = {
      actorId: actor.id,
      actorName: actor.name,
      card,
      description: desc,
      affectedMarbleIds: [m1.id, m2.id],
      eatenMarbleIds: [],
      timestamp: Date.now(),
    };
    events.push({ type: 'swap', actorId: actor.id, targetId: targetOwner.id, message: desc });
    checkWinAndAdvanceTurn(state, actor.seatIndex, events);
    return { state, events };
  }

  // 6. Single-marble move
  if (action.type === 'move') {
    const eatAlongPath =
      (card.rank === 'K' && state.rules.burningKing) || (card.rank === '7' && state.rules.sevenEatsPath);
    const sim = simulateSingleMove({
      state,
      marbles: state.marbles,
      marbleId: action.marbleId,
      steps: action.steps,
      enterSafe: action.enterSafe,
      eatAlongPath,
      actorSeat: actor.seatIndex,
    });
    state.marbles = sim.nextMarbles;
    actor.kills += sim.eatenMarbleIds.length;

    const movedMarble = state.marbles.find((m) => m.id === action.marbleId)!;
    const movedOpponent = movedMarble.ownerSeat !== actor.seatIndex && !getControlledSeats(state, actor.seatIndex).includes(movedMarble.ownerSeat);

    let desc: LocalizedText;
    if (sim.eatenMarbleIds.length > 0) {
      desc = {
        ar: `${actor.name} لعب ${cardLabel(card)} وأكل ${sim.eatenMarbleIds.length === 1 ? 'حجراً' : `${sim.eatenMarbleIds.length} أحجار`}!`,
        en: `${actor.name} played ${cardLabel(card)} and captured ${sim.eatenMarbleIds.length} marble(s)!`,
      };
    } else if (sim.enteredSafe) {
      desc = {
        ar: `${actor.name} أدخل حجراً إلى الحماية بـ ${cardLabel(card)}`,
        en: `${actor.name} moved a marble into the Safe Zone with ${cardLabel(card)}`,
      };
    } else if (action.steps < 0) {
      desc = {
        ar: `${actor.name} رجع 4 خطوات للخلف بـ ${cardLabel(card)}`,
        en: `${actor.name} moved 4 steps backwards with ${cardLabel(card)}`,
      };
    } else if (movedOpponent) {
      const oppName = state.players[movedMarble.ownerSeat].name;
      desc = {
        ar: `${actor.name} حرّك حجر ${oppName} 5 خطوات بـ ${cardLabel(card)}`,
        en: `${actor.name} moved ${oppName}'s marble 5 steps with ${cardLabel(card)}`,
      };
    } else {
      desc = {
        ar: `${actor.name} تحرّك ${action.steps} خطوات بـ ${cardLabel(card)}`,
        en: `${actor.name} moved ${action.steps} steps with ${cardLabel(card)}`,
      };
    }

    state.lastAction = {
      actorId: actor.id,
      actorName: actor.name,
      card,
      description: desc,
      affectedMarbleIds: [action.marbleId],
      eatenMarbleIds: sim.eatenMarbleIds,
      timestamp: Date.now(),
    };
    events.push({
      type: sim.eatenMarbleIds.length > 0 ? 'eat' : sim.enteredSafe ? 'safe' : 'move',
      actorId: actor.id,
      message: desc,
    });
    checkWinAndAdvanceTurn(state, actor.seatIndex, events);
    return { state, events };
  }

  // 7. Split 7 across two marbles
  if (action.type === 'split_seven') {
    const sim1 = simulateSingleMove({
      state,
      marbles: state.marbles,
      marbleId: action.firstMarbleId,
      steps: action.firstSteps,
      enterSafe: action.firstEnterSafe,
      eatAlongPath: state.rules.sevenEatsPath,
      actorSeat: actor.seatIndex,
    });
    const sim2 = simulateSingleMove({
      state,
      marbles: sim1.nextMarbles,
      marbleId: action.secondMarbleId,
      steps: action.secondSteps,
      enterSafe: action.secondEnterSafe,
      eatAlongPath: state.rules.sevenEatsPath,
      actorSeat: actor.seatIndex,
    });

    state.marbles = sim2.nextMarbles;
    const eatenIds = [...sim1.eatenMarbleIds, ...sim2.eatenMarbleIds];
    actor.kills += eatenIds.length;

    const desc: LocalizedText =
      eatenIds.length > 0
        ? {
            ar: `${actor.name} قسّم الـ 7 (${action.firstSteps} + ${action.secondSteps}) وأكل ${eatenIds.length}!`,
            en: `${actor.name} split 7 (${action.firstSteps} + ${action.secondSteps}) and captured ${eatenIds.length}!`,
          }
        : {
            ar: `${actor.name} قسّم الـ 7 (${action.firstSteps} + ${action.secondSteps})`,
            en: `${actor.name} split 7 (${action.firstSteps} + ${action.secondSteps})`,
          };

    state.lastAction = {
      actorId: actor.id,
      actorName: actor.name,
      card,
      description: desc,
      affectedMarbleIds: [action.firstMarbleId, action.secondMarbleId],
      eatenMarbleIds: eatenIds,
      timestamp: Date.now(),
    };
    events.push({
      type: eatenIds.length > 0 ? 'eat' : sim1.enteredSafe || sim2.enteredSafe ? 'safe' : 'move',
      actorId: actor.id,
      message: desc,
    });
    checkWinAndAdvanceTurn(state, actor.seatIndex, events);
    return { state, events };
  }

  return { state, events };
}

/** Auto-resolves a timed-out turn cleanly (picks a safe legal action or burns) */
export function resolveJackarooTimeout(state: JackarooState): { state: JackarooState; events: GameEngineEvent[] } {
  if (state.phase === 'finished') return { state, events: [] };

  if (state.phase === 'exchange') {
    let cur = state;
    const allEvents: GameEngineEvent[] = [];
    for (const p of cur.players) {
      if (p.exchangeCardId === null && p.hand.length > 0) {
        const res = applyJackarooAction(cur, p.id, { type: 'select_exchange', cardId: p.hand[0].id });
        cur = res.state;
        allEvents.push(...res.events);
      }
    }
    return { state: cur, events: allEvents };
  }

  const targetSeat = state.phase === 'forced_burn' ? state.forcedBurnTargetSeat : state.currentTurnSeat;
  if (targetSeat === null) return { state, events: [] };
  const player = state.players[targetSeat];
  if (!player) return { state, events: [] };

  const legal = getLegalActionsForPlayer(state, player.id);
  if (legal.length === 0) return { state, events: [] };

  // Prefer burn if forced/only option, otherwise first legal action
  const chosen = legal[0];
  const res = applyJackarooAction(state, player.id, chosen);
  return { state: res.state, events: res.events };
}

export function sanitizeJackarooState(state: JackarooState, viewerPlayerId: string | null): SanitizedJackarooState {
  const viewerLegalActions = viewerPlayerId ? getLegalActionsForPlayer(state, viewerPlayerId) : [];

  return {
    modeId: state.modeId,
    boardVariant: state.boardVariant,
    trackLength: state.trackLength,
    rules: state.rules,
    phase: state.phase,
    players: state.players.map((p) => {
      const isViewer = viewerPlayerId === p.id;
      return {
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        seatIndex: p.seatIndex,
        boardSlot: p.boardSlot,
        teamIndex: p.teamIndex,
        finished: p.finished,
        kills: p.kills,
        burns: p.burns,
        handCount: p.hand.length,
        hand: isViewer ? [...p.hand] : null,
        hasSelectedExchange: p.exchangeCardId !== null,
        selectedExchangeCardId: isViewer ? p.exchangeCardId : null,
      };
    }),
    marbles: state.marbles.map((m) => ({ ...m })),
    discardPile: [...state.discardPile],
    dealerSeat: state.dealerSeat,
    currentTurnSeat: state.currentTurnSeat,
    dealCycleIndex: state.dealCycleIndex,
    roundNumber: state.roundNumber,
    forcedBurnTargetSeat: state.forcedBurnTargetSeat,
    forcedBurnSourceSeat: state.forcedBurnSourceSeat,
    winnerTeamIndex: state.winnerTeamIndex,
    winnerPlayerIds: [...state.winnerPlayerIds],
    lastAction: state.lastAction ? { ...state.lastAction } : null,
    deckCount: state.deck.length,
    viewerLegalActions,
  };
}

export function getJackarooMatchSummary(state: JackarooState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;
  const playerKills: Record<string, number> = {};
  const playerBurns: Record<string, number> = {};
  for (const p of state.players) {
    playerKills[p.id] = p.kills;
    playerBurns[p.id] = p.burns;
  }
  return {
    winnerPlayerIds: [...state.winnerPlayerIds],
    winnerTeamIndex: state.winnerTeamIndex,
    playerKills,
    playerBurns,
  };
}
