import type { LocalizedText } from '../../types/platform.js';

export type InsanHayawanPhase =
  | 'spinning'
  | 'writing'
  | 'review'
  | 'round_summary'
  | 'finished';

export type InsanHayawanReviewMode = 'vote' | 'host';

export interface InsanHayawanCategory {
  id: string;
  label: LocalizedText;
  isCore: boolean;
  isCustom?: boolean;
}

export interface InsanHayawanRules {
  roundCount: '5' | '7' | '10' | '12';
  roundDurationSeconds: '45' | '60' | '90' | '120';
  excludeRareLetters: boolean;
  excludeUsedLetters: boolean;
  lenientHamza: boolean;
  ignoreAlPrefix: boolean;
  includeProfession: boolean;
  includeFood: boolean;
  includeBrand: boolean;
  includeColor: boolean;
  includeMedia: boolean;
  reviewMode: InsanHayawanReviewMode;
  allowUndo: boolean;
}

export interface InsanHayawanPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  color?: string;
  score: number;
  roundScore: number;
}

export type AutoCheckReason = 'ok' | 'empty' | 'wrong_letter';

export interface AnswerReviewItem {
  playerId: string;
  rawText: string;
  normalizedKey: string;
  autoValid: boolean;
  autoReason: AutoCheckReason;
  /** Map of voterPlayerId -> true (accept) | false (reject) */
  votes: Record<string, boolean>;
  /** Explicit host override (null = follow votes/auto) */
  hostOverride: boolean | null;
  /** Final resolved acceptance */
  accepted: boolean;
  /** Points awarded after finalization (0, 5, or 10) */
  points: number;
  /** Whether this answer was matched with another player's accepted answer */
  isDuplicate: boolean;
}

export interface CategoryReviewState {
  categoryId: string;
  answers: Record<string, AnswerReviewItem>;
}

export interface BestAnswerRecord {
  roundNumber: number;
  letter: string;
  playerId: string;
  playerName: string;
  categoryId: string;
  categoryLabel: LocalizedText;
  word: string;
  points: number;
  starsCount: number;
}

export interface RoundHistoryEntry {
  roundNumber: number;
  letter: string;
  stoppedByPlayerId: string | null;
  roundScores: Record<string, number>;
  bestAnswer: BestAnswerRecord | null;
}

export interface InsanHayawanState {
  phase: InsanHayawanPhase;
  rules: InsanHayawanRules;
  players: InsanHayawanPlayer[];
  categories: InsanHayawanCategory[];
  customCategories: InsanHayawanCategory[];
  currentRound: number;
  totalRounds: number;
  currentLetter: string;
  usedLetters: string[];
  availableLetters: string[];
  isPaused: boolean;
  remainingMsWhenPaused: number | null;
  roundEndsAt: number | null;
  /** Map of playerId -> categoryId -> raw answer */
  answers: Record<string, Record<string, string>>;
  /** Player who pressed Stop / Done */
  stoppedByPlayerId: string | null;
  /** Review state per categoryId */
  review: Record<string, CategoryReviewState>;
  /** Index into `categories` currently being reviewed sequentially */
  reviewCategoryIndex: number;
  /** Map of voterPlayerId -> { targetPlayerId, categoryId } for Best Answer star */
  bestAnswerStars: Record<string, { targetPlayerId: string; categoryId: string }>;
  roundHistory: RoundHistoryEntry[];
  seed: number;
}

export interface SanitizedInsanHayawanState {
  phase: InsanHayawanPhase;
  rules: InsanHayawanRules;
  players: InsanHayawanPlayer[];
  categories: InsanHayawanCategory[];
  customCategories: InsanHayawanCategory[];
  currentRound: number;
  totalRounds: number;
  currentLetter: string;
  usedLetters: string[];
  availableLetters: string[];
  isPaused: boolean;
  remainingMsWhenPaused: number | null;
  roundEndsAt: number | null;
  myAnswers: Record<string, string>;
  submittedCountByPlayer: Record<string, number>;
  stoppedByPlayerId: string | null;
  review: Record<string, CategoryReviewState>;
  reviewCategoryIndex: number;
  bestAnswerStars: Record<string, { targetPlayerId: string; categoryId: string }>;
  roundHistory: RoundHistoryEntry[];
}

export type InsanHayawanAction =
  | { type: 'respin_letter' }
  | { type: 'begin_writing' }
  | { type: 'update_answers'; answers: Record<string, string> }
  | { type: 'stop_round'; answers: Record<string, string> }
  | { type: 'toggle_pause' }
  | { type: 'force_end_writing' }
  | { type: 'vote_answer'; categoryId: string; targetPlayerId: string; accept: boolean }
  | { type: 'host_override_answer'; categoryId: string; targetPlayerId: string; accept: boolean }
  | { type: 'star_best_answer'; categoryId: string; targetPlayerId: string }
  | { type: 'next_review_category' }
  | { type: 'prev_review_category' }
  | { type: 'next_round' }
  | { type: 'reset_scores' }
  | {
      type: 'update_settings';
      patch: Partial<InsanHayawanRules>;
      customCategories?: InsanHayawanCategory[];
    };
