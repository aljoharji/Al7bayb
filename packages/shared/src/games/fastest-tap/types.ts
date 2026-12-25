export type FastestTapGridSize = '4x4' | '5x5';
export type FastestTapNumberPool = 'wide_random' | 'sequential';
export type FastestTapWinCondition = 'all_numbers' | 'target_score';
export type FastestTapPenalty = 'freeze' | 'deduct' | 'none';

export interface FastestTapRules {
  gridSize: FastestTapGridSize;
  numberPool: FastestTapNumberPool;
  winCondition: FastestTapWinCondition;
  targetScore: number;
  wrongTapPenalty: FastestTapPenalty;
}

export interface FastestTapPlayer {
  id: string;
  name: string;
  avatar: string;
  color: string;
  seatIndex: number;
  teamIndex: number;
  board: number[];
  score: number;
  wrongTaps: number;
  frozenUntil: number;
}

export interface FastestTapRoundWinner {
  seatIndex: number;
  number: number;
  roundNumber: number;
}

export type FastestTapPhase = 'playing' | 'paused' | 'finished';

export interface FastestTapState {
  gameId: 'fastest-tap';
  modeId: string;
  rules: FastestTapRules;
  phase: FastestTapPhase;
  gridRows: number;
  numberPool: number[];
  targetQueue: number[];
  currentTarget: number | null;
  roundNumber: number;
  totalRounds: number;
  /** Maps a found number to the seatIndex of the player who won it */
  foundBy: Record<number, number>;
  lastRoundWinner: FastestTapRoundWinner | null;
  players: FastestTapPlayer[];
  winnerSeats: number[];
  winnerTeamIndex: number | null;
  seed: number;
}

export type FastestTapAction =
  | { type: 'tap_number'; number: number; playerId?: string; now?: number }
  | { type: 'toggle_pause' }
  | { type: 'reset_scores'; seed?: number }
  | { type: 'new_match'; seed?: number }
  | { type: 'update_player_color'; seatIndex: number; color: string }
  | { type: 'update_settings'; rules: Partial<FastestTapRules>; seed?: number };
