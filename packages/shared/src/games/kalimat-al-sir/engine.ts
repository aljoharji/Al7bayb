import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import { isSmartArabicMatch, validateSingleWordHint } from './matcher.js';
import { WORD_VAULT_BANK } from './wordBank.js';
import type {
  KalimatAlSirAction,
  KalimatAlSirRules,
  KalimatAlSirState,
  KalimatPlayer,
  SanitizedKalimatAlSirState,
  WordCategory,
  WordVaultSet,
} from './types.js';

export const SUB_WORD_POINTS = [500, 400, 300, 200, 100] as const;
export const FINAL_CHANCE_POINTS = 50;

export const KALIMAT_AL_SIR_MODES: GameModeOption[] = [
  {
    id: 'classic_4p',
    label: { ar: 'فريقان (4 لاعبين)', en: '2 Teams (4 Players)' },
    description: {
      ar: 'فريق أ (ملمّح + مخمّن) ضد فريق ب (ملمّح + مخمّن)',
      en: 'Team A (Clue-Giver + Guesser) vs Team B (Clue-Giver + Guesser)',
    },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 0, 1, 1],
  },
];

export const DEFAULT_KALIMAT_AL_SIR_RULES: KalimatAlSirRules = {
  localPlayStyle: 'written',
  targetRounds: 3,
  hintTimerSeconds: 30,
  guessTimerSeconds: 20,
  motherGuessTimerSeconds: 25,
  startingTeam: 'random',
  category: 'all',
  teamAName: 'الفريق أ',
  teamBName: 'الفريق ب',
};

const VALID_CATEGORIES = new Set<WordCategory>([
  'all',
  'food',
  'places',
  'culture',
  'nature',
  'daily',
  'history',
]);

export function normalizeKalimatAlSirRules(raw: Record<string, unknown>): KalimatAlSirRules {
  const localPlayStyle = raw.localPlayStyle === 'verbal_host' ? 'verbal_host' : 'written';
  const targetRounds = Number(raw.targetRounds) === 5 ? 5 : 3;

  const parseTimer = (val: unknown, fallback: number): number => {
    const n = Number(val);
    if (!Number.isFinite(n) || n < 0) return fallback;
    return Math.min(90, Math.round(n));
  };

  const startingTeam =
    raw.startingTeam === 'team_a' || raw.startingTeam === 'team_b'
      ? raw.startingTeam
      : 'random';

  const category: WordCategory =
    typeof raw.category === 'string' && VALID_CATEGORIES.has(raw.category as WordCategory)
      ? (raw.category as WordCategory)
      : 'all';

  const teamAName =
    typeof raw.teamAName === 'string' && raw.teamAName.trim()
      ? raw.teamAName.trim().slice(0, 24)
      : DEFAULT_KALIMAT_AL_SIR_RULES.teamAName;

  const teamBName =
    typeof raw.teamBName === 'string' && raw.teamBName.trim()
      ? raw.teamBName.trim().slice(0, 24)
      : DEFAULT_KALIMAT_AL_SIR_RULES.teamBName;

  return {
    localPlayStyle,
    targetRounds,
    hintTimerSeconds: parseTimer(raw.hintTimerSeconds, DEFAULT_KALIMAT_AL_SIR_RULES.hintTimerSeconds),
    guessTimerSeconds: parseTimer(raw.guessTimerSeconds, DEFAULT_KALIMAT_AL_SIR_RULES.guessTimerSeconds),
    motherGuessTimerSeconds: parseTimer(
      raw.motherGuessTimerSeconds,
      DEFAULT_KALIMAT_AL_SIR_RULES.motherGuessTimerSeconds,
    ),
    startingTeam,
    category,
    teamAName,
    teamBName,
  };
}

function nextSeed(seed: number): number {
  return (seed * 1664525 + 1013904223) >>> 0;
}

function pickVaultSet(
  category: WordCategory,
  usedSetIds: string[],
  seed: number,
): { vaultSet: WordVaultSet; nextSeed: number } {
  const poolByCategory =
    category === 'all'
      ? WORD_VAULT_BANK
      : WORD_VAULT_BANK.filter((item) => item.category === category);

  const unusedInCategory = poolByCategory.filter((item) => !usedSetIds.includes(item.id));
  const pool =
    unusedInCategory.length > 0
      ? unusedInCategory
      : poolByCategory.length > 0
        ? poolByCategory
        : WORD_VAULT_BANK;

  const s = nextSeed(seed);
  const idx = s % pool.length;
  return { vaultSet: pool[idx], nextSeed: s };
}

function getTeamPlayer(
  players: KalimatPlayer[],
  teamIndex: 0 | 1,
  role: 'clue_giver' | 'guesser',
): KalimatPlayer | undefined {
  return players.find((p) => p.teamIndex === teamIndex && p.role === role);
}

export function createInitialKalimatAlSirState(params: {
  modeId: string;
  rules: KalimatAlSirRules;
  players: Array<{
    id: string;
    name: string;
    avatar: string;
    seatIndex: number;
    teamIndex: number;
    color?: string;
  }>;
  seed?: number;
}): KalimatAlSirState {
  const baseSeed = params.seed ?? (Date.now() >>> 0);
  const sorted = [...params.players].sort((a, b) => a.seatIndex - b.seatIndex);

  const teamSeenCount: [number, number] = [0, 0];
  const players: KalimatPlayer[] = sorted.map((p, idx) => {
    const teamIndex: 0 | 1 = p.teamIndex === 1 || (p.teamIndex !== 0 && idx >= 2) ? 1 : 0;
    const roleIndex = teamSeenCount[teamIndex];
    teamSeenCount[teamIndex] += 1;
    return {
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      teamIndex,
      role: roleIndex === 0 ? 'clue_giver' : 'guesser',
      color: p.color,
    };
  });

  const s1 = nextSeed(baseSeed);
  const startingTeamIndex: 0 | 1 =
    params.rules.startingTeam === 'team_a'
      ? 0
      : params.rules.startingTeam === 'team_b'
        ? 1
        : ((s1 % 2) as 0 | 1);

  const picked = pickVaultSet(params.rules.category, [], s1);

  return {
    rules: params.rules,
    players,
    teamScores: [0, 0],
    teamRoundsWon: [0, 0],
    roundNumber: 1,
    startingTeamIndex,
    activeTeamIndex: startingTeamIndex,
    currentSubIndex: 0,
    currentSetId: picked.vaultSet.id,
    currentCategory: picked.vaultSet.category,
    usedSetIds: [picked.vaultSet.id],
    secretMotherWord: picked.vaultSet.motherWord,
    secretMotherAliases: picked.vaultSet.motherAliases ?? [],
    secretConnectionNote: picked.vaultSet.connectionNote,
    secretSubWords: picked.vaultSet.subWords,
    revealedSubWords: [null, null, null, null, null],
    revealedMotherWord: null,
    revealedConnectionNote: null,
    phase: 'giving_hint',
    currentHints: [],
    guessLog: [],
    lastEventMessage: null,
    roundWinnerTeamIndex: null,
    roundPointsAwarded: 0,
    finalChanceTeamsTried: [false, false],
    winnerTeamIndex: null,
    turnCount: 0,
    seed: picked.nextSeed,
  };
}

function advanceAfterFailedMotherGuess(state: KalimatAlSirState, reasonMsg: string): KalimatAlSirState {
  if (state.currentSubIndex < 4) {
    const nextTeam = (1 - state.activeTeamIndex) as 0 | 1;
    return {
      ...state,
      currentSubIndex: state.currentSubIndex + 1,
      activeTeamIndex: nextTeam,
      phase: 'giving_hint',
      currentHints: [],
      lastEventMessage: reasonMsg,
      turnCount: state.turnCount + 1,
    };
  }

  // All 5 sub-words revealed -> Final 50-point chance for each team
  const otherTeam = (1 - state.activeTeamIndex) as 0 | 1;
  return {
    ...state,
    activeTeamIndex: otherTeam,
    phase: 'final_mother_chance',
    finalChanceTeamsTried: [false, false],
    currentHints: [],
    lastEventMessage: `${reasonMsg} — فرصة أخيرة لكل فريق بـ ${FINAL_CHANCE_POINTS} نقطة!`,
    turnCount: state.turnCount + 1,
  };
}

function awardMotherWin(
  state: KalimatAlSirState,
  winningTeam: 0 | 1,
  points: number,
  teamName: string,
): KalimatAlSirState {
  const newScores: [number, number] = [...state.teamScores] as [number, number];
  newScores[winningTeam] += points;

  const newRounds: [number, number] = [...state.teamRoundsWon] as [number, number];
  newRounds[winningTeam] += 1;

  const reachedTarget = newRounds[winningTeam] >= state.rules.targetRounds;

  return {
    ...state,
    teamScores: newScores,
    teamRoundsWon: newRounds,
    revealedMotherWord: state.secretMotherWord,
    revealedConnectionNote: state.secretConnectionNote,
    roundWinnerTeamIndex: winningTeam,
    roundPointsAwarded: points,
    phase: reachedTarget ? 'match_end' : 'round_end',
    winnerTeamIndex: reachedTarget ? winningTeam : null,
    lastEventMessage: `فاز ${teamName} بالجولة (+${points} نقطة) — الكلمة الأم: ${state.secretMotherWord}`,
    turnCount: state.turnCount + 1,
  };
}

export function applyKalimatAlSirAction(
  state: KalimatAlSirState,
  playerId: string,
  action: KalimatAlSirAction,
): {
  state: KalimatAlSirState;
  events: GameEngineEvent[];
  error?: { ar: string; en: string };
} {
  const actor = state.players.find((p) => p.id === playerId);
  const teamNames: [string, string] = [state.rules.teamAName, state.rules.teamBName];

  // Role swap is allowed during round_end (or before first turn of round)
  if (action.type === 'swap_team_roles') {
    if (state.phase !== 'round_end' && state.turnCount > 0) {
      return {
        state,
        events: [],
        error: {
          ar: 'يمكن تبديل الأدوار فقط بين الجولات.',
          en: 'Roles can only be swapped between rounds.',
        },
      };
    }
    const updatedPlayers = state.players.map((p) => {
      if (p.teamIndex !== action.teamIndex) return p;
      return {
        ...p,
        role: p.role === 'clue_giver' ? ('guesser' as const) : ('clue_giver' as const),
      };
    });
    return {
      state: {
        ...state,
        players: updatedPlayers,
        lastEventMessage: `تم تبديل الأدوار في ${teamNames[action.teamIndex]}`,
      },
      events: [
        {
          type: 'swap',
          actorId: playerId,
          message: {
            ar: `تم تبديل الأدوار في ${teamNames[action.teamIndex]}`,
            en: `Swapped roles in ${teamNames[action.teamIndex]}`,
          },
        },
      ],
    };
  }

  if (action.type === 'next_round') {
    if (state.phase !== 'round_end') {
      return {
        state,
        events: [],
        error: { ar: 'الجولة لم تنتهِ بعد.', en: 'Round has not ended yet.' },
      };
    }
    const nextRound = state.roundNumber + 1;
    const nextStart = (1 - state.startingTeamIndex) as 0 | 1;
    const picked = pickVaultSet(state.rules.category, state.usedSetIds, state.seed);

    return {
      state: {
        ...state,
        roundNumber: nextRound,
        startingTeamIndex: nextStart,
        activeTeamIndex: nextStart,
        currentSubIndex: 0,
        currentSetId: picked.vaultSet.id,
        currentCategory: picked.vaultSet.category,
        usedSetIds: [...state.usedSetIds, picked.vaultSet.id],
        secretMotherWord: picked.vaultSet.motherWord,
        secretMotherAliases: picked.vaultSet.motherAliases ?? [],
        secretConnectionNote: picked.vaultSet.connectionNote,
        secretSubWords: picked.vaultSet.subWords,
        revealedSubWords: [null, null, null, null, null],
        revealedMotherWord: null,
        revealedConnectionNote: null,
        phase: 'giving_hint',
        currentHints: [],
        guessLog: [],
        lastEventMessage: `بدأت الجولة ${nextRound} — يبدأ ${teamNames[nextStart]}`,
        roundWinnerTeamIndex: null,
        roundPointsAwarded: 0,
        finalChanceTeamsTried: [false, false],
        turnCount: state.turnCount + 1,
        seed: picked.nextSeed,
      },
      events: [
        {
          type: 'deal',
          actorId: playerId,
          message: { ar: `بدأت الجولة ${nextRound}`, en: `Round ${nextRound} started` },
        },
      ],
    };
  }

  if (state.phase === 'round_end' || state.phase === 'match_end') {
    return {
      state,
      events: [],
      error: { ar: 'الجولة منتهية حالياً.', en: 'The round is currently finished.' },
    };
  }

  const currentSub = state.secretSubWords[state.currentSubIndex];
  const currentPoints = SUB_WORD_POINTS[state.currentSubIndex] ?? 100;

  // ================= HOST / VERBAL MANUAL ACTIONS =================
  if (
    action.type === 'host_sub_correct' ||
    action.type === 'host_sub_wrong' ||
    action.type === 'host_mother_correct' ||
    action.type === 'host_mother_wrong'
  ) {
    if (action.type === 'host_sub_correct') {
      if (state.phase !== 'giving_hint' && state.phase !== 'guessing_sub') {
        return { state, events: [], error: { ar: 'إجراء غير متاح الآن.', en: 'Action not available now.' } };
      }
      const nextRevealed = [...state.revealedSubWords];
      nextRevealed[state.currentSubIndex] = currentSub.word;
      return {
        state: {
          ...state,
          revealedSubWords: nextRevealed,
          phase: 'guessing_mother',
          lastEventMessage: `أصاب ${teamNames[state.activeTeamIndex]} الكلمة: ${currentSub.word}! فرصة تخمين الكلمة الأم`,
          turnCount: state.turnCount + 1,
        },
        events: [
          {
            type: 'safe',
            actorId: playerId,
            message: {
              ar: `كشف ${teamNames[state.activeTeamIndex]} كلمة ${currentSub.word}`,
              en: `${teamNames[state.activeTeamIndex]} revealed ${currentSub.word}`,
            },
          },
        ],
      };
    }

    if (action.type === 'host_sub_wrong') {
      if (state.phase !== 'giving_hint' && state.phase !== 'guessing_sub') {
        return { state, events: [], error: { ar: 'إجراء غير متاح الآن.', en: 'Action not available now.' } };
      }
      const nextTeam = (1 - state.activeTeamIndex) as 0 | 1;
      return {
        state: {
          ...state,
          activeTeamIndex: nextTeam,
          phase: 'giving_hint',
          lastEventMessage: `أخطأ ${teamNames[state.activeTeamIndex]} — الدور ينتقل إلى ${teamNames[nextTeam]}`,
          turnCount: state.turnCount + 1,
        },
        events: [],
      };
    }

    if (action.type === 'host_mother_correct') {
      if (state.phase !== 'guessing_mother' && state.phase !== 'final_mother_chance') {
        return { state, events: [], error: { ar: 'إجراء غير متاح الآن.', en: 'Action not available now.' } };
      }
      const pts = state.phase === 'final_mother_chance' ? FINAL_CHANCE_POINTS : currentPoints;
      const nextState = awardMotherWin(state, state.activeTeamIndex, pts, teamNames[state.activeTeamIndex]);
      return {
        state: nextState,
        events: [
          {
            type: 'win',
            actorId: playerId,
            message: {
              ar: `كشف ${teamNames[state.activeTeamIndex]} الكلمة الأم: ${state.secretMotherWord}`,
              en: `${teamNames[state.activeTeamIndex]} guessed Mother Word: ${state.secretMotherWord}`,
            },
          },
        ],
      };
    }

    if (action.type === 'host_mother_wrong') {
      if (state.phase === 'guessing_mother') {
        const nextState = advanceAfterFailedMotherGuess(
          state,
          `لم يصب ${teamNames[state.activeTeamIndex]} الكلمة الأم`,
        );
        return { state: nextState, events: [] };
      }
      if (state.phase === 'final_mother_chance') {
        const tried: [boolean, boolean] = [...state.finalChanceTeamsTried] as [boolean, boolean];
        tried[state.activeTeamIndex] = true;
        const otherTeam = (1 - state.activeTeamIndex) as 0 | 1;
        if (!tried[otherTeam]) {
          return {
            state: {
              ...state,
              finalChanceTeamsTried: tried,
              activeTeamIndex: otherTeam,
              lastEventMessage: `أخطأ ${teamNames[state.activeTeamIndex]} — الفرصة الأخيرة لـ ${teamNames[otherTeam]}!`,
              turnCount: state.turnCount + 1,
            },
            events: [],
          };
        }
        return {
          state: {
            ...state,
            finalChanceTeamsTried: tried,
            revealedMotherWord: state.secretMotherWord,
            revealedConnectionNote: state.secretConnectionNote,
            roundWinnerTeamIndex: null,
            roundPointsAwarded: 0,
            phase: 'round_end',
            lastEventMessage: `انتهت الجولة بدون فائز — الكلمة الأم كانت: ${state.secretMotherWord}`,
            turnCount: state.turnCount + 1,
          },
          events: [],
        };
      }
    }
  }

  // ================= WRITTEN / ONLINE ACTIONS =================
  if (action.type === 'submit_hint') {
    if (state.phase !== 'giving_hint') {
      return { state, events: [], error: { ar: 'ليس وقت التلميح الآن.', en: 'Not hint phase.' } };
    }
    const expectedClueGiver = getTeamPlayer(state.players, state.activeTeamIndex, 'clue_giver');
    if (!actor || actor.id !== expectedClueGiver?.id) {
      return {
        state,
        events: [],
        error: { ar: 'فقط ملمّح الفريق النشط يمكنه إرسال التلميح.', en: 'Only active clue-giver can submit a hint.' },
      };
    }

    const validation = validateSingleWordHint(
      action.hint,
      currentSub.word,
      state.secretMotherWord,
      currentSub.aliases ?? [],
      state.secretMotherAliases,
    );
    if (!validation.valid) {
      return { state, events: [], error: validation.reason };
    }

    const cleanHint = action.hint.trim();
    return {
      state: {
        ...state,
        currentHints: [
          ...state.currentHints,
          {
            teamIndex: state.activeTeamIndex,
            playerName: actor.name,
            hint: cleanHint,
            subIndex: state.currentSubIndex,
          },
        ],
        phase: 'guessing_sub',
        lastEventMessage: `أرسل ${actor.name} تلميحاً: "${cleanHint}"`,
        turnCount: state.turnCount + 1,
      },
      events: [
        {
          type: 'move',
          actorId: playerId,
          message: { ar: `تلميح: ${cleanHint}`, en: `Hint: ${cleanHint}` },
        },
      ],
    };
  }

  if (action.type === 'submit_sub_guess') {
    if (state.phase !== 'guessing_sub') {
      return { state, events: [], error: { ar: 'ليس وقت التخمين الآن.', en: 'Not guessing phase.' } };
    }
    const expectedGuesser = getTeamPlayer(state.players, state.activeTeamIndex, 'guesser');
    if (!actor || actor.id !== expectedGuesser?.id) {
      return {
        state,
        events: [],
        error: { ar: 'فقط مخمّن الفريق النشط يمكنه التخمين.', en: 'Only active guesser can submit a guess.' },
      };
    }

    const cleanGuess = action.guess.trim();
    if (!cleanGuess) {
      return { state, events: [], error: { ar: 'اكتب تخمينك أولاً.', en: 'Enter your guess first.' } };
    }
    if (cleanGuess.includes(' ')) {
      return {
        state,
        events: [],
        error: { ar: 'يجب أن يكون التخمين كلمة واحدة فقط.', en: 'Guess must be a single word.' },
      };
    }

    const isCorrect = isSmartArabicMatch(cleanGuess, currentSub.word, currentSub.aliases ?? []);
    const logEntry = {
      teamIndex: state.activeTeamIndex,
      playerName: actor.name,
      guess: cleanGuess,
      target: 'sub' as const,
      correct: isCorrect,
      subIndex: state.currentSubIndex,
    };

    if (isCorrect) {
      const nextRevealed = [...state.revealedSubWords];
      nextRevealed[state.currentSubIndex] = currentSub.word;
      return {
        state: {
          ...state,
          revealedSubWords: nextRevealed,
          guessLog: [...state.guessLog, logEntry],
          phase: 'guessing_mother',
          lastEventMessage: `إجابة صحيحة من ${actor.name}: "${currentSub.word}"! فرصة ${teamNames[state.activeTeamIndex]} لتخمين الكلمة الأم`,
          turnCount: state.turnCount + 1,
        },
        events: [
          {
            type: 'safe',
            actorId: playerId,
            message: { ar: `تم كشف الكلمة: ${currentSub.word}`, en: `Revealed: ${currentSub.word}` },
          },
        ],
      };
    }

    const nextTeam = (1 - state.activeTeamIndex) as 0 | 1;
    return {
      state: {
        ...state,
        activeTeamIndex: nextTeam,
        guessLog: [...state.guessLog, logEntry],
        phase: 'giving_hint',
        lastEventMessage: `تخمين خاطئ ("${cleanGuess}") — ينتقل الدور إلى ${teamNames[nextTeam]}`,
        turnCount: state.turnCount + 1,
      },
      events: [],
    };
  }

  if (action.type === 'submit_mother_guess' || action.type === 'pass_mother_guess') {
    if (state.phase !== 'guessing_mother' && state.phase !== 'final_mother_chance') {
      return { state, events: [], error: { ar: 'ليس وقت تخمين الكلمة الأم.', en: 'Not Mother Word phase.' } };
    }
    const expectedGuesser = getTeamPlayer(state.players, state.activeTeamIndex, 'guesser');
    if (!actor || actor.id !== expectedGuesser?.id) {
      return {
        state,
        events: [],
        error: {
          ar: 'فقط مخمّن الفريق النشط يرسل قرار الكلمة الأم.',
          en: 'Only active guesser can submit Mother Word decision.',
        },
      };
    }

    if (action.type === 'pass_mother_guess') {
      if (state.phase === 'guessing_mother') {
        return {
          state: advanceAfterFailedMotherGuess(state, `اختار ${teamNames[state.activeTeamIndex]} التمرير`),
          events: [],
        };
      }
      const tried: [boolean, boolean] = [...state.finalChanceTeamsTried] as [boolean, boolean];
      tried[state.activeTeamIndex] = true;
      const otherTeam = (1 - state.activeTeamIndex) as 0 | 1;
      if (!tried[otherTeam]) {
        return {
          state: {
            ...state,
            finalChanceTeamsTried: tried,
            activeTeamIndex: otherTeam,
            lastEventMessage: `مرّر ${teamNames[state.activeTeamIndex]} — الفرصة الأخيرة لـ ${teamNames[otherTeam]}!`,
            turnCount: state.turnCount + 1,
          },
          events: [],
        };
      }
      return {
        state: {
          ...state,
          finalChanceTeamsTried: tried,
          revealedMotherWord: state.secretMotherWord,
          revealedConnectionNote: state.secretConnectionNote,
          roundWinnerTeamIndex: null,
          roundPointsAwarded: 0,
          phase: 'round_end',
          lastEventMessage: `انتهت الجولة بدون فائز — الكلمة الأم كانت: ${state.secretMotherWord}`,
          turnCount: state.turnCount + 1,
        },
        events: [],
      };
    }

    const cleanGuess = action.guess.trim();
    if (!cleanGuess) {
      return { state, events: [], error: { ar: 'اكتب الكلمة الأم أولاً.', en: 'Enter Mother Word first.' } };
    }

    const isCorrect = isSmartArabicMatch(
      cleanGuess,
      state.secretMotherWord,
      state.secretMotherAliases,
    );
    const logEntry = {
      teamIndex: state.activeTeamIndex,
      playerName: actor.name,
      guess: cleanGuess,
      target: 'mother' as const,
      correct: isCorrect,
      subIndex: state.currentSubIndex,
    };

    if (isCorrect) {
      const pts = state.phase === 'final_mother_chance' ? FINAL_CHANCE_POINTS : currentPoints;
      const wonState = awardMotherWin(
        { ...state, guessLog: [...state.guessLog, logEntry] },
        state.activeTeamIndex,
        pts,
        teamNames[state.activeTeamIndex],
      );
      return {
        state: wonState,
        events: [
          {
            type: 'win',
            actorId: playerId,
            message: {
              ar: `فاز ${teamNames[state.activeTeamIndex]} بالكلمة الأم: ${state.secretMotherWord}`,
              en: `${teamNames[state.activeTeamIndex]} solved Mother Word: ${state.secretMotherWord}`,
            },
          },
        ],
      };
    }

    if (state.phase === 'guessing_mother') {
      return {
        state: advanceAfterFailedMotherGuess(
          { ...state, guessLog: [...state.guessLog, logEntry] },
          `تخمين خاطئ للكلمة الأم ("${cleanGuess}")`,
        ),
        events: [],
      };
    }

    const tried: [boolean, boolean] = [...state.finalChanceTeamsTried] as [boolean, boolean];
    tried[state.activeTeamIndex] = true;
    const otherTeam = (1 - state.activeTeamIndex) as 0 | 1;
    if (!tried[otherTeam]) {
      return {
        state: {
          ...state,
          guessLog: [...state.guessLog, logEntry],
          finalChanceTeamsTried: tried,
          activeTeamIndex: otherTeam,
          lastEventMessage: `أخطأ ${teamNames[state.activeTeamIndex]} ("${cleanGuess}") — الفرصة الأخيرة لـ ${teamNames[otherTeam]}!`,
          turnCount: state.turnCount + 1,
        },
        events: [],
      };
    }

    return {
      state: {
        ...state,
        guessLog: [...state.guessLog, logEntry],
        finalChanceTeamsTried: tried,
        revealedMotherWord: state.secretMotherWord,
        revealedConnectionNote: state.secretConnectionNote,
        roundWinnerTeamIndex: null,
        roundPointsAwarded: 0,
        phase: 'round_end',
        lastEventMessage: `انتهت الجولة بدون فائز — الكلمة الأم كانت: ${state.secretMotherWord}`,
        turnCount: state.turnCount + 1,
      },
      events: [],
    };
  }

  return { state, events: [], error: { ar: 'إجراء غير معروف.', en: 'Unknown action.' } };
}

export function resolveKalimatTimeout(state: KalimatAlSirState): {
  state: KalimatAlSirState;
  events: GameEngineEvent[];
} {
  const teamNames: [string, string] = [state.rules.teamAName, state.rules.teamBName];
  if (state.phase === 'giving_hint' || state.phase === 'guessing_sub') {
    const nextTeam = (1 - state.activeTeamIndex) as 0 | 1;
    return {
      state: {
        ...state,
        activeTeamIndex: nextTeam,
        phase: 'giving_hint',
        lastEventMessage: `انتهى الوقت! ينتقل الدور إلى ${teamNames[nextTeam]}`,
        turnCount: state.turnCount + 1,
      },
      events: [],
    };
  }

  if (state.phase === 'guessing_mother') {
    return {
      state: advanceAfterFailedMotherGuess(state, `انتهى وقت التشاور لـ ${teamNames[state.activeTeamIndex]}`),
      events: [],
    };
  }

  if (state.phase === 'final_mother_chance') {
    const tried: [boolean, boolean] = [...state.finalChanceTeamsTried] as [boolean, boolean];
    tried[state.activeTeamIndex] = true;
    const otherTeam = (1 - state.activeTeamIndex) as 0 | 1;
    if (!tried[otherTeam]) {
      return {
        state: {
          ...state,
          finalChanceTeamsTried: tried,
          activeTeamIndex: otherTeam,
          lastEventMessage: `انتهى وقت ${teamNames[state.activeTeamIndex]} — الفرصة الأخيرة لـ ${teamNames[otherTeam]}!`,
          turnCount: state.turnCount + 1,
        },
        events: [],
      };
    }
    return {
      state: {
        ...state,
        finalChanceTeamsTried: tried,
        revealedMotherWord: state.secretMotherWord,
        revealedConnectionNote: state.secretConnectionNote,
        roundWinnerTeamIndex: null,
        roundPointsAwarded: 0,
        phase: 'round_end',
        lastEventMessage: `انتهت الجولة بدون فائز — الكلمة الأم كانت: ${state.secretMotherWord}`,
        turnCount: state.turnCount + 1,
      },
      events: [],
    };
  }

  return { state, events: [] };
}

export function sanitizeKalimatAlSirState(
  state: KalimatAlSirState,
  viewerPlayerId: string | null,
): SanitizedKalimatAlSirState {
  const viewer = viewerPlayerId ? state.players.find((p) => p.id === viewerPlayerId) : undefined;
  const viewerRole = viewer ? viewer.role : 'spectator';
  const viewerTeamIndex = viewer ? viewer.teamIndex : null;

  const showSecretSub =
    viewerRole === 'clue_giver' &&
    (state.phase === 'giving_hint' || state.phase === 'guessing_sub');

  const currentSub = state.secretSubWords[state.currentSubIndex];

  return {
    rules: state.rules,
    players: state.players,
    teamScores: state.teamScores,
    teamRoundsWon: state.teamRoundsWon,
    roundNumber: state.roundNumber,
    startingTeamIndex: state.startingTeamIndex,
    activeTeamIndex: state.activeTeamIndex,
    currentSubIndex: state.currentSubIndex,
    currentCategory: state.currentCategory,
    secretSubWord: showSecretSub ? currentSub.word : null,
    revealedSubWords: state.revealedSubWords,
    revealedMotherWord: state.revealedMotherWord,
    revealedConnectionNote: state.revealedConnectionNote,
    phase: state.phase,
    currentHints: state.currentHints,
    guessLog: state.guessLog,
    lastEventMessage: state.lastEventMessage,
    roundWinnerTeamIndex: state.roundWinnerTeamIndex,
    roundPointsAwarded: state.roundPointsAwarded,
    finalChanceTeamsTried: state.finalChanceTeamsTried,
    winnerTeamIndex: state.winnerTeamIndex,
    turnCount: state.turnCount,
    viewerRole,
    viewerTeamIndex,
  };
}

export function getKalimatCurrentTurnPlayerId(state: KalimatAlSirState): string | null {
  if (state.phase === 'round_end' || state.phase === 'match_end') return null;
  if (state.phase === 'giving_hint') {
    return getTeamPlayer(state.players, state.activeTeamIndex, 'clue_giver')?.id ?? null;
  }
  return getTeamPlayer(state.players, state.activeTeamIndex, 'guesser')?.id ?? null;
}

export function getKalimatTurnTimerSeconds(
  rules: KalimatAlSirRules,
  state?: KalimatAlSirState,
): number {
  if (!state) return rules.hintTimerSeconds;
  if (state.phase === 'round_end' || state.phase === 'match_end') return 0;
  if (state.rules.localPlayStyle === 'verbal_host') return 0;
  if (state.phase === 'giving_hint') return rules.hintTimerSeconds;
  if (state.phase === 'guessing_sub') return rules.guessTimerSeconds;
  return rules.motherGuessTimerSeconds;
}
