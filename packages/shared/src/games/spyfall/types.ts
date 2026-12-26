import type { LocalizedText } from '../../types/platform.js';

export type SpyfallCategoryId =
  | 'places'
  | 'jobs'
  | 'food'
  | 'movies'
  | 'animals'
  | 'countries'
  | 'sports'
  | 'general'
  | 'custom';

export type SpyfallImposterCountRule = 'auto' | '1' | '2';
export type SpyfallGuessMode = 'choices' | 'text';
export type SpyfallTimerExpireRule = 'start_voting' | 'imposter_wins';

export interface SpyfallRules {
  imposterCount: SpyfallImposterCountRule;
  roundMinutes: string; // '3' | '5' | '8' | '10'
  category: 'all' | SpyfallCategoryId;
  showCategoryToImposter: boolean;
  guessMode: SpyfallGuessMode;
  questionTurnTracker: boolean;
  onTimerExpire: SpyfallTimerExpireRule;
  allowCustomWords: boolean;
}

export interface SpyfallWordEntry {
  id: string;
  category: Exclude<SpyfallCategoryId, 'custom'>;
  word: LocalizedText;
}

export interface SpyfallPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  eliminated: boolean;
  readyForDiscussion: boolean;
}

export type SpyfallPhase = 'reveal' | 'discussion' | 'voting' | 'imposter_guess' | 'finished';

export type SpyfallWinReason =
  | 'imposter_caught'
  | 'imposter_guessed_word'
  | 'innocent_voted_out'
  | 'timer_expired'
  | 'tie_vote_imposter_wins'
  | 'imposter_parity';

export interface SpyfallVoteSummary {
  round: number;
  votes: Record<string, string>; // voterId -> targetId
  accusedId: string | null;
  wasTie: boolean;
}

export interface SpyfallState {
  phase: SpyfallPhase;
  players: SpyfallPlayer[];
  rules: SpyfallRules;
  roundNumber: number;
  categoryId: SpyfallCategoryId;
  categoryLabel: LocalizedText;
  secretWord: LocalizedText;
  guessChoices: LocalizedText[];
  imposterIds: string[];
  eliminatedImposterIds: string[];
  // Local reveal tracking
  localRevealIndex: number;
  // Discussion timer
  discussionDurationSec: number;
  discussionEndsAt: number | null;
  discussionRemainingMs: number | null; // preserved if paused for voting and resumed
  // Question turn tracker
  askerIndex: number;
  targetIndex: number;
  // Voting state
  voteRound: number;
  votes: Record<string, string>;
  localVoteIndex: number;
  lastVoteSummary: SpyfallVoteSummary | null;
  // Imposter guess state
  guessingImposterId: string | null;
  imposterGuessText: string | null;
  imposterGuessCorrect: boolean | null;
  // Result
  winnerRole: 'civilians' | 'imposter' | null;
  winReason: SpyfallWinReason | null;
  winnerPlayerIds: string[];
  // Custom words pool passed into the match/round
  customWords: LocalizedText[];
}

export interface SanitizedSpyfallState {
  phase: SpyfallPhase;
  players: SpyfallPlayer[];
  rules: SpyfallRules;
  roundNumber: number;
  categoryId: SpyfallCategoryId;
  categoryLabel: LocalizedText | null;
  secretWord: LocalizedText | null;
  viewerRole: 'imposter' | 'civilian' | null;
  guessChoices: LocalizedText[];
  imposterIds: string[];
  eliminatedImposterIds: string[];
  localRevealIndex: number;
  discussionDurationSec: number;
  discussionEndsAt: number | null;
  discussionRemainingMs: number | null;
  askerIndex: number;
  targetIndex: number;
  voteRound: number;
  votedPlayerIds: string[];
  votes: Record<string, string> | null;
  localVoteIndex: number;
  lastVoteSummary: SpyfallVoteSummary | null;
  guessingImposterId: string | null;
  imposterGuessText: string | null;
  imposterGuessCorrect: boolean | null;
  winnerRole: 'civilians' | 'imposter' | null;
  winReason: SpyfallWinReason | null;
  winnerPlayerIds: string[];
  customWordsCount: number;
}

export type SpyfallAction =
  | { type: 'next_local_reveal' }
  | { type: 'ready_for_discussion' }
  | { type: 'start_discussion' }
  | { type: 'next_question_turn' }
  | { type: 'extend_timer'; extraSeconds?: number }
  | { type: 'start_voting' }
  | { type: 'timeout_discussion' }
  | { type: 'cast_vote'; targetId: string }
  | { type: 'submit_imposter_guess'; guess: string }
  | { type: 'set_custom_words'; words: string[]; startImmediately?: boolean }
  | { type: 'new_round'; category?: 'all' | SpyfallCategoryId; customWords?: string[] };
