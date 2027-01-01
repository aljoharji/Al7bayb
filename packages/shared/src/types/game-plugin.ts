import type { LocalizedText } from './platform.js';

export type GameStatus = 'playable' | 'coming_soon';

export interface GameModeOption {
  id: string;
  label: LocalizedText;
  description: LocalizedText;
  playerCount: number;
  teamCount: number; // 0 for free-for-all, >0 for teams
  seatTeams: number[]; // maps seatIndex -> teamIndex (0..teamCount-1), or individual index for FFA
}

export type RuleFieldType = 'boolean' | 'select' | 'number' | 'text';

export interface RuleSelectChoice {
  value: string | number;
  label: LocalizedText;
}

export interface RuleFieldSchema {
  key: string;
  type: RuleFieldType;
  label: LocalizedText;
  description: LocalizedText;
  category: LocalizedText;
  defaultValue: boolean | string | number;
  options?: RuleSelectChoice[];
  min?: number;
  max?: number;
  /** Optional condition: only show when selected mode has teamCount > 0 */
  teamsOnly?: boolean;
  /** Optional condition: only show when another rule field equals a specific value */
  visibleWhen?: { key: string; value: unknown };
}

export interface RulePreset {
  id: string;
  label: LocalizedText;
  description: LocalizedText;
  values: Record<string, boolean | string | number>;
}

export interface GameCardMeta {
  id: string;
  status: GameStatus;
  onlineOnly?: boolean;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  minPlayers: number;
  maxPlayers: number;
  estimatedMinutes: string;
  accentToken: string; // subtle muted accent key
  iconKey: 'jackaroo' | 'lines-and-boxes' | 'baloot' | 'uno' | 'ludo' | 'spyfall' | 'raht_feiha' | 'knight-chase' | 'quoridor' | 'paper-soccer' | 'black-hole' | 'fastest-tap' | 'number-race' | 'beach-towels' | 'double-bingo' | 'guess-who' | 'pengoloo' | 'shape-hunt' | 'al-talmeeh' | 'cockroach-poker' | 'coup' | 'insan-hayawan' | 'set' | 'speed-cups' | 'family-feud' | 'kalimat-al-sir' | 'osloub-sah' | 'khammen-al-jawab' | 'thirty-seconds' | 'dixit' | 'three-in-five';
  tags: LocalizedText[];
}

export interface GameMatchSummary {
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
  playerKills: Record<string, number>;
  playerBurns: Record<string, number>;
}

export interface GamePlugin<TState = unknown, TAction = unknown, TRules = Record<string, unknown>> {
  meta: GameCardMeta;
  modes: GameModeOption[];
  defaultModeId: string;
  rulesSchema: RuleFieldSchema[];
  presets: RulePreset[];
  getDefaultRules(): TRules;
  normalizeRules(raw: Record<string, unknown>): TRules;
  createInitialState(params: {
    modeId: string;
    rules: TRules;
    players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
    seed?: number;
  }): TState;
  applyAction(state: TState, playerId: string, action: TAction): {
    state: TState;
    events: GameEngineEvent[];
    error?: LocalizedText;
  };
  sanitizeStateForPlayer(state: TState, viewerPlayerId: string | null): unknown;
  getCurrentTurnPlayerId(state: TState): string | null;
  getTurnTimerSeconds(rules: TRules, state?: TState): number;
  onTurnTimeout?(state: TState): { state: TState; events: GameEngineEvent[] };
  getMatchSummary(state: TState): GameMatchSummary | null;
}

export interface GameEngineEvent {
  type: 'move' | 'spawn' | 'eat' | 'swap' | 'burn' | 'force_burn' | 'exchange' | 'deal' | 'safe' | 'win' | 'undo';
  actorId?: string;
  targetId?: string;
  message: LocalizedText;
}
