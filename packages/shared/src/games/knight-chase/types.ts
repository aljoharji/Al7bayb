import type { LocalizedText } from '../../types/platform.js';

export type TeammateJumpMode = 'blocked' | 'friendly_fire' | 'swap';

export interface KnightChaseRules {
  gridSize: 6 | 7 | 8 | 9;
  turnTimerSeconds: 0 | 10 | 15 | 20 | 30 | 45;
  bestOfRounds: 1 | 3 | 5;
  showMoveHints: boolean;
  showTrailNumbers: boolean;
  teammateJumpMode: TeammateJumpMode;
  allowTeamOldSquares: boolean;
  allowUndo: boolean;
}

export interface KnightChasePlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  color: string; // colorId from PLAYER_COLOR_PALETTE
  row: number;
  col: number;
  alive: boolean;
  eliminatedReason?: 'caught' | 'trapped' | 'friendly_fire';
  moveCount: number;
  captures: number;
  roundWins: number;
}

export interface CellMark {
  seatIndex: number;
  teamIndex: number;
  color: string;
  stepNumber: number;
}

export interface MoveRecord {
  seatIndex: number;
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  stepNumber: number;
  capturedSeat?: number;
  swappedSeat?: number;
}

export type KnightChasePhase = 'playing' | 'round_over' | 'finished';

export interface KnightChaseState {
  gameId: 'knight-chase';
  modeId: string;
  teamCount: number;
  rules: KnightChaseRules;
  phase: KnightChasePhase;
  roundNumber: number;
  board: (CellMark | null)[][]; // gridSize x gridSize
  players: KnightChasePlayer[];
  teamRoundWins: number[];
  currentTurnSeat: number;
  turnNumber: number;
  lastMove: MoveRecord | null;
  moveHistory: MoveRecord[];
  roundWinnerSeats: number[];
  roundWinnerTeamIndex: number | null;
  roundWinReason: LocalizedText | null;
  winnerSeats: number[];
  winnerTeamIndex: number | null;
}

export type KnightChaseAction =
  | { type: 'move'; row: number; col: number }
  | { type: 'next_round' };
