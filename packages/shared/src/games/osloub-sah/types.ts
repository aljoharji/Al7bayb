import type { LocalizedText } from '../../types/platform.js';

export type OsloubSahCategoryId = 'all' | 'weird' | 'history' | 'science' | 'laws' | 'words';
export type OsloubSahQuestionCategory = Exclude<OsloubSahCategoryId, 'all'>;

export type OsloubSahDiscussionMode = 'open' | 'per_player';
export type OsloubSahScoringPreset = 'standard' | 'high_stakes';

export type OsloubSahPhase =
  | 'distribute'   // Local pass-and-play or online secret card check before discussion
  | 'discussion'   // Open debate or per-player pitch turns
  | 'voting'       // Players vote for the answer they believe is true (cannot vote for self)
  | 'reveal'       // Dramatic reveal: votes -> truth + 1-line fact -> points -> round leaderboard
  | 'finished';    // Final podium & match summary

export interface OsloubSahQuestion {
  id: string;
  category: OsloubSahQuestionCategory;
  question: string;
  correctAnswer: string;
  wrongAnswers: string[]; // At least 7 plausible wrong answers
  fact: string;           // 1-line confirmation shown after voting
}

export interface OsloubSahRules {
  category: OsloubSahCategoryId;
  totalRounds: string;            // '3' | '5' | '7' | '10'
  discussionMode: OsloubSahDiscussionMode;
  discussionSeconds: string;      // For 'open': '120' | '180' | '240'; for 'per_player': '20' | '30' | '45' | '60'
  scoringPreset: OsloubSahScoringPreset;
  pointsPerFooled: number;        // Default 100 (or 200 in high_stakes)
  pointsPerCorrectVote: number;   // Default 100 (or 150 in high_stakes)
  pointsPerTruthConvinced: number;// Default 100 (or 150 in high_stakes)
  majorityTruthBonus: number;     // Default 50 (or 100 in high_stakes)
}

export interface OsloubSahPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  score: number;
  fooledTotal: number;
  correctVotesTotal: number;
  truthConvincedTotal: number;
}

export interface OsloubSahRoundAssignment {
  playerId: string;
  answer: string;
  isCorrect: boolean;
}

export interface OsloubSahRoundScoreDelta {
  playerId: string;
  delta: number;
  fooledCount: number;
  votedCorrectly: boolean;
  convincedCount: number;
  majorityBonusAwarded: boolean;
}

export interface OsloubSahRoundState {
  roundNumber: number;
  questionId: string;
  category: OsloubSahQuestionCategory;
  question: string;
  correctAnswer: string;
  fact: string;
  assignments: OsloubSahRoundAssignment[];
  /** Order of playerIds for display and per-player pitch turns */
  speakerOrder: string[];
  /** Index into speakerOrder when discussionMode === 'per_player' */
  currentSpeakerIndex: number;
  /** Players who have confirmed viewing their secret card (used in local & online distribute phase) */
  readyPlayerIds: string[];
  /** Map of voterId -> targetPlayerId (the owner of the answer they voted for) */
  votes: Record<string, string>;
  /** In local mode, tracks which player index in speakerOrder is currently voting */
  localVoterIndex: number;
  /** Computed at transition to 'reveal' */
  roundDeltas: OsloubSahRoundScoreDelta[];
}

export interface OsloubSahState {
  modeId: string;
  rules: OsloubSahRules;
  players: OsloubSahPlayer[];
  phase: OsloubSahPhase;
  currentRound: number;
  totalRounds: number;
  usedQuestionIds: string[];
  round: OsloubSahRoundState;
  winnerIds: string[];
  phaseStartedAt: number;
  turnCount: number;
}

export interface SanitizedOsloubSahAssignment {
  playerId: string;
  answer: string;
  /** Only visible to the owner during distribute/discussion/voting, or to everyone in reveal/finished */
  isCorrect: boolean | null;
}

export interface SanitizedOsloubSahRound {
  roundNumber: number;
  questionId: string;
  category: OsloubSahQuestionCategory;
  question: string;
  /** Hidden until 'reveal' or 'finished' */
  correctAnswer: string | null;
  /** Hidden until 'reveal' or 'finished' */
  fact: string | null;
  assignments: SanitizedOsloubSahAssignment[];
  speakerOrder: string[];
  currentSpeakerIndex: number;
  readyPlayerIds: string[];
  /** During 'voting', only shows who has voted (as boolean map) or viewer's own vote; full map in 'reveal'/'finished' */
  votedPlayerIds: string[];
  myVoteTargetId: string | null;
  votes: Record<string, string> | null;
  localVoterIndex: number;
  roundDeltas: OsloubSahRoundScoreDelta[];
}

export interface SanitizedOsloubSahState {
  modeId: string;
  rules: OsloubSahRules;
  players: OsloubSahPlayer[];
  phase: OsloubSahPhase;
  currentRound: number;
  totalRounds: number;
  round: SanitizedOsloubSahRound;
  winnerIds: string[];
  phaseStartedAt: number;
  turnCount: number;
}

export type OsloubSahAction =
  | { type: 'mark_ready'; playerId?: string }
  | { type: 'start_discussion' }
  | { type: 'next_speaker' }
  | { type: 'start_voting' }
  | { type: 'cast_vote'; targetPlayerId: string; voterId?: string }
  | { type: 'next_round' };

export const OSLOU_CATEGORY_LABELS: Record<OsloubSahCategoryId, LocalizedText> = {
  all: { ar: 'كل التصنيفات (مختلط)', en: 'All Categories (Mixed)' },
  weird: { ar: 'غرائب وعجائب', en: 'Oddities & Weird Facts' },
  history: { ar: 'تاريخ مدهش', en: 'Surprising History' },
  science: { ar: 'علوم وطبيعة', en: 'Science & Nature' },
  laws: { ar: 'قوانين غريبة', en: 'Bizarre Laws' },
  words: { ar: 'معاني كلمات نادرة', en: 'Rare Arabic Words' },
};
