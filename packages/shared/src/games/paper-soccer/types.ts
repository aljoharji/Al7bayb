export type PaperSoccerBoardSize = '8x10' | '10x12' | '12x14';

export interface PaperSoccerRules {
  boardSize: PaperSoccerBoardSize;
  bounceOnWall: boolean;
  bounceOnCross: boolean;
  showHintsByDefault: boolean;
  turnTimerSeconds: number;
  allowUndo: boolean;
}

export interface GridPoint {
  x: number;
  y: number;
}

export interface PaperSoccerSegment {
  from: GridPoint;
  to: GridPoint;
  key: string;
  teamIndex: number;
  seatIndex: number;
  moveNumber: number;
}

export interface PaperSoccerPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number; // 0 = Top (attacks Bottom), 1 = Bottom (attacks Top)
  color: string; // resolved hex color
}

export type PaperSoccerPhase = 'playing' | 'finished';
export type PaperSoccerWinReason = 'goal' | 'trapped' | null;

export interface PaperSoccerState {
  gameId: 'paper-soccer';
  modeId: string;
  rules: PaperSoccerRules;
  cols: number;
  rows: number;
  teamCount: number;
  teamColors: [string, string]; // [Team 0 hex, Team 1 hex]
  players: PaperSoccerPlayer[];
  currentTurnSeat: number;
  ball: GridPoint;
  segments: PaperSoccerSegment[];
  visitedNodes: string[]; // "x,y" keys
  hasBonusMove: boolean;
  bonusReason: 'node' | 'cross' | 'wall' | null;
  turnNumber: number;
  moveCount: number;
  phase: PaperSoccerPhase;
  winnerTeamIndex: number | null;
  winnerSeats: number[];
  winReason: PaperSoccerWinReason;
  lastMove: PaperSoccerSegment | null;
}

export type PaperSoccerAction = {
  type: 'move';
  to: GridPoint;
};
