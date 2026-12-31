import type { LocalizedText } from '../../types/platform.js';

export type TalmeehCategory =
  | 'all'
  | 'general'
  | 'food'
  | 'places'
  | 'objects'
  | 'nature'
  | 'culture';

export type TalmeehWordCategory = Exclude<TalmeehCategory, 'all'>;
export type TalmeehLanguage = 'ar' | 'en' | 'mixed';
export type TalmeehStrictness = 'lenient' | 'standard' | 'strict';
export type TalmeehGuessMode = 'typed' | 'verbal';
export type TalmeehNumberSelection = 'guesser' | 'random';

export type TalmeehPhase =
  | 'picking_number'
  | 'writing_clues'
  | 'review_clues'
  | 'guessing'
  | 'round_result'
  | 'finished';

export type TalmeehOutcome = 'correct' | 'wrong' | 'skipped';

export type ClueCancelReason =
  | 'duplicate'
  | 'similar'
  | 'secret_match'
  | 'invalid_number'
  | 'manual';

export interface TalmeehCard {
  id: string;
  category: TalmeehWordCategory;
  wordsAr: [string, string, string, string, string];
  wordsEn: [string, string, string, string, string];
  isCustom?: boolean;
}

export interface TalmeehPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  color?: string;
}

export interface TalmeehRules {
  roundCount: string; // '7' | '10' | '13' | '16'
  language: TalmeehLanguage;
  category: TalmeehCategory;
  numberSelection: TalmeehNumberSelection;
  guessMode: TalmeehGuessMode;
  strictness: TalmeehStrictness;
  allowNumbersAndNames: boolean;
  helperManualReview: boolean;
  threePlayerTwoClues: boolean;
  wrongGuessExtraPenalty: boolean;
  clueTimerSeconds: string; // '0' | '30' | '45' | '60' | '90'
  guessTimerSeconds: string; // '0' | '30' | '45' | '60'
}

export interface TalmeehClue {
  id: string;
  playerId: string;
  slotIndex: number;
  text: string;
  autoCancelled: boolean;
  cancelReason?: ClueCancelReason;
  isCancelled: boolean;
}

export interface TalmeehRoundRecord {
  roundNumber: number;
  guesserId: string;
  cardId: string;
  category: TalmeehWordCategory;
  cardWords: [string, string, string, string, string];
  chosenNumber: number; // 1..5
  secretWord: string;
  secretWordAlt: string;
  clues: TalmeehClue[];
  guessText?: string;
  outcome: TalmeehOutcome;
  cardsPenalized: number; // extra cards removed from remaining deck
}

export interface TalmeehState {
  phase: TalmeehPhase;
  modeId: string;
  rules: TalmeehRules;
  controlMode: 'host' | 'all';
  hostId: string;
  players: TalmeehPlayer[];
  roundNumber: number;
  totalRoundsTarget: number;
  cardsRemaining: number;
  score: number;
  guesserSeatIndex: number;
  deck: TalmeehCard[];
  deckCursor: number;
  currentCard: TalmeehCard | null;
  currentCardLang: 'ar' | 'en';
  chosenNumber: number | null; // 1..5
  clues: TalmeehClue[];
  lastGuessText: string | null;
  lastOutcome: TalmeehOutcome | null;
  history: TalmeehRoundRecord[];
  seed: number;
}

export interface SanitizedTalmeehClue {
  id: string;
  playerId: string;
  slotIndex: number;
  text: string; // hidden ('•••') if not yet revealed to viewer
  revealed: boolean;
  autoCancelled: boolean;
  cancelReason?: ClueCancelReason;
  isCancelled: boolean;
}

export interface SanitizedTalmeehState {
  phase: TalmeehPhase;
  modeId: string;
  rules: TalmeehRules;
  controlMode: 'host' | 'all';
  hostId: string;
  players: TalmeehPlayer[];
  roundNumber: number;
  totalRoundsTarget: number;
  cardsRemaining: number;
  score: number;
  guesserSeatIndex: number;
  guesserId: string;
  viewerIsGuesser: boolean;
  currentCardLang: 'ar' | 'en';
  currentCardCategory: TalmeehWordCategory | null;
  /** Visible only to helpers (and to everyone during round_result / finished) */
  cardWords: [string, string, string, string, string] | null;
  chosenNumber: number | null;
  /** Visible only to helpers (and to everyone during round_result / finished) */
  secretWord: string | null;
  clues: SanitizedTalmeehClue[];
  submittedClueCounts: Record<string, number>;
  requiredCluesPerHelper: number;
  lastGuessText: string | null;
  lastOutcome: TalmeehOutcome | null;
  history: TalmeehRoundRecord[];
}

export type TalmeehAction =
  | { type: 'pick_number'; number: number }
  | { type: 'submit_clue'; slotIndex?: number; text: string }
  | { type: 'toggle_clue_cancel'; clueId: string }
  | { type: 'reveal_to_guesser' }
  | { type: 'submit_guess'; text: string }
  | { type: 'mark_verbal_result'; outcome: TalmeehOutcome }
  | { type: 'skip_round' }
  | { type: 'next_round' }
  | {
      type: 'add_custom_cards';
      cards: Array<{
        category?: TalmeehWordCategory;
        words: [string, string, string, string, string];
      }>;
    };

export interface CooperativeRank {
  minRatio: number;
  title: LocalizedText;
  description: LocalizedText;
}
