export type DoubleBingoColorPair = 'blue_red' | 'emerald_amber' | 'purple_orange' | 'cyan_pink';
export type DoubleBingoPrivacyMode = 'curtain' | 'manual';

export interface DoubleBingoRules {
  winningLines: 1 | 2 | 3 | 5;
  colorPair: DoubleBingoColorPair;
  privacyMode: DoubleBingoPrivacyMode;
  turnTimerSeconds: number;
  allowUndo: boolean;
}

export interface BingoLine {
  id: string;
  kind: 'row' | 'col' | 'diag';
  indices: [number, number, number, number, number];
}

export interface DoubleBingoPlayerState {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  color: string;
  board: number[] | null; // 25 numbers (1..25), null when hidden from opponent
  completedLines: BingoLine[];
  hasPickedOnce: boolean;
  boardLocked: boolean;
}

export interface DoubleBingoLastPick {
  number: number;
  byPlayerId: string;
  bySeat: 0 | 1;
}

export interface DoubleBingoState {
  phase: 'playing' | 'finished';
  rules: DoubleBingoRules;
  players: [DoubleBingoPlayerState, DoubleBingoPlayerState];
  currentTurnSeat: 0 | 1;
  turnNumber: number;
  pickedNumbers: number[];
  lastPick: DoubleBingoLastPick | null;
  winnerSeat: 0 | 1 | null;
  winnerPlayerIds: string[];
  isDraw: boolean;
  firstBingoAnnouncedSeats: number[];
}

export type DoubleBingoAction =
  | { type: 'reshuffle_board' }
  | { type: 'confirm_board' }
  | { type: 'pick_number'; number: number };
