export type KhammenCategory =
  | 'all'
  | 'food'
  | 'countries_cities'
  | 'cars_brands'
  | 'sports'
  | 'movies_games'
  | 'animals_apps';

export type KhammenConcreteCategory = Exclude<KhammenCategory, 'all'>;

export interface KhammenQuestionAnswer {
  display: string;
  aliases: string[];
}

export interface KhammenQuestion {
  id: string;
  category: KhammenConcreteCategory;
  prompt: string;
  answers: KhammenQuestionAnswer[]; // Always 10 answers
}

export interface KhammenRules {
  roundDurationSeconds: 45 | 60 | 90;
  tieBreaker: 'split' | 'sudden_death';
  category: KhammenCategory;
}

export interface KhammenCardState {
  index: number; // 0..9
  revealed: boolean;
  answerText: string | null;
  claimedByPlayerId: string | null;
  claimedByTeamIndex: number | null;
  claimedColor: string | null;
  claimedByName: string | null;
  claimedByAvatar: string | null;
  claimedAtMs: number | null;
}

export interface KhammenPlayerState {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: number;
  color: string;
  roundAnswers: number;
  totalPoints: number;
  totalCorrectAnswers: number;
  duplicateHits: number;
  wrongGuesses: number;
  fastestClaimMs: number | null;
}

export interface KhammenGuessFeedback {
  seq: number;
  status: 'correct' | 'duplicate' | 'wrong' | 'locked';
  guess: string;
  cardIndex?: number;
  matchedAnswer?: string;
  claimedByName?: string;
}

export interface KhammenRoundResult {
  roundNumber: 1 | 2 | 3;
  multiplier: 1 | 2 | 4;
  questionPrompt: string;
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
  wasTieBreaker: boolean;
  countsByPlayer: Record<string, number>;
  countsByTeam: Record<number, number>;
  pointsAwarded: number;
  allAnswers: Array<{
    index: number;
    display: string;
    claimedByPlayerId: string | null;
    claimedByTeamIndex: number | null;
    claimedColor: string | null;
    claimedByName: string | null;
  }>;
}

export type KhammenPhase = 'playing' | 'tiebreaker' | 'round_summary' | 'match_end';

export interface KhammenState {
  gameId: 'khammen-al-jawab';
  seed: number;
  modeId: string;
  isTeamMode: boolean;
  teamCount: number;
  rules: KhammenRules;
  phase: KhammenPhase;
  roundNumber: 1 | 2 | 3;
  multiplier: 1 | 2 | 4;
  currentQuestion: KhammenQuestion;
  cards: KhammenCardState[];
  players: KhammenPlayerState[];
  roundStartedAt: number;
  roundEndsAt: number;
  tiedPlayerIds: string[];
  tiedTeamIndices: number[];
  usedQuestionIds: string[];
  roundHistory: KhammenRoundResult[];
  lastFeedbackByPlayer: Record<string, KhammenGuessFeedback>;
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
  eventSeq: number;
}

export interface SanitizedKhammenState {
  gameId: 'khammen-al-jawab';
  modeId: string;
  isTeamMode: boolean;
  teamCount: number;
  rules: KhammenRules;
  phase: KhammenPhase;
  roundNumber: 1 | 2 | 3;
  multiplier: 1 | 2 | 4;
  questionPrompt: string;
  questionCategory: KhammenConcreteCategory;
  cards: KhammenCardState[];
  players: KhammenPlayerState[];
  roundStartedAt: number;
  roundEndsAt: number;
  tiedPlayerIds: string[];
  tiedTeamIndices: number[];
  roundHistory: KhammenRoundResult[];
  myFeedback: KhammenGuessFeedback | null;
  winnerPlayerIds: string[];
  winnerTeamIndex: number | null;
  eventSeq: number;
}

export type KhammenAction =
  | { type: 'submit_guess'; guess: string }
  | { type: 'next_round' };
