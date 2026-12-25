import type { LocalizedText } from '../../types/platform.js';

export type LinesAndBoxesGridSize = 3 | 4 | 5 | 6;

export interface LinesAndBoxesRules {
  gridSize: LinesAndBoxesGridSize;
  extraTurnOnBox: boolean;
  turnTimerSeconds: 0 | 15 | 30 | 45 | 60;
  allowUndo: boolean;
  confirmLineTap: boolean;
}

export interface LinesAndBoxesPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  score: number;
}

export type EdgeOrientation = 'h' | 'v';

export interface LinesAndBoxesLastMove {
  orientation: EdgeOrientation;
  row: number;
  col: number;
  seatIndex: number;
  boxesClaimed: number[];
}

export interface LinesAndBoxesMoveLogEntry {
  id: string;
  seatIndex: number;
  text: LocalizedText;
}

export interface LinesAndBoxesState {
  gameId: 'lines-and-boxes';
  modeId: string;
  teamCount: number;
  rules: LinesAndBoxesRules;
  gridSize: number;
  players: LinesAndBoxesPlayer[];
  currentTurnSeat: number;
  turnNumber: number;
  phase: 'playing' | 'finished';
  /** Horizontal edges: length = (gridSize + 1) * gridSize. Index = row * gridSize + col */
  hEdges: (number | null)[];
  /** Vertical edges: length = gridSize * (gridSize + 1). Index = row * (gridSize + 1) + col */
  vEdges: (number | null)[];
  /** Boxes: length = gridSize * gridSize. Index = row * gridSize + col */
  boxes: (number | null)[];
  lastMove: LinesAndBoxesLastMove | null;
  winnerSeats: number[];
  winnerTeamIndex: number | null;
  isTie: boolean;
  moveLog: LinesAndBoxesMoveLogEntry[];
}

export type LinesAndBoxesAction = {
  type: 'draw_line';
  orientation: EdgeOrientation;
  row: number;
  col: number;
};
