import type { LocalizedText } from '../../types/platform.js';

export type SpeedCupsColor = 'red' | 'blue' | 'yellow' | 'green' | 'black';

export const SPEED_CUPS_COLORS: readonly SpeedCupsColor[] = [
  'red',
  'blue',
  'yellow',
  'green',
  'black',
];

export type SpeedCupsPatternType = 'horizontal' | 'vertical' | 'cluster';

export interface SpeedCupsSlotPos {
  /** Normalized X coordinate (0-100) within the card/tray canvas */
  x: number;
  /** Normalized Y coordinate (0-100) within the card/tray canvas */
  y: number;
}

export type SpeedCupsCardTheme =
  | 'row'
  | 'tower'
  | 'house'
  | 'tree'
  | 'pen'
  | 'cup'
  | 'rocket'
  | 'boat'
  | 'flower'
  | 'crown'
  | 'traffic'
  | 'snowman'
  | 'train'
  | 'butterfly'
  | 'bridge'
  | 'castle'
  | 'pyramid'
  | 'cactus'
  | 'lamp'
  | 'fish';

export interface SpeedCupsCard {
  id: string;
  type: SpeedCupsPatternType;
  theme: SpeedCupsCardTheme;
  title: LocalizedText;
  /** 5 spatial slot positions (0..4) */
  slots: SpeedCupsSlotPos[];
  /** 5 colors corresponding to slots[0..4] */
  solution: SpeedCupsColor[];
}

export type SpeedCupsWinCondition = 'fixed_rounds' | 'target_score';
export type SpeedCupsWrongPenalty = 'exclude' | 'freeze';
export type SpeedCupsCardFilter = 'all' | 'classic_hv';

export interface SpeedCupsRules {
  winCondition: SpeedCupsWinCondition;
  roundCount: number;
  targetScore: number;
  wrongBellPenalty: SpeedCupsWrongPenalty;
  freezeSeconds: number;
  roundTimeLimit: number;
  cardFilter: SpeedCupsCardFilter;
}

export interface SpeedCupsPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  color?: string;
  score: number;
  wrongAttempts: number;
  excludedThisRound: boolean;
  frozenUntil: number;
  currentTray: Array<SpeedCupsColor | null>;
  lastBuzzAt: number | null;
}

export interface SpeedCupsRoundLogEntry {
  roundNumber: number;
  cardId: string;
  cardTitle: LocalizedText;
  cardType: SpeedCupsPatternType;
  winnerId: string | null;
  winnerName: string | null;
  reason: 'won' | 'all_excluded' | 'timeout';
  wrongBuzzCount: number;
}

export interface SpeedCupsBellEvent {
  playerId: string;
  playerName: string;
  correct: boolean;
  at: number;
}

export type SpeedCupsPhase = 'playing' | 'round_reveal' | 'finished';

export interface SpeedCupsState {
  phase: SpeedCupsPhase;
  rules: SpeedCupsRules;
  players: SpeedCupsPlayer[];
  roundNumber: number;
  totalRoundsPlanned: number | null;
  deck: SpeedCupsCard[];
  deckCount: number;
  currentCard: SpeedCupsCard;
  roundStartedAt: number;
  roundDeadline: number | null;
  roundWinnerId: string | null;
  revealReason: 'won' | 'all_excluded' | 'timeout' | null;
  lastBellEvent: SpeedCupsBellEvent | null;
  wrongBuzzCountThisRound: number;
  history: SpeedCupsRoundLogEntry[];
  winnerPlayerIds: string[];
  seed: number;
}

export type SpeedCupsAction =
  | { type: 'sync_tray'; tray: Array<SpeedCupsColor | null> }
  | { type: 'buzz'; tray: Array<SpeedCupsColor | null> }
  | { type: 'advance_round' };
