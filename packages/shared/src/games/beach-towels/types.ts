export type TowelOrientation = 'vertical' | 'horizontal';

export type DirectionMode = 'fixed' | 'rotate_round' | 'free_choice';

export interface BeachTowelsRules {
  gridSize: number;
  directionMode: DirectionMode;
  confirmPlacement: boolean;
  turnTimerSeconds: number;
  allowUndo: boolean;
}

export interface BeachTowelsPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  color?: string;
  initialDirection: TowelOrientation | null;
  currentDirection: TowelOrientation | null;
  eliminated: boolean;
  eliminatedAtTurn: number | null;
  towelsPlaced: number;
}

export interface PlacedTowel {
  id: number;
  playerId: string;
  seatIndex: number;
  color?: string;
  orientation: TowelOrientation;
  /** Flat cell indices sorted ascending: [top, bottom] or [left, right] */
  cells: [number, number];
  turnNumber: number;
}

export type BeachTowelsPhase = 'choosing_directions' | 'playing' | 'finished';

export interface BeachTowelsState {
  gameId: 'beach-towels';
  modeId: string;
  phase: BeachTowelsPhase;
  rules: BeachTowelsRules;
  players: BeachTowelsPlayer[];
  /** Length gridSize * gridSize; each entry is PlacedTowel.id or null */
  board: (number | null)[];
  towels: PlacedTowel[];
  lastTowelId: number | null;
  currentTurnSeat: number;
  roundNumber: number;
  turnNumber: number;
  winnerIds: string[];
  /** Player IDs in the order they were eliminated */
  eliminatedOrder: string[];
}

export type BeachTowelsAction =
  | { type: 'choose_direction'; orientation: TowelOrientation }
  | { type: 'place_towel'; row: number; col: number };
