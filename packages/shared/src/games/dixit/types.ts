import type { LocalizedText } from '../../types/platform.js';

export type DixitPackId = 'dreams' | 'eastern' | 'forest' | 'time';

export type DixitPhase = 'clue' | 'submit' | 'vote' | 'reveal' | 'finished';

export type DixitClueMode = 'text' | 'voice_live' | 'audio';

export interface DixitCardDef {
  id: string;
  packId: DixitPackId | 'custom';
  imagePath: string; // relative to BASE_URL (e.g. 'cards/dixit/card_01.webp') or data URL / http URL for custom
  title: LocalizedText;
  isCustom?: boolean;
  addedByName?: string;
}

export interface DixitRules {
  targetScore: number; // default 30
  packSelection: string; // 'all' | 'dreams_eastern' | 'forest_time' | DixitPackId
  turnTimerSeconds: number; // 0 = no timer, or 45/60/90/120
  allowVoiceClue: boolean;
}

export interface DixitPlayerState {
  id: string;
  name: string;
  avatar: string;
  color?: string;
  seatIndex: number;
  score: number;
  previousScore: number;
  hand: string[]; // card IDs (sanitized for other players)
  handCount: number;
}

export interface DixitTableCard {
  slotNumber: number; // 1..N
  cardId: string;
  ownerId: string; // hidden during 'vote' unless viewer is owner
  isStoryteller: boolean;
  voters: string[]; // populated during 'reveal' / 'finished'
  isOwnCard?: boolean; // populated per-viewer in sanitizeStateForPlayer
}

export interface DixitRoundScoreEntry {
  playerId: string;
  basePoints: number;
  decoyBonus: number;
  totalGained: number;
  guessedCorrectly: boolean;
  reason: LocalizedText;
}

export interface DixitRoundResult {
  round: number;
  storytellerId: string;
  storytellerCardId: string;
  clueText: string;
  clueMode: DixitClueMode;
  clueAudioDataUrl?: string;
  outcome: 'all_guessed' | 'none_guessed' | 'some_guessed';
  entries: DixitRoundScoreEntry[];
}

export interface DixitState {
  modeId: string;
  rules: DixitRules;
  phase: DixitPhase;
  round: number;
  seed: number;
  players: DixitPlayerState[];
  storytellerIndex: number;
  handSize: number; // 7 for 3 players, 6 for 4-6 players
  requiredSubmissions: number; // 2 for 3 players, 1 for 4-6 players
  deck: string[]; // card IDs remaining in draw pile
  discardPile: string[];
  cardCatalog: Record<string, DixitCardDef>;
  customCards: DixitCardDef[];
  customPackMode: 'append' | 'only';
  // Current round state
  clueText: string;
  clueMode: DixitClueMode;
  clueAudioDataUrl?: string;
  storytellerCardId: string | null;
  submissions: Record<string, string[]>; // playerId -> cardId[]
  submittedPlayerIds: string[];
  tableCards: DixitTableCard[];
  votes: Record<string, number>; // playerId -> slotNumber
  votedPlayerIds: string[];
  readyForNextRound: string[];
  lastRoundResult: DixitRoundResult | null;
  winnerPlayerIds: string[];
  endReason: 'target_reached' | 'deck_exhausted' | null;
}

export type DixitAction =
  | {
      type: 'submit_clue';
      cardId: string;
      clueText: string;
      clueMode?: DixitClueMode;
      clueAudioDataUrl?: string;
    }
  | {
      type: 'submit_cards';
      cardIds: string[];
    }
  | {
      type: 'cast_vote';
      slotNumber: number;
    }
  | {
      type: 'ready_next_round';
    }
  | {
      type: 'force_next_round';
    }
  | {
      type: 'update_custom_pack';
      cards: Array<{ id: string; title: string; imageDataUrl: string }>;
      mode: 'append' | 'only';
    };
