import type { LocalizedText } from '../../types/platform.js';

export type CritterType =
  | 'cockroach'
  | 'spider'
  | 'rat'
  | 'bat'
  | 'frog'
  | 'scorpion'
  | 'fly'
  | 'ladybug';

export interface CritterMeta {
  id: CritterType;
  label: LocalizedText;
  accent: string;
  bgTint: string;
}

export interface CritterCard {
  id: string;
  critter: CritterType;
}

export type TwoPlayerDeckMode = 'remove_10' | 'full_64';
export type WinScoringMode = 'official_survivors' | 'fewest_cards';

export interface CockroachPokerRules {
  twoPlayerDeckMode: TwoPlayerDeckMode;
  lossThreshold: number; // 3, 4, or 5
  winScoringMode: WinScoringMode;
  localPrivacyCurtain: boolean;
  turnTimerSeconds: number;
}

export interface CockroachPokerPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  hand: CritterCard[];
  exposed: Record<CritterType, number>;
  totalExposed: number;
}

export interface SanitizedCockroachPokerPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  hand: CritterCard[]; // Empty for other players
  handCount: number;
  exposed: Record<CritterType, number>;
  totalExposed: number;
}

export interface ActiveChain {
  card: CritterCard;
  currentSenderId: string;
  currentReceiverId: string;
  claimedCritter: CritterType;
  seenByPlayerIds: string[];
  hasPeeked: boolean;
  passHistory: Array<{
    fromId: string;
    toId: string;
    claimedCritter: CritterType;
  }>;
}

export interface SanitizedActiveChain {
  card: CritterCard | null; // Null unless viewer has seen it
  currentSenderId: string;
  currentReceiverId: string;
  claimedCritter: CritterType;
  seenByPlayerIds: string[];
  hasPeeked: boolean;
  passHistory: Array<{
    fromId: string;
    toId: string;
    claimedCritter: CritterType;
  }>;
}

export interface LastResolution {
  card: CritterCard;
  senderId: string;
  receiverId: string;
  claimedCritter: CritterType;
  verdict: 'believe' | 'doubt';
  wasTruth: boolean;
  receiverCorrect: boolean;
  penaltyPlayerId: string;
  roundNumber: number;
}

export type CockroachPokerPhase = 'select_pass' | 'respond' | 'finished';

export interface CockroachPokerState {
  modeId: string;
  rules: CockroachPokerRules;
  players: CockroachPokerPlayer[];
  phase: CockroachPokerPhase;
  turnPlayerId: string;
  activeChain: ActiveChain | null;
  removedCount: number;
  roundNumber: number;
  lastResolution: LastResolution | null;
  loserPlayerId: string | null;
  lossReason: 'four_of_a_kind' | 'empty_hand' | null;
  winnerPlayerIds: string[];
  rngState: number;
}

export interface SanitizedCockroachPokerState {
  modeId: string;
  rules: CockroachPokerRules;
  players: SanitizedCockroachPokerPlayer[];
  phase: CockroachPokerPhase;
  turnPlayerId: string;
  activeChain: SanitizedActiveChain | null;
  removedCount: number;
  roundNumber: number;
  lastResolution: LastResolution | null;
  loserPlayerId: string | null;
  lossReason: 'four_of_a_kind' | 'empty_hand' | null;
  winnerPlayerIds: string[];
}

export type CockroachPokerAction =
  | {
      type: 'pass_from_hand';
      cardId: string;
      targetPlayerId: string;
      claimedCritter: CritterType;
    }
  | {
      type: 'respond_claim';
      verdict: 'believe' | 'doubt';
    }
  | {
      type: 'peek_card';
    }
  | {
      type: 'pass_peeked';
      targetPlayerId: string;
      claimedCritter: CritterType;
    };
