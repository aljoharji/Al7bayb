export type EggColor = 'red' | 'blue' | 'yellow' | 'green' | 'orange' | 'purple';

export const EGG_COLORS: EggColor[] = ['red', 'blue', 'yellow', 'green', 'orange', 'purple'];

export type StealRule = 'always' | 'late' | 'off';
export type MatchRule = 'flexible' | 'strict';

export interface PengolooRules {
  winTarget: 0 | 4 | 5 | 6; // 0 = play until center ice floe is empty
  stealRule: StealRule;
  matchRule: MatchRule;
  extraTurnOnDouble: boolean;
  revealDurationMs: 1000 | 1500 | 2200;
  turnTimerSeconds: 0 | 20 | 30 | 45 | 60;
  allowUndo: boolean;
}

export interface PenguinPiece {
  id: string; // 'p0' .. 'p11'
  eggColor: EggColor | null; // null when sanitized/hidden on client
  /** 'center' or playerId of the owner */
  location: 'center' | string;
  /** Slot index 0..11 on center board, or order on player board */
  slotIndex: number;
}

export interface PengolooPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  color?: string;
  score: number;
  stealsCount: number;
  extraTurnsCount: number;
}

export type PengolooPhase =
  | 'rolling'
  | 'picking_first'
  | 'picking_second'
  | 'resolving'
  | 'finished';

export interface PengolooResolutionPreview {
  matchedIds: string[];
  mismatchedIds: string[];
  stolenIds: string[];
  extraTurn: boolean;
}

export interface PengolooState {
  gameId: 'pengoloo';
  modeId: string;
  teamCount: number;
  rules: PengolooRules;
  players: PengolooPlayer[];
  penguins: PenguinPiece[];
  currentTurnSeat: number;
  phase: PengolooPhase;
  dice: [EggColor, EggColor] | null;
  picks: string[];
  resolutionPreview: PengolooResolutionPreview | null;
  turnNumber: number;
  winnerIds: string[];
  winnerTeamIndex: number | null;
  lastActionSummary?: {
    ar: string;
    en: string;
  };
}

export type PengolooAction =
  | { type: 'roll_dice' }
  | { type: 'pick_penguin'; penguinId: string }
  | { type: 'resolve_turn' };
