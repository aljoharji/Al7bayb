export type BlackHoleOrderMode = 'sequential' | 'free';
export type BlackHoleWinCondition = 'highest' | 'lowest';

export interface BlackHoleRules {
  orderMode: BlackHoleOrderMode;
  winCondition: BlackHoleWinCondition;
  confirmPlacement: boolean;
  turnTimerSeconds: number;
  allowUndo: boolean;
}

export interface BlackHoleCell {
  index: number;
  row: number;
  col: number;
  ownerSeat: number | null;
  value: number | null;
}

export interface BlackHolePlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  color: string;
  remainingNumbers: number[];
  score: number;
  adjacentNumbers: number[];
}

export interface BlackHoleMove {
  seatIndex: number;
  cellIndex: number;
  value: number;
}

export interface BlackHoleState {
  gameId: 'black-hole';
  modeId: string;
  teamCount: number;
  rules: BlackHoleRules;
  players: BlackHolePlayer[];
  board: BlackHoleCell[];
  currentTurnSeat: number;
  turnNumber: number;
  phase: 'playing' | 'finished';
  blackHoleIndex: number | null;
  adjacentCellIndices: number[];
  winnerSeats: number[];
  winnerTeamIndex: number | null;
  isDraw: boolean;
  lastMove: BlackHoleMove | null;
}

export type BlackHoleAction = {
  type: 'place_number';
  cellIndex: number;
  value?: number;
};
