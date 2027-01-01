import type { LocalizedText } from '../../types/platform.js';

export type ThreeInFiveCategory =
  | 'animals'
  | 'food'
  | 'places'
  | 'sports'
  | 'tech'
  | 'jobs'
  | 'colors'
  | 'entertainment'
  | 'daily'
  | 'custom';

export type ThreeInFivePhase = 'ready' | 'counting' | 'judging' | 'finished';

export interface ThreeInFiveQuestion {
  id: string;
  category: ThreeInFiveCategory;
  text: string;
  isCustom?: boolean;
}

export interface ThreeInFiveRules {
  cat_animals: boolean;
  cat_food: boolean;
  cat_places: boolean;
  cat_sports: boolean;
  cat_tech: boolean;
  cat_jobs: boolean;
  cat_colors: boolean;
  cat_entertainment: boolean;
  cat_daily: boolean;
  customOnly: boolean;
  customPrompts: string[];
  allowUndo: boolean;
}

export interface ThreeInFivePlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  color: string;
  status: 'alive' | 'eliminated';
  survivedCount: number;
  eliminatedAtTurn: number | null;
}

export interface ThreeInFiveTurnRecord {
  turnNumber: number;
  playerId: string;
  playerName: string;
  question: ThreeInFiveQuestion;
  survived: boolean;
}

export interface ThreeInFiveState {
  phase: ThreeInFivePhase;
  modeId: string;
  rules: ThreeInFiveRules;
  players: ThreeInFivePlayer[];
  activePlayerId: string;
  turnNumber: number;
  currentQuestion: ThreeInFiveQuestion;
  usedQuestionIds: string[];
  questionDeck: ThreeInFiveQuestion[];
  countingEndsAt: number;
  timerStoppedAt: number;
  history: ThreeInFiveTurnRecord[];
  winnerPlayerIds: string[];
  statusMessage: LocalizedText;
  seed: number;
}

export type ThreeInFiveAction =
  | { type: 'start_timer' }
  | { type: 'stop_timer' }
  | { type: 'go_to_judging' }
  | { type: 'judge_turn'; survived: boolean }
  | { type: 'skip_question' }
  | { type: 'add_custom_prompts'; prompts: string[] };
