export type Language = 'ar' | 'en';

export type ThemeId =
  | 'majlis-wood'
  | 'matte-charcoal'
  | 'calm-sand'
  | 'olive-felt'
  | 'neon-cyber'
  | 'deep-night'
  | 'royal-purple'
  | 'soft-daylight'
  | 'ramadan-gold'
  | 'classic-warm';

export type ControlMode = 'host' | 'all';

export interface LocalizedText {
  ar: string;
  en: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  avatar: string;
}

export interface PlayerColorOption {
  id: string;
  hex: string;
  label: LocalizedText;
}

export const PLAYER_COLOR_PALETTE: PlayerColorOption[] = [
  { id: 'red', hex: '#E11D48', label: { ar: 'أحمر', en: 'Red' } },
  { id: 'blue', hex: '#2563EB', label: { ar: 'أزرق', en: 'Blue' } },
  { id: 'emerald', hex: '#059669', label: { ar: 'أخضر', en: 'Emerald' } },
  { id: 'amber', hex: '#D97706', label: { ar: 'كهرماني', en: 'Amber' } },
  { id: 'purple', hex: '#7C3AED', label: { ar: 'بنفسجي', en: 'Purple' } },
  { id: 'cyan', hex: '#0891B2', label: { ar: 'سماوي', en: 'Cyan' } },
  { id: 'pink', hex: '#DB2777', label: { ar: 'وردي', en: 'Pink' } },
  { id: 'slate', hex: '#475569', label: { ar: 'رمادي', en: 'Slate' } },
];

export function getPlayerColorHex(colorId?: string, fallbackIndex = 0): string {
  if (colorId) {
    const found = PLAYER_COLOR_PALETTE.find((c) => c.id === colorId);
    if (found) return found.hex;
    if (colorId.startsWith('#')) return colorId;
  }
  return PLAYER_COLOR_PALETTE[fallbackIndex % PLAYER_COLOR_PALETTE.length].hex;
}

export interface RoomPlayer {
  id: string;
  name: string;
  avatar: string;
  color?: string;
  connected: boolean;
  isHost: boolean;
  seatIndex: number | null; // 0..maxPlayers-1 when seated
  teamIndex: number | null; // computed from mode + seatIndex
  ready: boolean;
}

export interface PlayerSessionStats {
  playerId: string;
  name: string;
  avatar: string;
  gamesPlayed: number;
  wins: number;
  kills: number; // marbles eaten
  burns: number; // cards burned / forced burns
  streak: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  avatar: string;
  text: string;
  timestamp: number;
}

export interface QuickReaction {
  id: string;
  playerId: string;
  playerName: string;
  reactionId: string;
  label: LocalizedText;
  emoji: string;
  timestamp: number;
}

export interface UndoRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  approvals: string[]; // playerIds who approved
  requiredApprovals: number;
  createdAt: number;
}

export type RoomStatus = 'lobby' | 'playing' | 'finished';

export interface RoomSnapshot {
  code: string;
  hostId: string;
  gameId: string;
  modeId: string;
  rules: Record<string, unknown>;
  controlMode?: ControlMode;
  gameControlOverrides?: Record<string, ControlMode>;
  status: RoomStatus;
  players: RoomPlayer[];
  sessionStats: PlayerSessionStats[];
  chat: ChatMessage[];
  undoRequest: UndoRequest | null;
  turnDeadline: number | null; // epoch ms when current turn expires (if timer enabled)
  gameState: unknown | null; // sanitized per-player game state
  createdAt: number;
}

export interface QuickReactionPreset {
  id: string;
  emoji: string;
  label: LocalizedText;
}

export const QUICK_REACTIONS: QuickReactionPreset[] = [
  { id: 'kafo', emoji: '🔥', label: { ar: 'كفو!', en: 'Nice one!' } },
  { id: 'yasater', emoji: '👀', label: { ar: 'يا ساتر', en: 'Whoa!' } },
  { id: 'burn', emoji: '🃏', label: { ar: 'حرق!', en: 'Burned!' } },
  { id: 'four', emoji: '↩️', label: { ar: 'جتك الـ 4', en: 'Back 4!' } },
  { id: 'chill', emoji: '☕', label: { ar: 'على كيفك', en: 'Take it easy' } },
  { id: 'clap', emoji: '👏', label: { ar: 'أحسنت', en: 'Well played' } },
];

export const AVATAR_OPTIONS: string[] = [
  '☕', '🌙', '🌴', '🦅', '🐪', '🎲', '♠️', '🪵', '🧭', '🦁', '♟️', '⭐',
];
