export type KalimatRole = 'clue_giver' | 'guesser';

export type KalimatLocalPlayStyle = 'written' | 'verbal_host';

export type WordCategory =
  | 'all'
  | 'food'
  | 'places'
  | 'culture'
  | 'nature'
  | 'daily'
  | 'history';

export interface SubWordEntry {
  word: string;
  aliases?: string[];
}

export interface WordVaultSet {
  id: string;
  category: Exclude<WordCategory, 'all'>;
  motherWord: string;
  motherAliases?: string[];
  connectionNote: string;
  subWords: [SubWordEntry, SubWordEntry, SubWordEntry, SubWordEntry, SubWordEntry];
}

export interface KalimatPlayer {
  id: string;
  name: string;
  avatar: string;
  seatIndex: number;
  teamIndex: 0 | 1;
  role: KalimatRole;
  color?: string;
}

export interface KalimatAlSirRules {
  localPlayStyle: KalimatLocalPlayStyle;
  targetRounds: 3 | 5;
  hintTimerSeconds: number;
  guessTimerSeconds: number;
  motherGuessTimerSeconds: number;
  startingTeam: 'random' | 'team_a' | 'team_b';
  category: WordCategory;
  teamAName: string;
  teamBName: string;
}

export type KalimatPhase =
  | 'giving_hint'
  | 'guessing_sub'
  | 'guessing_mother'
  | 'final_mother_chance'
  | 'round_end'
  | 'match_end';

export interface HintEntry {
  teamIndex: 0 | 1;
  playerName: string;
  hint: string;
  subIndex: number;
}

export interface GuessLogEntry {
  teamIndex: 0 | 1;
  playerName: string;
  guess: string;
  target: 'sub' | 'mother';
  correct: boolean;
  subIndex: number;
}

export interface KalimatAlSirState {
  rules: KalimatAlSirRules;
  players: KalimatPlayer[];
  teamScores: [number, number];
  teamRoundsWon: [number, number];
  roundNumber: number;
  startingTeamIndex: 0 | 1;
  activeTeamIndex: 0 | 1;
  currentSubIndex: number; // 0..4 => 500, 400, 300, 200, 100
  currentSetId: string;
  currentCategory: Exclude<WordCategory, 'all'>;
  usedSetIds: string[];
  secretMotherWord: string;
  secretMotherAliases: string[];
  secretConnectionNote: string;
  secretSubWords: [SubWordEntry, SubWordEntry, SubWordEntry, SubWordEntry, SubWordEntry];
  revealedSubWords: (string | null)[]; // length 5
  revealedMotherWord: string | null;
  revealedConnectionNote: string | null;
  phase: KalimatPhase;
  currentHints: HintEntry[];
  guessLog: GuessLogEntry[];
  lastEventMessage: string | null;
  roundWinnerTeamIndex: 0 | 1 | null;
  roundPointsAwarded: number;
  finalChanceTeamsTried: [boolean, boolean];
  winnerTeamIndex: 0 | 1 | null;
  turnCount: number;
  seed: number;
}

export interface SanitizedKalimatAlSirState {
  rules: KalimatAlSirRules;
  players: KalimatPlayer[];
  teamScores: [number, number];
  teamRoundsWon: [number, number];
  roundNumber: number;
  startingTeamIndex: 0 | 1;
  activeTeamIndex: 0 | 1;
  currentSubIndex: number;
  currentCategory: Exclude<WordCategory, 'all'>;
  /** Only populated for clue_givers during active play, or null for guessers/spectators */
  secretSubWord: string | null;
  revealedSubWords: (string | null)[];
  revealedMotherWord: string | null;
  revealedConnectionNote: string | null;
  phase: KalimatPhase;
  currentHints: HintEntry[];
  guessLog: GuessLogEntry[];
  lastEventMessage: string | null;
  roundWinnerTeamIndex: 0 | 1 | null;
  roundPointsAwarded: number;
  finalChanceTeamsTried: [boolean, boolean];
  winnerTeamIndex: 0 | 1 | null;
  turnCount: number;
  viewerRole: KalimatRole | 'spectator';
  viewerTeamIndex: 0 | 1 | null;
}

export type KalimatAlSirAction =
  | { type: 'submit_hint'; hint: string }
  | { type: 'submit_sub_guess'; guess: string }
  | { type: 'submit_mother_guess'; guess: string }
  | { type: 'pass_mother_guess' }
  | { type: 'host_sub_correct' }
  | { type: 'host_sub_wrong' }
  | { type: 'host_mother_correct' }
  | { type: 'host_mother_wrong' }
  | { type: 'swap_team_roles'; teamIndex: 0 | 1 }
  | { type: 'next_round' };
