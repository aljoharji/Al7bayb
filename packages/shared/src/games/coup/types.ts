import type { LocalizedText } from '../../types/platform.js';

export type CoupRole =
  | 'duke'
  | 'assassin'
  | 'captain'
  | 'ambassador'
  | 'contessa'
  | 'inquisitor';

export type CoupPhase =
  | 'choose_action'
  | 'awaiting_challenge'
  | 'awaiting_block'
  | 'awaiting_block_challenge'
  | 'choose_loss'
  | 'ambassador_exchange'
  | 'inquisitor_exchange'
  | 'inquisitor_examine_choose'
  | 'inquisitor_examine_decide'
  | 'finished';

export type CoupActionKind =
  | 'income_1'
  | 'income_2'
  | 'coup'
  | 'tax'
  | 'assassinate'
  | 'steal'
  | 'exchange'
  | 'inquisitor_exchange'
  | 'inquisitor_examine';

export interface CoupCard {
  id: string;
  role: CoupRole;
  revealed: boolean;
}

export interface CoupPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  coins: number;
  cards: CoupCard[];
  eliminated: boolean;
}

export interface CoupPendingAction {
  kind: CoupActionKind;
  actorId: string;
  targetId?: string;
  claimedRole?: CoupRole;
  costPaid: number;
  respondedPlayerIds: string[];
  blockerId?: string;
  blockClaimedRole?: CoupRole;
}

export interface CoupPendingLoss {
  playerId: string;
  chooserId: string; // usually same as playerId, or assassinId if assassinChoosesVictimCard
  reason: 'coup' | 'assassinate' | 'challenge_failed';
  count: number; // 1 normally, or 2 if target challenged assassin and lost
  nextStep:
    | { type: 'next_turn' }
    | { type: 'resolve_action'; action: CoupPendingAction }
    | { type: 'open_block'; action: CoupPendingAction };
}

export interface CoupLogEntry {
  id: string;
  turnNumber: number;
  message: LocalizedText;
  tone: 'neutral' | 'action' | 'challenge' | 'block' | 'loss' | 'win';
}

export interface CoupRules {
  reactionTimerSeconds: number; // 0 = no timer, 10, 15, 20, 30
  turnTimerSeconds: number; // 0 = off, 30, 45, 60, 90
  assassinChoosesVictimCard: boolean;
  allowUndo: boolean;
}

export interface CoupState {
  modeId: string;
  rules: CoupRules;
  players: CoupPlayer[];
  deck: CoupRole[];
  turnOrder: string[];
  currentTurnIndex: number;
  turnNumber: number;
  phase: CoupPhase;
  pendingAction: CoupPendingAction | null;
  pendingLoss: CoupPendingLoss | null;
  exchangePool: CoupCard[] | null;
  exchangeKeepCount: number;
  examinedCard: { targetId: string; cardIndex: number; role: CoupRole } | null;
  winnerPlayerId: string | null;
  logs: CoupLogEntry[];
  rngSeed: number;
  kills: Record<string, number>;
  burns: Record<string, number>;
}

export type CoupClientAction =
  | { type: 'declare_action'; kind: CoupActionKind; targetId?: string }
  | { type: 'accept' }
  | { type: 'challenge' }
  | { type: 'block'; role: CoupRole }
  | { type: 'choose_loss'; cardIndex: number }
  | { type: 'confirm_exchange'; keepCardIds: string[] }
  | { type: 'examine_choose_card'; cardIndex: number }
  | { type: 'examine_decide'; forceSwap: boolean };
