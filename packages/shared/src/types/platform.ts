export type Language = 'ar' | 'en';

export type ThemeId = 'majlis-wood' | 'matte-charcoal' | 'calm-sand' | 'olive-felt';

export interface LocalizedText {
  ar: string;
  en: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  avatar: string;
}

export interface RoomPlayer {
  id: string;
  name: string;
  avatar: string;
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
