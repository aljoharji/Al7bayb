export type NumberRaceMaxPreset = '25' | '50' | '100' | 'custom';

export interface NumberRaceRules {
  maxNumberPreset: NumberRaceMaxPreset;
  customMaxNumber: number;
  reshuffleEachTurn: boolean;
  rotateNumbers: boolean;
  wrongTapFreeze: boolean;
}

export interface NumberBoardCell {
  value: number;
  /** Visual rotation in degrees (0, 90, 180, 270) when rotateNumbers is enabled */
  rotation: number;
}

export interface NumberRacePlayer {
  id: string;
  name: string;
  avatar: string;
  /** Ink color: Red for seat 0, Blue for seat 1 */
  color: string;
  seatIndex: number;
  teamIndex: number;
  /** Number of X marks filled sequentially (0..60 on a 10x6 grid) */
  xCount: number;
  /** Number of target numbers found by this player */
  numbersFound: number;
  /** Number of wrong taps */
  wrongTaps: number;
  /** Timestamp (ms) until which seeker is frozen after a wrong tap */
  frozenUntil: number;
}

export type NumberRacePhase = 'picking' | 'countdown' | 'racing' | 'paused' | 'finished';

export interface NumberRaceSwapInfo {
  foundBySeat: number;
  number: number;
  turnNumber: number;
  yielded?: boolean;
}

export interface NumberRaceState {
  gameId: 'number-race';
  modeId: string;
  rules: NumberRaceRules;
  phase: NumberRacePhase;
  /** Effective max number (e.g. 25, 50, 100, or customMaxNumber) */
  maxNumber: number;
  /** Scattered number cells */
  numberBoard: NumberBoardCell[];
  /** Numbers already found and crossed out: number -> seatIndex who found it */
  crossedNumbers: Record<number, number>;
  /** Seat index currently searching for the target number */
  seekerSeat: number;
  /** Seat index currently filling X's (and picking the target number before each turn) */
  fillerSeat: number;
  /** Currently chosen target number (null during 'picking') */
  currentTarget: number | null;
  /** Timestamp (ms) when the 3-2-1 countdown ends and racing starts */
  raceStartsAt: number | null;
  /** Turn counter (starts at 1) */
  turnNumber: number;
  /** Last role swap info for banner/effects */
  lastSwap: NumberRaceSwapInfo | null;
  /** Players (always 2) */
  players: NumberRacePlayer[];
  /** Winner seat indices when finished */
  winnerSeats: number[];
  winnerTeamIndex: number | null;
  seed: number;
}

export type NumberRaceAction =
  | { type: 'pick_target'; number: number; playerId?: string; now?: number }
  | { type: 'begin_race'; now?: number }
  | { type: 'tap_number'; number: number; playerId?: string; now?: number }
  | { type: 'mark_x'; cellIndex: number; playerId?: string; now?: number }
  | { type: 'yield_turn'; playerId?: string }
  | { type: 'toggle_pause' }
  | { type: 'new_match'; seed?: number }
  | { type: 'update_settings'; rules: Partial<NumberRaceRules>; seed?: number };
