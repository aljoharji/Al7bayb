export type FamilyFeudCategory =
  | 'all'
  | 'daily'
  | 'food'
  | 'family'
  | 'travel'
  | 'tech'
  | 'occasions'
  | 'work'
  | 'culture';

export type FamilyFeudHostMode = 'auto' | 'human';

export interface FamilyFeudRules {
  hostMode: FamilyFeudHostMode;
  roundCount: 3 | 4 | 5;
  turnTimerSeconds: 0 | 15 | 20 | 30;
  category: FamilyFeudCategory;
  teamAName: string;
  teamBName: string;
}

export interface FamilyFeudPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: 0 | 1;
  color?: string;
}

export interface FamilyFeudAnswerItem {
  text: string;
  points: number;
  synonyms?: string[];
}

export interface FamilyFeudQuestion {
  id: string;
  category: Exclude<FamilyFeudCategory, 'all'>;
  question: string;
  answers: FamilyFeudAnswerItem[];
}

export interface FamilyFeudBoardAnswer {
  id: string;
  rank: number; // 1..8
  text: string;
  points: number;
  synonyms?: string[];
  revealed: boolean;
  revealedByTeam: 0 | 1 | null;
}

export type FamilyFeudPhase =
  | 'face_off_buzz'
  | 'face_off_answer'
  | 'face_off_rebuttal'
  | 'play_or_pass'
  | 'main_round'
  | 'steal'
  | 'round_end'
  | 'finished';

export type FamilyFeudSoundCue =
  | 'buzz'
  | 'correct'
  | 'strike'
  | 'round_win'
  | 'steal_win'
  | 'steal_fail'
  | 'match_win';

export interface FamilyFeudState {
  gameId: 'family-feud';
  modeId: string;
  rules: FamilyFeudRules;
  players: FamilyFeudPlayer[];
  humanHostPlayerId: string | null;
  phase: FamilyFeudPhase;
  roundIndex: number; // 0-based
  totalRounds: number;
  multiplier: number; // 1, 2, or 3
  teamScores: [number, number];
  roundBank: number;
  strikes: number; // 0..3
  strikeFlashId: number;
  eventSeq: number;
  lastSoundCue: FamilyFeudSoundCue | null;
  lastFeedback: { ar: string; en: string } | null;
  questionId: string;
  questionCategory: Exclude<FamilyFeudCategory, 'all'>;
  questionText: string;
  answers: FamilyFeudBoardAnswer[];
  usedQuestionIds: string[];
  faceOffTeamIndices: [number, number];
  faceOffBuzzedTeam: 0 | 1 | null;
  faceOffFirstAnswerRank: number | null; // 0-based index, null if missed
  faceOffSecondAnswerRank: number | null;
  faceOffWinnerTeam: 0 | 1 | null;
  controllingTeam: 0 | 1 | null;
  activeTeam: 0 | 1 | null;
  activePlayerId: string | null;
  teamTurnCursors: [number, number];
  winnerTeamIndex: 0 | 1 | null;
  roundWinnerTeam: 0 | 1 | null;
  roundPointsAwarded: number;
  seed: number;
}

export interface SanitizedFamilyFeudState extends Omit<FamilyFeudState, 'answers'> {
  answers: Array<{
    id: string;
    rank: number;
    text: string;
    points: number;
    revealed: boolean;
    revealedByTeam: 0 | 1 | null;
  }>;
}

export type FamilyFeudAction =
  | { type: 'buzz'; teamIndex?: 0 | 1 }
  | { type: 'submit_answer'; text: string }
  | { type: 'choose_play_or_pass'; choice: 'play' | 'pass' }
  | { type: 'next_round' }
  | { type: 'set_human_host' }
  | { type: 'host_reveal_answer'; answerIndex: number }
  | { type: 'host_strike' }
  | { type: 'host_award_control'; teamIndex: 0 | 1 }
  | { type: 'host_steal_result'; success: boolean }
  | { type: 'host_skip_question' };
