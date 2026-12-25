import type { LocalizedText } from '../../types/platform.js';

export type UnoModeId = '2p_1v1' | '3p_ffa' | '4p_ffa' | '4p_2v2' | '6p_ffa' | '8p_ffa';

export type UnoColor = 'red' | 'yellow' | 'green' | 'blue';
export type UnoCardColor = UnoColor | 'wild';
export type UnoCardKind = 'number' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';

export interface UnoCard {
  id: string;
  color: UnoCardColor;
  kind: UnoCardKind;
  value: number | null; // 0-9 for number cards, null for action/wild cards
}

export type UnoStackingRule = 'none' | 'matching' | 'full';
export type UnoDrawModeRule = 'single' | 'until_playable';
export type UnoWinModeRule = 'single_round' | 'points_200' | 'points_500';
export type UnoTeamWinCondition = 'first_member' | 'both_members';

export interface UnoRules {
  stacking: UnoStackingRule;
  drawMode: UnoDrawModeRule;
  sevenZero: boolean;
  jumpIn: boolean;
  unoCallPenalty: boolean;
  wildFourChallenge: boolean;
  winMode: UnoWinModeRule;
  teamWinCondition: UnoTeamWinCondition;
  turnTimerSeconds: number;
}

export type UnoPhase =
  | 'playing'
  | 'awaiting_swap_target'
  | 'awaiting_wild4_challenge'
  | 'round_over'
  | 'finished';

export interface UnoPlayerState {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  hand: UnoCard[];
  score: number;
  calledUno: boolean;
  unoVulnerable: boolean;
  finishedRound: boolean;
}

export interface UnoSanitizedPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  hand: UnoCard[];
  handCount: number;
  score: number;
  calledUno: boolean;
  unoVulnerable: boolean;
  finishedRound: boolean;
}

export interface UnoWild4ChallengeContext {
  sourceSeat: number;
  challengerSeat: number;
  previousActiveColor: UnoColor;
  sourceHadMatchingColor: boolean;
}

export interface UnoRoundSummary {
  roundNumber: number;
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
  pointsAwarded: number;
}

export interface UnoLogEntry {
  id: string;
  text: LocalizedText;
  timestamp: number;
}

export interface UnoState {
  gameId: 'uno';
  modeId: UnoModeId;
  rules: UnoRules;
  phase: UnoPhase;
  players: UnoPlayerState[];
  teamCount: number;
  currentTurnSeat: number;
  direction: 1 | -1;
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: UnoColor;
  pendingDrawCount: number;
  pendingDrawMinType: 'draw2' | 'wild4' | null;
  drawnCardIdThisTurn: string | null;
  swapActorSeat: number | null;
  wild4Challenge: UnoWild4ChallengeContext | null;
  roundNumber: number;
  lastRoundSummary: UnoRoundSummary | null;
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
  lastActionNote: LocalizedText | null;
  actionLog: UnoLogEntry[];
  seed: number;
}

export interface SanitizedUnoState {
  gameId: 'uno';
  modeId: UnoModeId;
  rules: UnoRules;
  phase: UnoPhase;
  players: UnoSanitizedPlayer[];
  teamCount: number;
  currentTurnSeat: number;
  direction: 1 | -1;
  drawPileCount: number;
  discardPile: UnoCard[];
  topCard: UnoCard | null;
  activeColor: UnoColor;
  pendingDrawCount: number;
  pendingDrawMinType: 'draw2' | 'wild4' | null;
  drawnCardIdThisTurn: string | null;
  swapActorSeat: number | null;
  wild4Challenge: {
    sourceSeat: number;
    challengerSeat: number;
    previousActiveColor: UnoColor;
  } | null;
  roundNumber: number;
  lastRoundSummary: UnoRoundSummary | null;
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
  lastActionNote: LocalizedText | null;
  actionLog: UnoLogEntry[];
}

export type UnoAction =
  | { type: 'play_card'; cardId: string; chosenColor?: UnoColor }
  | { type: 'jump_in'; cardId: string; chosenColor?: UnoColor }
  | { type: 'draw_card' }
  | { type: 'pass_turn' }
  | { type: 'choose_swap_target'; targetSeat: number }
  | { type: 'respond_wild4_challenge'; challenge: boolean }
  | { type: 'call_uno' }
  | { type: 'catch_uno'; targetSeat: number }
  | { type: 'next_round' };
