import type { LocalizedText } from '../../types/platform.js';

export type SetShape = 'oval' | 'squiggle' | 'diamond';
export type SetColor = 'red' | 'green' | 'purple';
export type SetCount = 1 | 2 | 3;
export type SetShading = 'solid' | 'striped' | 'open';

export interface SetCard {
  id: string;
  shape: SetShape;
  color: SetColor;
  count: SetCount;
  shading: SetShading;
}

export type SetWinCondition = 'deck_empty' | 'target_score';
export type SetPenaltyMode = 'minus1_freeze' | 'minus1' | 'freeze_only' | 'none';

export interface SetRules {
  winCondition: SetWinCondition;
  targetScore: number;
  totalRounds: number;
  wrongSetPenalty: SetPenaltyMode;
  allowNegativeScore: boolean;
  trainingHints: boolean;
  autoDealWhenNoSet: boolean;
}

export interface SetPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  score: number;
  roundScore: number;
  setsFound: number;
  mistakes: number;
  frozenUntil: number;
}

export interface SetHistoryEntry {
  id: string;
  round: number;
  playerId: string;
  playerName: string;
  teamIndex: number;
  cards: [SetCard, SetCard, SetCard];
  timestamp: number;
}

export interface SetNotification {
  id: string;
  type: 'valid' | 'invalid' | 'add_three' | 'hint' | 'round_end';
  playerId?: string;
  message: LocalizedText;
  timestamp: number;
}

export type SetPhase = 'playing' | 'round_over' | 'match_over';

export interface SetState {
  modeId: string;
  teamCount: number;
  rules: SetRules;
  players: SetPlayer[];
  deck: SetCard[];
  board: SetCard[];
  round: number;
  totalRounds: number;
  phase: SetPhase;
  roundWinnerIds: string[];
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
  recentSets: SetHistoryEntry[];
  hintCardIds: string[];
  lastNotification: SetNotification | null;
  startedAt: number;
  seed: number;
}

export type SetAction =
  | {
      type: 'claim_set';
      cardIds: [string, string, string];
      claimedByPlayerId?: string;
    }
  | { type: 'add_three' }
  | { type: 'request_hint' }
  | { type: 'next_round' };
