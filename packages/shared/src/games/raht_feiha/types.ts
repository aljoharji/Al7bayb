import type { LocalizedText } from '../../types/platform.js';

export type RahtFeihaModeId =
  | '2p_ffa'
  | '3p_ffa'
  | '4p_ffa'
  | '4p_2v2'
  | '5p_ffa'
  | '6p_ffa';

export type RahtFeihaCardType =
  | 'raht_feiha'
  | 'bisht'
  | 'nope'
  | 'attack'
  | 'skip'
  | 'shuffle'
  | 'see_future'
  | 'favor'
  | 'char_shai'
  | 'char_dallah'
  | 'char_shemagh'
  | 'char_kabsa'
  | 'char_camel';

export interface RahtFeihaCard {
  id: string;
  type: RahtFeihaCardType;
}

export interface RahtFeihaRules {
  rahtFeihaCountMode: 'auto' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8';
  turnTimerSeconds: 0 | 15 | 30 | 45 | 60;
  startingHandSize: 3 | 4 | 5 | 6;
  startingBishtCount: 0 | 1 | 2;
  extraBishtInDeck: boolean;
  enableNope: boolean;
  nopeWindowSeconds: 3 | 5 | 8;
  enableCombos: boolean;
  stackAttacks: boolean;
  showProbability: boolean;
  allowUndo: boolean;
}

export type RahtFeihaPhase =
  | 'playing'
  | 'nope_window'
  | 'awaiting_favor'
  | 'awaiting_defuse_insert'
  | 'finished';

export interface RahtFeihaPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  alive: boolean;
  hand: RahtFeihaCard[];
  eliminatedAtRound: number | null;
  defusesUsed: number;
  attacksPlayed: number;
  nopesPlayed: number;
}

export interface SanitizedRahtFeihaPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  alive: boolean;
  handCount: number;
  hand: RahtFeihaCard[] | null; // null for other players
  eliminatedAtRound: number | null;
  defusesUsed: number;
  attacksPlayed: number;
  nopesPlayed: number;
}

export interface PendingNopeAction {
  kind: 'attack' | 'skip' | 'shuffle' | 'see_future' | 'favor' | 'combo_pair' | 'combo_triple' | 'combo_five';
  actorId: string;
  targetPlayerId?: string;
  requestedCardType?: RahtFeihaCardType;
  targetDiscardCardId?: string;
  cardIds: string[];
  nopeCount: number; // odd = cancelled, even = executes
  nopeHistory: Array<{ playerId: string; playerName: string }>;
  passedPlayerIds: string[];
  expiresAt: number;
}

export interface RahtFeihaLogEntry {
  id: string;
  message: LocalizedText;
  actorId?: string;
  kind: 'play' | 'draw' | 'nope' | 'defuse' | 'eliminate' | 'steal' | 'win' | 'system';
  timestamp: number;
}

export interface RahtFeihaState {
  gameId: 'raht_feiha';
  modeId: RahtFeihaModeId;
  rules: RahtFeihaRules;
  phase: RahtFeihaPhase;
  players: RahtFeihaPlayer[];
  currentTurnIndex: number;
  turnsRemainingForCurrentPlayer: number;
  drawPile: RahtFeihaCard[];
  discardPile: RahtFeihaCard[];
  pendingNope: PendingNopeAction | null;
  pendingFavor: { actorId: string; targetPlayerId: string } | null;
  pendingDefuse: { playerId: string; rahtFeihaCard: RahtFeihaCard } | null;
  /** Private peek cards visible only to the player who played see_future */
  futurePeek: { playerId: string; cards: RahtFeihaCard[] } | null;
  turnCount: number;
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
  actionLog: RahtFeihaLogEntry[];
  lastDrawnCard: { playerId: string; cardType: RahtFeihaCardType; survived: boolean } | null;
  rngState: number;
}

export interface SanitizedRahtFeihaState {
  gameId: 'raht_feiha';
  modeId: RahtFeihaModeId;
  rules: RahtFeihaRules;
  phase: RahtFeihaPhase;
  players: SanitizedRahtFeihaPlayer[];
  currentTurnIndex: number;
  turnsRemainingForCurrentPlayer: number;
  drawPileCount: number;
  rahtFeihaRemainingCount: number;
  discardPile: RahtFeihaCard[];
  pendingNope: PendingNopeAction | null;
  pendingFavor: { actorId: string; targetPlayerId: string } | null;
  pendingDefuse: { playerId: string } | null;
  futurePeekCards: RahtFeihaCard[] | null; // only populated for the peeking player
  turnCount: number;
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
  actionLog: RahtFeihaLogEntry[];
  lastDrawnCard: { playerId: string; cardType: RahtFeihaCardType; survived: boolean } | null;
}

export type RahtFeihaAction =
  | { type: 'play_card'; cardId: string; targetPlayerId?: string }
  | {
      type: 'play_combo';
      cardIds: string[];
      targetPlayerId?: string;
      requestedCardType?: RahtFeihaCardType;
      targetDiscardCardId?: string;
    }
  | { type: 'draw_card' }
  | { type: 'play_nope'; cardId: string }
  | { type: 'pass_nope' }
  | { type: 'resolve_nope' }
  | { type: 'give_favor_card'; cardId: string }
  | { type: 'insert_raht_feiha'; position: 'top' | 'second' | 'bottom' | 'random' | number }
  | { type: 'dismiss_future_peek' };
