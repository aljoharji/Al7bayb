export type ShapeType = 'circle' | 'triangle' | 'star' | 'diamond' | 'hexagon' | 'heart';

export type TileColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple' | 'orange';

export type ShapeHuntBoardSize = '6x6' | '8x6' | '8x8';

export type ShapeHuntPlayStyle = 'race' | 'turn_based';

export interface ShapeHuntRules {
  boardSize: ShapeHuntBoardSize;
  totalRounds: number;
  playStyle: ShapeHuntPlayStyle;
  autoRoll: boolean;
}

export interface ShapeHuntCell {
  index: number;
  row: number;
  col: number;
  shape: ShapeType;
  color: TileColor;
  number: number; // 1..6
}

export interface ShapeHuntDiceResult {
  shape: ShapeType;
  color: TileColor;
  number: number;
}

export interface ShapeHuntPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  color: string;
  coins: number;
  wrongTaps: number;
  frozenUntil: number; // epoch ms
  pawnCellIndex: number | null;
}

export interface ShapeHuntRoundWin {
  roundNumber: number;
  seatIndex: number;
  playerId: string;
  cellIndex: number;
  dice: ShapeHuntDiceResult;
}

export type ShapeHuntPhase = 'waiting_roll' | 'searching' | 'claiming_local' | 'finished';

export interface ShapeHuntState {
  gameId: 'shape-hunt';
  modeId: string;
  rules: ShapeHuntRules;
  phase: ShapeHuntPhase;
  rows: number;
  cols: number;
  board: ShapeHuntCell[];
  players: ShapeHuntPlayer[];
  roundNumber: number; // 1-based current/next round
  currentTurnSeat: number; // seatIndex of roller (or active player in turn_based)
  dice: ShapeHuntDiceResult | null;
  pendingClaimCellIndex: number | null;
  sharedFrozenUntil: number; // epoch ms for local shared wrong-tap freeze
  lastRoundWinner: ShapeHuntRoundWin | null;
  winnerSeats: number[];
  winnerTeamIndex: number | null;
  seed: number;
  rollCount: number;
}

export type ShapeHuntAction =
  | { type: 'roll_dice'; playerId?: string }
  | { type: 'tap_cell'; cellIndex: number; playerId?: string; isLocalShared?: boolean }
  | { type: 'claim_local_win'; seatIndex: number }
  | { type: 'toggle_auto_roll'; enabled?: boolean }
  | { type: 'reset_scores' };
