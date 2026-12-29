import type { GameEngineEvent, GameModeOption } from '../../types/game-plugin.js';
import { findMatchingAnswerIndex } from './matcher.js';
import { ALL_FAMILY_FEUD_QUESTIONS, getQuestionsByCategory } from './questions/index.js';
import type {
  FamilyFeudAction,
  FamilyFeudBoardAnswer,
  FamilyFeudCategory,
  FamilyFeudPlayer,
  FamilyFeudQuestion,
  FamilyFeudRules,
  FamilyFeudState,
  SanitizedFamilyFeudState,
} from './types.js';

export const FAMILY_FEUD_MODES: GameModeOption[] = [
  {
    id: '2p_teams',
    label: { ar: 'لاعبان (1 ضد 1)', en: '2 Players (1 vs 1)' },
    description: { ar: 'منافسة ثنائية سريعة بين فريقين', en: 'Fast 1v1 Family Feud duel' },
    playerCount: 2,
    teamCount: 2,
    seatTeams: [0, 1],
  },
  {
    id: '4p_teams',
    label: { ar: '4 لاعبين (2 ضد 2)', en: '4 Players (2 vs 2)' },
    description: { ar: 'فريقان من لاعبين — الوضع الكلاسيكي', en: 'Classic 2v2 teams showdown' },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
  {
    id: '6p_teams',
    label: { ar: '6 لاعبين (3 ضد 3)', en: '6 Players (3 vs 3)' },
    description: { ar: 'أجواء العائلة الكاملة (3 في كل فريق)', en: 'Full family showdown (3v3)' },
    playerCount: 6,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1, 0, 1],
  },
  {
    id: '8p_teams',
    label: { ar: '8 لاعبين (4 ضد 4)', en: '8 Players (4 vs 4)' },
    description: { ar: 'مجلس كبير (4 في كل فريق)', en: 'Big gathering (4v4 teams)' },
    playerCount: 8,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1, 0, 1, 0, 1],
  },
];

export const DEFAULT_FAMILY_FEUD_RULES: FamilyFeudRules = {
  hostMode: 'auto',
  roundCount: 4,
  turnTimerSeconds: 20,
  category: 'all',
  teamAName: 'الفريق أ',
  teamBName: 'الفريق ب',
};

const VALID_CATEGORIES = new Set<FamilyFeudCategory>([
  'all',
  'daily',
  'food',
  'family',
  'travel',
  'tech',
  'occasions',
  'work',
  'culture',
]);

export function normalizeFamilyFeudRules(raw: Record<string, unknown>): FamilyFeudRules {
  const hostMode = raw.hostMode === 'human' ? 'human' : 'auto';
  const rcNum = Number(raw.roundCount);
  const roundCount = rcNum === 3 || rcNum === 4 || rcNum === 5 ? rcNum : 4;
  const timerNum = Number(raw.turnTimerSeconds);
  const turnTimerSeconds =
    timerNum === 0 || timerNum === 15 || timerNum === 20 || timerNum === 30 ? timerNum : 20;
  const category = VALID_CATEGORIES.has(raw.category as FamilyFeudCategory)
    ? (raw.category as FamilyFeudCategory)
    : 'all';
  const teamAName =
    typeof raw.teamAName === 'string' && raw.teamAName.trim()
      ? raw.teamAName.trim().slice(0, 24)
      : 'الفريق أ';
  const teamBName =
    typeof raw.teamBName === 'string' && raw.teamBName.trim()
      ? raw.teamBName.trim().slice(0, 24)
      : 'الفريق ب';

  return {
    hostMode,
    roundCount,
    turnTimerSeconds,
    category,
    teamAName,
    teamBName,
  };
}

function getMultiplierForRound(roundIndex: number, totalRounds: number): number {
  if (totalRounds === 3) {
    if (roundIndex === 0) return 1;
    if (roundIndex === 1) return 2;
    return 3;
  }
  if (totalRounds === 5) {
    if (roundIndex <= 1) return 1;
    if (roundIndex <= 3) return 2;
    return 3;
  }
  // Standard 4 rounds: 1x, 1x, 2x, 3x
  if (roundIndex <= 1) return 1;
  if (roundIndex === 2) return 2;
  return 3;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function pickQuestion(
  category: FamilyFeudCategory,
  usedIds: string[],
  seed: number
): FamilyFeudQuestion {
  const pool = getQuestionsByCategory(category);
  const usedSet = new Set(usedIds);
  const unused = pool.filter((q) => !usedSet.has(q.id));
  const candidates = unused.length > 0 ? unused : pool.length > 0 ? pool : ALL_FAMILY_FEUD_QUESTIONS;
  const rng = seededRandom(seed);
  const idx = Math.floor(rng() * candidates.length);
  return candidates[idx];
}

function buildBoardAnswers(q: FamilyFeudQuestion): FamilyFeudBoardAnswer[] {
  const sorted = [...q.answers].sort((a, b) => b.points - a.points).slice(0, 8);
  return sorted.map((a, idx) => ({
    id: `${q.id}_a${idx + 1}`,
    rank: idx + 1,
    text: a.text,
    points: a.points,
    synonyms: a.synonyms,
    revealed: false,
    revealedByTeam: null,
  }));
}

function getTeamPlayers(players: FamilyFeudPlayer[], teamIndex: 0 | 1): FamilyFeudPlayer[] {
  return players.filter((p) => p.teamIndex === teamIndex).sort((a, b) => a.seatIndex - b.seatIndex);
}

function getFaceOffPlayer(state: FamilyFeudState, teamIndex: 0 | 1): FamilyFeudPlayer | null {
  const teamPlayers = getTeamPlayers(state.players, teamIndex);
  if (teamPlayers.length === 0) return null;
  const idx = state.faceOffTeamIndices[teamIndex] % teamPlayers.length;
  return teamPlayers[idx];
}

function getNextTurnPlayer(state: FamilyFeudState, teamIndex: 0 | 1): FamilyFeudPlayer | null {
  const teamPlayers = getTeamPlayers(state.players, teamIndex);
  if (teamPlayers.length === 0) return null;
  const idx = state.teamTurnCursors[teamIndex] % teamPlayers.length;
  return teamPlayers[idx];
}

function advanceTurnCursor(cursors: [number, number], teamIndex: 0 | 1): [number, number] {
  const next: [number, number] = [...cursors] as [number, number];
  next[teamIndex] = next[teamIndex] + 1;
  return next;
}

function revealAllRemaining(answers: FamilyFeudBoardAnswer[]): FamilyFeudBoardAnswer[] {
  return answers.map((a) => (a.revealed ? a : { ...a, revealed: true, revealedByTeam: null }));
}

function isRoundBoardCleared(answers: FamilyFeudBoardAnswer[]): boolean {
  return answers.every((a) => a.revealed);
}

function finishRound(
  state: FamilyFeudState,
  winnerTeam: 0 | 1,
  soundCue: FamilyFeudState['lastSoundCue'],
  feedback: { ar: string; en: string }
): FamilyFeudState {
  const nextScores: [number, number] = [...state.teamScores] as [number, number];
  nextScores[winnerTeam] += state.roundBank;
  return {
    ...state,
    phase: 'round_end',
    teamScores: nextScores,
    answers: revealAllRemaining(state.answers),
    activeTeam: null,
    activePlayerId: null,
    roundWinnerTeam: winnerTeam,
    roundPointsAwarded: state.roundBank,
    eventSeq: state.eventSeq + 1,
    lastSoundCue: soundCue,
    lastFeedback: feedback,
  };
}

export function createInitialFamilyFeudState(params: {
  modeId: string;
  rules: FamilyFeudRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
  seed?: number;
}): FamilyFeudState {
  const seed = params.seed ?? Date.now();
  const rules = normalizeFamilyFeudRules(params.rules as unknown as Record<string, unknown>);
  const players: FamilyFeudPlayer[] = params.players.map((p) => ({
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    seatIndex: p.seatIndex,
    teamIndex: p.teamIndex === 1 ? 1 : 0,
    color: p.color,
  }));

  const q = pickQuestion(rules.category, [], seed);

  return {
    gameId: 'family-feud',
    modeId: params.modeId,
    rules,
    players,
    humanHostPlayerId: null,
    phase: 'face_off_buzz',
    roundIndex: 0,
    totalRounds: rules.roundCount,
    multiplier: getMultiplierForRound(0, rules.roundCount),
    teamScores: [0, 0],
    roundBank: 0,
    strikes: 0,
    strikeFlashId: 0,
    eventSeq: 0,
    lastSoundCue: null,
    lastFeedback: {
      ar: 'مرحلة المواجهة: أسرع من يضغط الجرس يجيب أولاً!',
      en: 'Face-Off: First to buzz answers first!',
    },
    questionId: q.id,
    questionCategory: q.category,
    questionText: q.question,
    answers: buildBoardAnswers(q),
    usedQuestionIds: [q.id],
    faceOffTeamIndices: [0, 0],
    faceOffBuzzedTeam: null,
    faceOffFirstAnswerRank: null,
    faceOffSecondAnswerRank: null,
    faceOffWinnerTeam: null,
    controllingTeam: null,
    activeTeam: null,
    activePlayerId: null,
    teamTurnCursors: [0, 0],
    winnerTeamIndex: null,
    roundWinnerTeam: null,
    roundPointsAwarded: 0,
    seed,
  };
}

function getTeamDisplayName(state: FamilyFeudState, team: 0 | 1): string {
  return team === 0 ? state.rules.teamAName : state.rules.teamBName;
}

export function applyFamilyFeudAction(
  state: FamilyFeudState,
  playerId: string,
  action: FamilyFeudAction
): { state: FamilyFeudState; events: GameEngineEvent[]; error?: { ar: string; en: string } } {
  const actor = state.players.find((p) => p.id === playerId);
  const isHumanHost =
    state.rules.hostMode === 'human' &&
    (state.humanHostPlayerId === playerId || (!state.humanHostPlayerId && playerId === state.players[0]?.id));

  if (action.type === 'set_human_host') {
    if (state.rules.hostMode !== 'human') {
      return { state, events: [], error: { ar: 'وضع المقدم البشري غير مفعّل', en: 'Human host mode is not enabled' } };
    }
    return {
      state: { ...state, humanHostPlayerId: playerId },
      events: [],
    };
  }

  if (state.phase === 'finished') {
    return { state, events: [], error: { ar: 'انتهت المباراة بالفعل', en: 'Match already finished' } };
  }

  // Handle Human Host manual controls
  if (
    action.type === 'host_reveal_answer' ||
    action.type === 'host_strike' ||
    action.type === 'host_award_control' ||
    action.type === 'host_steal_result' ||
    action.type === 'host_skip_question'
  ) {
    if (state.rules.hostMode !== 'human') {
      return { state, events: [], error: { ar: 'هذه الصلاحية للمقدم البشري فقط', en: 'Human host only' } };
    }
    if (state.humanHostPlayerId && !isHumanHost) {
      return { state, events: [], error: { ar: 'المقدم فقط يمكنه التحكم باللوحة', en: 'Only the host can control the board' } };
    }

    if (action.type === 'host_skip_question') {
      if (state.phase === 'round_end') {
        return { state, events: [], error: { ar: 'الجولة انتهت بالفعل', en: 'Round already ended' } };
      }
      const nextSeed = state.seed + state.eventSeq + 17;
      const q = pickQuestion(state.rules.category, state.usedQuestionIds, nextSeed);
      return {
        state: {
          ...state,
          phase: 'face_off_buzz',
          roundBank: 0,
          strikes: 0,
          questionId: q.id,
          questionCategory: q.category,
          questionText: q.question,
          answers: buildBoardAnswers(q),
          usedQuestionIds: [...state.usedQuestionIds, q.id],
          faceOffBuzzedTeam: null,
          faceOffFirstAnswerRank: null,
          faceOffSecondAnswerRank: null,
          faceOffWinnerTeam: null,
          controllingTeam: null,
          activeTeam: null,
          activePlayerId: null,
          eventSeq: state.eventSeq + 1,
          lastSoundCue: null,
          lastFeedback: { ar: 'تم تغيير السؤال — استعدوا للمواجهة!', en: 'Question skipped — get ready for Face-Off!' },
          seed: nextSeed,
        },
        events: [],
      };
    }

    if (action.type === 'host_reveal_answer') {
      const idx = action.answerIndex;
      const target = state.answers[idx];
      if (!target || target.revealed) {
        return { state, events: [], error: { ar: 'الإجابة مكشوفة بالفعل أو غير صالحة', en: 'Invalid or already revealed answer' } };
      }
      const awardTeam = state.activeTeam ?? state.controllingTeam ?? state.faceOffBuzzedTeam ?? 0;
      const pts = target.points * state.multiplier;
      const nextAnswers = state.answers.map((a, i) =>
        i === idx ? { ...a, revealed: true, revealedByTeam: awardTeam } : a
      );
      const nextBank = state.roundBank + pts;

      if (state.phase === 'main_round' && isRoundBoardCleared(nextAnswers) && state.controllingTeam !== null) {
        const wonState = finishRound(
          { ...state, answers: nextAnswers, roundBank: nextBank },
          state.controllingTeam,
          'round_win',
          {
            ar: `كشف ${getTeamDisplayName(state, state.controllingTeam)} كل الإجابات وفاز بـ ${nextBank} نقطة!`,
            en: `${getTeamDisplayName(state, state.controllingTeam)} cleared the board for ${nextBank} pts!`,
          }
        );
        return {
          state: wonState,
          events: [{ type: 'safe', message: wonState.lastFeedback! }],
        };
      }

      if (state.phase === 'steal' && state.controllingTeam !== null) {
        const stealingTeam: 0 | 1 = state.controllingTeam === 0 ? 1 : 0;
        const wonState = finishRound(
          { ...state, answers: nextAnswers, roundBank: nextBank },
          stealingTeam,
          'steal_win',
          {
            ar: `نجحت السرقة! ${getTeamDisplayName(state, stealingTeam)} خطف ${nextBank} نقطة!`,
            en: `Steal succeeded! ${getTeamDisplayName(state, stealingTeam)} stole ${nextBank} pts!`,
          }
        );
        return { state: wonState, events: [{ type: 'eat', message: wonState.lastFeedback! }] };
      }

      return {
        state: {
          ...state,
          answers: nextAnswers,
          roundBank: nextBank,
          eventSeq: state.eventSeq + 1,
          lastSoundCue: 'correct',
          lastFeedback: { ar: `إجابة صحيحة: ${target.text} (+${pts})`, en: `Correct: ${target.text} (+${pts})` },
        },
        events: [{ type: 'safe', message: { ar: target.text, en: target.text } }],
      };
    }

    if (action.type === 'host_award_control') {
      const team = action.teamIndex;
      return {
        state: {
          ...state,
          phase: 'play_or_pass',
          faceOffWinnerTeam: team,
          activeTeam: team,
          activePlayerId: getFaceOffPlayer(state, team)?.id ?? null,
          eventSeq: state.eventSeq + 1,
          lastSoundCue: 'correct',
          lastFeedback: {
            ar: `${getTeamDisplayName(state, team)} فاز بالمواجهة! اختر اللعب أو التمرير`,
            en: `${getTeamDisplayName(state, team)} won the Face-Off! Play or Pass?`,
          },
        },
        events: [],
      };
    }

    if (action.type === 'host_strike') {
      if (state.phase === 'steal' && state.controllingTeam !== null) {
        const lostState = finishRound(
          state,
          state.controllingTeam,
          'steal_fail',
          {
            ar: `فشلت السرقة! ${getTeamDisplayName(state, state.controllingTeam)} احتفظ بـ ${state.roundBank} نقطة`,
            en: `Steal failed! ${getTeamDisplayName(state, state.controllingTeam)} keeps ${state.roundBank} pts`,
          }
        );
        return { state: lostState, events: [] };
      }

      const nextStrikes = Math.min(3, state.strikes + 1);
      if (nextStrikes >= 3 && state.controllingTeam !== null) {
        const stealingTeam: 0 | 1 = state.controllingTeam === 0 ? 1 : 0;
        return {
          state: {
            ...state,
            strikes: 3,
            strikeFlashId: state.strikeFlashId + 1,
            phase: 'steal',
            activeTeam: stealingTeam,
            activePlayerId: getNextTurnPlayer(state, stealingTeam)?.id ?? null,
            eventSeq: state.eventSeq + 1,
            lastSoundCue: 'strike',
            lastFeedback: {
              ar: `3 أخطاء! فرصة السرقة لـ ${getTeamDisplayName(state, stealingTeam)}`,
              en: `3 Strikes! Steal opportunity for ${getTeamDisplayName(state, stealingTeam)}`,
            },
          },
          events: [{ type: 'burn', message: { ar: '3 أخطاء! فرصة سرقة', en: '3 Strikes! Steal chance' } }],
        };
      }

      return {
        state: {
          ...state,
          strikes: nextStrikes,
          strikeFlashId: state.strikeFlashId + 1,
          eventSeq: state.eventSeq + 1,
          lastSoundCue: 'strike',
          lastFeedback: { ar: `خطأ! (${nextStrikes}/3)`, en: `Strike! (${nextStrikes}/3)` },
        },
        events: [{ type: 'burn', message: { ar: 'خطأ!', en: 'Strike!' } }],
      };
    }

    if (action.type === 'host_steal_result' && state.phase === 'steal' && state.controllingTeam !== null) {
      const stealingTeam: 0 | 1 = state.controllingTeam === 0 ? 1 : 0;
      const winner = action.success ? stealingTeam : state.controllingTeam;
      const wonState = finishRound(
        state,
        winner,
        action.success ? 'steal_win' : 'steal_fail',
        action.success
          ? {
              ar: `نجحت السرقة! ${getTeamDisplayName(state, stealingTeam)} خطف ${state.roundBank} نقطة!`,
              en: `Steal succeeded! ${getTeamDisplayName(state, stealingTeam)} stole ${state.roundBank} pts!`,
            }
          : {
              ar: `فشلت السرقة! ${getTeamDisplayName(state, state.controllingTeam)} احتفظ بـ ${state.roundBank} نقطة`,
              en: `Steal failed! ${getTeamDisplayName(state, state.controllingTeam)} keeps ${state.roundBank} pts`,
            }
      );
      return { state: wonState, events: [] };
    }
  }

  // Standard Gameplay Actions
  if (action.type === 'buzz') {
    if (state.phase !== 'face_off_buzz') {
      return { state, events: [], error: { ar: 'الجرس متاح في مرحلة المواجهة فقط', en: 'Buzzer only active in Face-Off' } };
    }
    const team: 0 | 1 =
      action.teamIndex === 0 || action.teamIndex === 1
        ? action.teamIndex
        : actor
        ? actor.teamIndex
        : 0;
    const faceOffPlayer = actor && actor.teamIndex === team ? actor : getFaceOffPlayer(state, team);

    return {
      state: {
        ...state,
        phase: 'face_off_answer',
        faceOffBuzzedTeam: team,
        activeTeam: team,
        activePlayerId: faceOffPlayer?.id ?? null,
        eventSeq: state.eventSeq + 1,
        lastSoundCue: 'buzz',
        lastFeedback: {
          ar: `${getTeamDisplayName(state, team)} ضغط الجرس أولاً!`,
          en: `${getTeamDisplayName(state, team)} buzzed first!`,
        },
      },
      events: [],
    };
  }

  if (action.type === 'choose_play_or_pass') {
    if (state.phase !== 'play_or_pass' || state.faceOffWinnerTeam === null) {
      return { state, events: [], error: { ar: 'لا يمكن اختيار اللعب أو التمرير الآن', en: 'Not in Play/Pass phase' } };
    }
    const controllingTeam: 0 | 1 =
      action.choice === 'play' ? state.faceOffWinnerTeam : state.faceOffWinnerTeam === 0 ? 1 : 0;
    const firstTurnPlayer = getNextTurnPlayer(state, controllingTeam);
    return {
      state: {
        ...state,
        phase: 'main_round',
        controllingTeam,
        activeTeam: controllingTeam,
        activePlayerId: firstTurnPlayer?.id ?? null,
        strikes: 0,
        eventSeq: state.eventSeq + 1,
        lastSoundCue: null,
        lastFeedback: {
          ar: `${getTeamDisplayName(state, controllingTeam)} يلعب الجولة الآن!`,
          en: `${getTeamDisplayName(state, controllingTeam)} is playing the round!`,
        },
      },
      events: [],
    };
  }

  if (action.type === 'submit_answer') {
    const guess = action.text.trim();
    if (!guess) {
      return { state, events: [], error: { ar: 'اكتب إجابة أولاً', en: 'Please enter an answer' } };
    }

    const matchIdx = findMatchingAnswerIndex(guess, state.answers);

    // 1. Face-Off First Answer
    if (state.phase === 'face_off_answer' && state.activeTeam !== null) {
      const currentTeam = state.activeTeam;
      const otherTeam: 0 | 1 = currentTeam === 0 ? 1 : 0;
      const otherPlayer = getFaceOffPlayer(state, otherTeam);

      if (matchIdx === 0) {
        const ans = state.answers[0];
        const pts = ans.points * state.multiplier;
        const nextAnswers = state.answers.map((a, i) =>
          i === 0 ? { ...a, revealed: true, revealedByTeam: currentTeam } : a
        );
        return {
          state: {
            ...state,
            answers: nextAnswers,
            roundBank: state.roundBank + pts,
            faceOffWinnerTeam: currentTeam,
            phase: 'play_or_pass',
            activeTeam: currentTeam,
            activePlayerId: getFaceOffPlayer(state, currentTeam)?.id ?? null,
            eventSeq: state.eventSeq + 1,
            lastSoundCue: 'correct',
            lastFeedback: {
              ar: `الإجابة رقم 1! (${ans.text}) — ${getTeamDisplayName(state, currentTeam)} يفوز بالمواجهة!`,
              en: `Top answer #1! (${ans.text}) — ${getTeamDisplayName(state, currentTeam)} wins Face-Off!`,
            },
          },
          events: [{ type: 'safe', message: { ar: ans.text, en: ans.text } }],
        };
      }

      if (matchIdx > 0) {
        const ans = state.answers[matchIdx];
        const pts = ans.points * state.multiplier;
        const nextAnswers = state.answers.map((a, i) =>
          i === matchIdx ? { ...a, revealed: true, revealedByTeam: currentTeam } : a
        );
        return {
          state: {
            ...state,
            answers: nextAnswers,
            roundBank: state.roundBank + pts,
            faceOffFirstAnswerRank: matchIdx,
            phase: 'face_off_rebuttal',
            activeTeam: otherTeam,
            activePlayerId: otherPlayer?.id ?? null,
            eventSeq: state.eventSeq + 1,
            lastSoundCue: 'correct',
            lastFeedback: {
              ar: `إجابة صحيحة (${ans.text}) بالمركز ${matchIdx + 1}! دور ${getTeamDisplayName(state, otherTeam)} للرد`,
              en: `Correct (${ans.text}) at #${matchIdx + 1}! ${getTeamDisplayName(state, otherTeam)} can beat it`,
            },
          },
          events: [{ type: 'safe', message: { ar: ans.text, en: ans.text } }],
        };
      }

      // Missed first face-off answer
      return {
        state: {
          ...state,
          faceOffFirstAnswerRank: null,
          phase: 'face_off_rebuttal',
          activeTeam: otherTeam,
          activePlayerId: otherPlayer?.id ?? null,
          strikeFlashId: state.strikeFlashId + 1,
          eventSeq: state.eventSeq + 1,
          lastSoundCue: 'strike',
          lastFeedback: {
            ar: `إجابة غير موجودة! الفرصة لـ ${getTeamDisplayName(state, otherTeam)}`,
            en: `Not on the board! Chance for ${getTeamDisplayName(state, otherTeam)}`,
          },
        },
        events: [{ type: 'burn', message: { ar: 'إجابة خاطئة', en: 'Strike!' } }],
      };
    }

    // 2. Face-Off Rebuttal Answer
    if (state.phase === 'face_off_rebuttal' && state.activeTeam !== null) {
      const currentTeam = state.activeTeam;
      const firstTeam: 0 | 1 = currentTeam === 0 ? 1 : 0;

      if (matchIdx !== -1) {
        const ans = state.answers[matchIdx];
        const pts = ans.points * state.multiplier;
        const nextAnswers = state.answers.map((a, i) =>
          i === matchIdx ? { ...a, revealed: true, revealedByTeam: currentTeam } : a
        );
        const currentWon =
          state.faceOffFirstAnswerRank === null || matchIdx < state.faceOffFirstAnswerRank;
        const winnerTeam = currentWon ? currentTeam : firstTeam;
        return {
          state: {
            ...state,
            answers: nextAnswers,
            roundBank: state.roundBank + pts,
            faceOffSecondAnswerRank: matchIdx,
            faceOffWinnerTeam: winnerTeam,
            phase: 'play_or_pass',
            activeTeam: winnerTeam,
            activePlayerId: getFaceOffPlayer(state, winnerTeam)?.id ?? null,
            eventSeq: state.eventSeq + 1,
            lastSoundCue: 'correct',
            lastFeedback: {
              ar: `${ans.text} (+${pts})! ${getTeamDisplayName(state, winnerTeam)} يفوز بالمواجهة`,
              en: `${ans.text} (+${pts})! ${getTeamDisplayName(state, winnerTeam)} wins Face-Off`,
            },
          },
          events: [{ type: 'safe', message: { ar: ans.text, en: ans.text } }],
        };
      }

      // Second player missed
      if (state.faceOffFirstAnswerRank !== null) {
        return {
          state: {
            ...state,
            faceOffWinnerTeam: firstTeam,
            phase: 'play_or_pass',
            activeTeam: firstTeam,
            activePlayerId: getFaceOffPlayer(state, firstTeam)?.id ?? null,
            strikeFlashId: state.strikeFlashId + 1,
            eventSeq: state.eventSeq + 1,
            lastSoundCue: 'strike',
            lastFeedback: {
              ar: `خطأ! ${getTeamDisplayName(state, firstTeam)} يفوز بالمواجهة`,
              en: `Strike! ${getTeamDisplayName(state, firstTeam)} wins Face-Off`,
            },
          },
          events: [],
        };
      }

      // Both missed -> next pair of players buzz!
      const nextIndices: [number, number] = [
        state.faceOffTeamIndices[0] + 1,
        state.faceOffTeamIndices[1] + 1,
      ];
      return {
        state: {
          ...state,
          phase: 'face_off_buzz',
          faceOffTeamIndices: nextIndices,
          faceOffBuzzedTeam: null,
          faceOffFirstAnswerRank: null,
          faceOffSecondAnswerRank: null,
          activeTeam: null,
          activePlayerId: null,
          strikeFlashId: state.strikeFlashId + 1,
          eventSeq: state.eventSeq + 1,
          lastSoundCue: 'strike',
          lastFeedback: {
            ar: 'كلا الفريقين أخطأ! اضغطوا الجرس من جديد',
            en: 'Both missed! Buzz in again',
          },
        },
        events: [],
      };
    }

    // 3. Main Round Answer
    if (state.phase === 'main_round' && state.controllingTeam !== null) {
      const team = state.controllingTeam;
      const nextCursors = advanceTurnCursor(state.teamTurnCursors, team);
      const nextPlayer = getNextTurnPlayer({ ...state, teamTurnCursors: nextCursors }, team);

      if (matchIdx !== -1) {
        const ans = state.answers[matchIdx];
        const pts = ans.points * state.multiplier;
        const nextAnswers = state.answers.map((a, i) =>
          i === matchIdx ? { ...a, revealed: true, revealedByTeam: team } : a
        );
        const nextBank = state.roundBank + pts;

        if (isRoundBoardCleared(nextAnswers)) {
          const wonState = finishRound(
            { ...state, answers: nextAnswers, roundBank: nextBank, teamTurnCursors: nextCursors },
            team,
            'round_win',
            {
              ar: `رائع! ${getTeamDisplayName(state, team)} كشف جميع الإجابات وفاز بـ ${nextBank} نقطة!`,
              en: `Board cleared! ${getTeamDisplayName(state, team)} wins ${nextBank} pts!`,
            }
          );
          return { state: wonState, events: [{ type: 'safe', message: wonState.lastFeedback! }] };
        }

        return {
          state: {
            ...state,
            answers: nextAnswers,
            roundBank: nextBank,
            teamTurnCursors: nextCursors,
            activePlayerId: nextPlayer?.id ?? null,
            eventSeq: state.eventSeq + 1,
            lastSoundCue: 'correct',
            lastFeedback: {
              ar: `صحيح! ${ans.text} (+${pts} نقطة)`,
              en: `Correct! ${ans.text} (+${pts} pts)`,
            },
          },
          events: [{ type: 'safe', message: { ar: ans.text, en: ans.text } }],
        };
      }

      // Main round strike
      const nextStrikes = state.strikes + 1;
      if (nextStrikes >= 3) {
        const stealingTeam: 0 | 1 = team === 0 ? 1 : 0;
        const stealPlayer = getNextTurnPlayer(state, stealingTeam);
        return {
          state: {
            ...state,
            strikes: 3,
            strikeFlashId: state.strikeFlashId + 1,
            phase: 'steal',
            activeTeam: stealingTeam,
            activePlayerId: stealPlayer?.id ?? null,
            teamTurnCursors: nextCursors,
            eventSeq: state.eventSeq + 1,
            lastSoundCue: 'strike',
            lastFeedback: {
              ar: `3 أخطاء! فرصة السرقة لـ ${getTeamDisplayName(state, stealingTeam)} بإجابة واحدة فقط!`,
              en: `3 Strikes! ${getTeamDisplayName(state, stealingTeam)} gets 1 shot to steal!`,
            },
          },
          events: [{ type: 'burn', message: { ar: '3 أخطاء! فرصة سرقة', en: '3 Strikes! Steal chance' } }],
        };
      }

      return {
        state: {
          ...state,
          strikes: nextStrikes,
          strikeFlashId: state.strikeFlashId + 1,
          teamTurnCursors: nextCursors,
          activePlayerId: nextPlayer?.id ?? null,
          eventSeq: state.eventSeq + 1,
          lastSoundCue: 'strike',
          lastFeedback: {
            ar: `إجابة غير موجودة! (${nextStrikes}/3)`,
            en: `Not on the board! (${nextStrikes}/3)`,
          },
        },
        events: [{ type: 'burn', message: { ar: 'خطأ!', en: 'Strike!' } }],
      };
    }

    // 4. Steal Phase Answer
    if (state.phase === 'steal' && state.controllingTeam !== null) {
      const stealingTeam: 0 | 1 = state.controllingTeam === 0 ? 1 : 0;
      if (matchIdx !== -1) {
        const ans = state.answers[matchIdx];
        const pts = ans.points * state.multiplier;
        const nextAnswers = state.answers.map((a, i) =>
          i === matchIdx ? { ...a, revealed: true, revealedByTeam: stealingTeam } : a
        );
        const nextBank = state.roundBank + pts;
        const wonState = finishRound(
          { ...state, answers: nextAnswers, roundBank: nextBank },
          stealingTeam,
          'steal_win',
          {
            ar: `سرقة ناجحة! (${ans.text}) — ${getTeamDisplayName(state, stealingTeam)} خطف ${nextBank} نقطة!`,
            en: `Steal successful! (${ans.text}) — ${getTeamDisplayName(state, stealingTeam)} steals ${nextBank} pts!`,
          }
        );
        return { state: wonState, events: [{ type: 'eat', message: wonState.lastFeedback! }] };
      }

      const lostState = finishRound(
        { ...state, strikeFlashId: state.strikeFlashId + 1 },
        state.controllingTeam,
        'steal_fail',
        {
          ar: `فشلت السرقة! ${getTeamDisplayName(state, state.controllingTeam)} يحتفظ بـ ${state.roundBank} نقطة`,
          en: `Steal failed! ${getTeamDisplayName(state, state.controllingTeam)} keeps ${state.roundBank} pts`,
        }
      );
      return { state: lostState, events: [{ type: 'burn', message: lostState.lastFeedback! }] };
    }

    return { state, events: [], error: { ar: 'لا يمكن إرسال إجابة في هذه المرحلة', en: 'Cannot submit answer now' } };
  }

  if (action.type === 'next_round') {
    if (state.phase !== 'round_end') {
      return { state, events: [], error: { ar: 'الجولة لم تنته بعد', en: 'Round has not ended yet' } };
    }
    const nextRoundIndex = state.roundIndex + 1;
    if (nextRoundIndex >= state.totalRounds) {
      const winnerTeamIndex: 0 | 1 | null =
        state.teamScores[0] > state.teamScores[1]
          ? 0
          : state.teamScores[1] > state.teamScores[0]
          ? 1
          : null;
      const winMsg =
        winnerTeamIndex !== null
          ? {
              ar: `انتهت المباراة! الفائز: ${getTeamDisplayName(state, winnerTeamIndex)}`,
              en: `Match Over! Winner: ${getTeamDisplayName(state, winnerTeamIndex)}`,
            }
          : { ar: 'انتهت المباراة بالتعادل!', en: 'Match ended in a tie!' };
      return {
        state: {
          ...state,
          phase: 'finished',
          winnerTeamIndex,
          eventSeq: state.eventSeq + 1,
          lastSoundCue: 'match_win',
          lastFeedback: winMsg,
        },
        events: [{ type: 'win', message: winMsg }],
      };
    }

    const nextSeed = state.seed + nextRoundIndex * 97 + state.eventSeq;
    const q = pickQuestion(state.rules.category, state.usedQuestionIds, nextSeed);
    const mult = getMultiplierForRound(nextRoundIndex, state.totalRounds);

    return {
      state: {
        ...state,
        phase: 'face_off_buzz',
        roundIndex: nextRoundIndex,
        multiplier: mult,
        roundBank: 0,
        strikes: 0,
        questionId: q.id,
        questionCategory: q.category,
        questionText: q.question,
        answers: buildBoardAnswers(q),
        usedQuestionIds: [...state.usedQuestionIds, q.id],
        faceOffTeamIndices: [state.faceOffTeamIndices[0] + 1, state.faceOffTeamIndices[1] + 1],
        faceOffBuzzedTeam: null,
        faceOffFirstAnswerRank: null,
        faceOffSecondAnswerRank: null,
        faceOffWinnerTeam: null,
        controllingTeam: null,
        activeTeam: null,
        activePlayerId: null,
        roundWinnerTeam: null,
        roundPointsAwarded: 0,
        eventSeq: state.eventSeq + 1,
        lastSoundCue: null,
        lastFeedback: {
          ar: `الجولة ${nextRoundIndex + 1} (${mult}x) — استعدوا للمواجهة!`,
          en: `Round ${nextRoundIndex + 1} (${mult}x) — Get ready for Face-Off!`,
        },
        seed: nextSeed,
      },
      events: [],
    };
  }

  return { state, events: [] };
}

export function resolveFamilyFeudTimeout(state: FamilyFeudState): {
  state: FamilyFeudState;
  events: GameEngineEvent[];
} {
  if (
    state.phase === 'face_off_answer' ||
    state.phase === 'face_off_rebuttal' ||
    state.phase === 'main_round' ||
    state.phase === 'steal'
  ) {
    // Submitting an impossible token guarantees a miss/strike
    const res = applyFamilyFeudAction(state, state.activePlayerId ?? state.players[0]?.id ?? '', {
      type: 'submit_answer',
      text: '__timeout__',
    });
    return { state: res.state, events: res.events };
  }
  return { state, events: [] };
}

export function sanitizeFamilyFeudState(
  state: FamilyFeudState,
  viewerPlayerId: string | null
): SanitizedFamilyFeudState {
  const canSeeHidden =
    state.phase === 'round_end' ||
    state.phase === 'finished' ||
    (state.rules.hostMode === 'human' &&
      viewerPlayerId !== null &&
      (state.humanHostPlayerId === viewerPlayerId ||
        (!state.humanHostPlayerId && viewerPlayerId === state.players[0]?.id)));

  return {
    ...state,
    answers: state.answers.map((a) => ({
      id: a.id,
      rank: a.rank,
      text: a.revealed || canSeeHidden ? a.text : '',
      points: a.revealed || canSeeHidden ? a.points : 0,
      revealed: a.revealed,
      revealedByTeam: a.revealedByTeam,
    })),
  };
}
