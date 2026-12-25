import type { LocalizedText } from '../../types/platform.js';

export type QuoridorGridSize = 7 | 9 | 11;
export type QuoridorGoalEdge = 'top' | 'bottom' | 'left' | 'right';
export type QuoridorWallOrientation = 'H' | 'V';

export interface QuoridorWall {
  row: number; // 0 .. gridSize - 2
  col: number; // 0 .. gridSize - 2
  orientation: QuoridorWallOrientation;
  ownerSeat: number;
}

export interface QuoridorPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  color: string;
  row: number;
  col: number;
  goalEdge: QuoridorGoalEdge;
  wallsRemaining: number;
  finished: boolean;
}

export interface QuoridorRules {
  gridSize: QuoridorGridSize;
  wallsPerPlayer: 'standard' | 6 | 8 | 10 | 12;
  allowDiagonalJump: boolean;
  teamWinCondition: 'first' | 'all';
  confirmMoveOrWall: boolean;
  turnTimerSeconds: number;
  allowUndo: boolean;
}

export interface QuoridorLastAction {
  type: 'move' | 'wall';
  seatIndex: number;
  row: number;
  col: number;
  orientation?: QuoridorWallOrientation;
}

export interface QuoridorState {
  modeId: string;
  teamCount: number;
  gridSize: QuoridorGridSize;
  rules: QuoridorRules;
  phase: 'playing' | 'finished';
  players: QuoridorPlayer[];
  walls: QuoridorWall[];
  currentTurnSeat: number;
  turnNumber: number;
  winnerSeats: number[];
  winnerTeamIndex: number | null;
  lastAction: QuoridorLastAction | null;
  actionLog: LocalizedText[];
}

export type QuoridorAction =
  | { type: 'move_pawn'; row: number; col: number }
  | { type: 'place_wall'; row: number; col: number; orientation: QuoridorWallOrientation };
