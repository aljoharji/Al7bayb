import type { LocalizedText } from '../../types/platform.js';

export type GuessWhoPhase = 'selecting' | 'playing' | 'finished';
export type GuessWhoPlayerStatus = 'active' | 'won' | 'eliminated';

export interface GuessWhoRules {
  boardSize: '24' | '20';
  turnTimerSeconds: '0' | '30' | '60' | '90';
  allowUndo: boolean;
}

export interface GuessWhoPlayerState {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  colorHex: string;
  secretCharacterId: string | null;
  targetSeatIndex: number;
  eliminatedCardIds: string[];
  questionsAsked: number;
  status: GuessWhoPlayerStatus;
  rank: number | null;
  guessedCorrectly: boolean;
  wrongGuessCharacterId: string | null;
}

export interface GuessWhoState {
  gameId: 'guess-who';
  modeId: string;
  rules: GuessWhoRules;
  phase: GuessWhoPhase;
  characterIds: string[];
  players: GuessWhoPlayerState[];
  currentTurnSeat: number;
  turnCount: number;
  winnerOrder: string[];
  eliminatedOrder: string[];
  lastActionSummary: LocalizedText | null;
}

export interface SanitizedGuessWhoPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  colorHex: string;
  hasSelectedSecret: boolean;
  secretCharacterId: string | null;
  targetSeatIndex: number;
  eliminatedCardIds: string[];
  remainingCardCount: number;
  questionsAsked: number;
  status: GuessWhoPlayerStatus;
  rank: number | null;
  guessedCorrectly: boolean;
  wrongGuessCharacterId: string | null;
}

export interface SanitizedGuessWhoState {
  gameId: 'guess-who';
  modeId: string;
  rules: GuessWhoRules;
  phase: GuessWhoPhase;
  characterIds: string[];
  players: SanitizedGuessWhoPlayer[];
  currentTurnSeat: number;
  turnCount: number;
  winnerOrder: string[];
  eliminatedOrder: string[];
  lastActionSummary: LocalizedText | null;
}

export type GuessWhoAction =
  | { type: 'select_character'; characterId: string; playerId?: string }
  | { type: 'toggle_card'; characterId: string; playerId?: string }
  | { type: 'reset_board'; playerId?: string }
  | { type: 'ask_question'; playerId?: string }
  | { type: 'guess_character'; characterId: string; playerId?: string };
