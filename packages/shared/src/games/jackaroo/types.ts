import type { LocalizedText } from '../../types/platform.js';

export type Suit = 'spades' | 'hearts' | 'diamonds' | 'clubs';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export interface Card {
  id: string;
  suit: Suit;
  rank: Rank;
}

export type MarbleZone = 'home' | 'track' | 'safe';

export interface Marble {
  id: string;
  ownerSeat: number; // 0..playerCount-1
  marbleIndex: number; // 0..3
  zone: MarbleZone;
  trackIndex: number | null; // 0..trackLength-1 when zone === 'track'
  safeIndex: number | null; // 0..3 when zone === 'safe'
  protectedOnBase: boolean; // true while freshly spawned on owner's base
  stepsMoved: number; // net steps moved since spawning (for non-shortcut validation)
  canEnterSafe: boolean; // true once moved sufficiently or used 4-shortcut
}

export interface JackarooRules {
  burningKing: boolean; // K eats every unprotected marble in its 13-step path
  tenBurnsNext: boolean; // 10 can force next player to burn a card & lose turn
  fiveMovesAnyMarble: boolean; // 5 can move any unprotected track marble (even opponent's)
  sevenEatsPath: boolean; // 7 eats opponent marbles passed over along the path
  allowFourShortcut: boolean; // 4 backwards from base enables entering safe zone on next forward move
  baseProtectionBlocks: boolean; // protected marble on its own base blocks passing
  partnerCardExchange: boolean; // teammates swap 1 card face-down at start of each hand
  allowUndo: boolean; // enable instant undo (local) / approval undo (online)
  turnTimerSeconds: number; // 0 = off, 20, 30, 45
}

export type JackarooModeId =
  | '2p_1v1'
  | '3p_ffa'
  | '4p_2v2'
  | '4p_ffa'
  | '5p_ffa'
  | '6p_3v3'
  | '6p_2v2v2';

export type JackarooPhase = 'exchange' | 'playing' | 'forced_burn' | 'finished';

export interface JackarooPlayerState {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number; // 0..playerCount-1
  boardSlot: number; // physical corner/side slot on board (0..2 for 3-board, 0..3 for 4-board, 0..4 for 5-board, 0..5 for 6-board)
  teamIndex: number; // team index (same as seatIndex for FFA/1v1)
  hand: Card[];
  exchangeCardId: string | null; // selected card during 'exchange' phase
  finished: boolean; // true when all 4 marbles are in safe zone
  kills: number;
  burns: number;
}

export interface LastActionSummary {
  actorId: string;
  actorName: string;
  card?: Card;
  description: LocalizedText;
  affectedMarbleIds: string[];
  eatenMarbleIds: string[];
  timestamp: number;
}

export interface JackarooState {
  modeId: JackarooModeId;
  boardVariant: 'tri3' | 'square4' | 'pent5' | 'hex6';
  trackLength: number; // 57 for tri3, 76 for square4, 95 for pent5, 114 for hex6
  rules: JackarooRules;
  phase: JackarooPhase;
  players: JackarooPlayerState[];
  marbles: Marble[];
  deck: Card[];
  discardPile: Card[];
  dealerSeat: number;
  currentTurnSeat: number;
  dealCycleIndex: number; // 0 -> 4 cards, 1 -> 4 cards, 2 -> 5 cards
  roundNumber: number;
  forcedBurnTargetSeat: number | null;
  forcedBurnSourceSeat: number | null;
  winnerTeamIndex: number | null;
  winnerPlayerIds: string[];
  lastAction: LastActionSummary | null;
  rngState: number;
}

export type JackarooAction =
  | {
      type: 'select_exchange';
      cardId: string;
    }
  | {
      type: 'spawn';
      cardId: string;
      marbleId: string;
    }
  | {
      type: 'move';
      cardId: string;
      marbleId: string;
      steps: number; // positive forward, -4 for card 4
      enterSafe: boolean;
    }
  | {
      type: 'swap';
      cardId: string;
      marbleId: string; // your controlled track marble
      targetMarbleId: string; // other player's unprotected track marble
    }
  | {
      type: 'split_seven';
      cardId: string;
      firstMarbleId: string;
      firstSteps: number; // 1..6
      firstEnterSafe: boolean;
      secondMarbleId: string;
      secondSteps: number; // 7 - firstSteps
      secondEnterSafe: boolean;
    }
  | {
      type: 'force_burn_ten';
      cardId: string;
    }
  | {
      type: 'burn_card';
      cardId: string;
    };

export interface SanitizedJackarooPlayer extends Omit<JackarooPlayerState, 'hand' | 'exchangeCardId'> {
  handCount: number;
  hand: Card[] | null; // only populated for viewer (or local open mode)
  hasSelectedExchange: boolean;
  selectedExchangeCardId: string | null; // only populated for viewer
}

export interface SanitizedJackarooState extends Omit<JackarooState, 'players' | 'deck' | 'rngState'> {
  players: SanitizedJackarooPlayer[];
  deckCount: number;
  viewerLegalActions: JackarooAction[];
}
