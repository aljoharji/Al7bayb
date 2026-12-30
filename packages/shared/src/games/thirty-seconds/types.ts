import type { LocalizedText } from '../../types/platform.js';

export type ThirtySecondsCategory =
  | 'geography'
  | 'sports'
  | 'food'
  | 'history'
  | 'culture'
  | 'science'
  | 'daily'
  | 'entertainment';

export type ThirtySecondsPhase =
  | 'bidding'
  | 'challenge'
  | 'round_result'
  | 'finished';

export type ThirtySecondsFfaFailRule = 'host_picks_challenger' | 'others_get_one' | 'no_points';

export interface ThirtySecondsQuestion {
  id: string;
  category: ThirtySecondsCategory;
  text: string;
}

export interface ThirtySecondsRules {
  roundCount: number; // 5 | 7 | 10 | 15
  challengeSeconds: number; // 20 | 30 | 45
  biddingSeconds: number; // 0 | 10 | 15 | 20
  ffaFailRule: ThirtySecondsFfaFailRule;
  cat_geography: boolean;
  cat_sports: boolean;
  cat_food: boolean;
  cat_history: boolean;
  cat_culture: boolean;
  cat_science: boolean;
  cat_daily: boolean;
  cat_entertainment: boolean;
  allowUndo: boolean;
}

export interface ThirtySecondsPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  color: string;
  score: number;
  challengesWon: number;
  challengesFailed: number;
  highestBidWon: number;
}

export interface ThirtySecondsRoundRecord {
  roundNumber: number;
  question: ThirtySecondsQuestion;
  executorId: string;
  challengerId: string | null;
  bidTarget: number;
  counted: number;
  succeeded: boolean;
  pointsAwarded: number;
  awardedToSide: 'executor' | 'challenger' | 'others' | 'none';
  awardedTeamIndex: number | null;
  awardedPlayerIds: string[];
}

export interface ThirtySecondsState {
  phase: ThirtySecondsPhase;
  modeId: string;
  teamCount: number; // 0 = FFA, 2 = 2 teams
  rules: ThirtySecondsRules;
  players: ThirtySecondsPlayer[];
  teamScores: number[];
  roundNumber: number;
  totalRounds: number;
  currentQuestion: ThirtySecondsQuestion;
  usedQuestionIds: string[];
  questionDeck: ThirtySecondsQuestion[];

  // Bidding / host selection state
  selectedBidderId: string | null;
  selectedBidTarget: number;
  selectedChallengerId: string | null;
  biddingEndsAt: number; // epoch ms (0 if no bidding timer)

  // Challenge state
  executorId: string | null;
  challengerId: string | null;
  activeBidTarget: number;
  countedItems: number;
  challengeEndsAt: number; // epoch ms

  // Round result & match history
  lastRoundResult: ThirtySecondsRoundRecord | null;
  history: ThirtySecondsRoundRecord[];
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
  statusMessage: LocalizedText;
  seed: number;
}

export type ThirtySecondsAction =
  | { type: 'select_bidder'; playerId: string }
  | { type: 'set_bid_target'; target: number }
  | { type: 'select_challenger'; playerId: string | null }
  | { type: 'skip_question' }
  | { type: 'start_challenge'; bidderId?: string; bidTarget?: number }
  | { type: 'increment_count'; delta?: number }
  | { type: 'set_count'; count: number }
  | { type: 'resolve_challenge'; succeeded: boolean; challengerId?: string | null }
  | { type: 'next_round' };
