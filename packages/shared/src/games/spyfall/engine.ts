import type { GameEngineEvent, GameMatchSummary } from '../../types/game-plugin.js';
import type { LocalizedText } from '../../types/platform.js';
import type {
  SanitizedSpyfallState,
  SpyfallAction,
  SpyfallCategoryId,
  SpyfallPlayer,
  SpyfallRules,
  SpyfallState,
} from './types.js';
import {
  isSpyfallGuessMatch,
  SPYFALL_CATEGORY_LABELS,
  SPYFALL_WORD_BANK,
} from './words.js';

export const DEFAULT_SPYFALL_RULES: SpyfallRules = {
  imposterCount: 'auto',
  roundMinutes: '5',
  category: 'all',
  showCategoryToImposter: true,
  guessMode: 'choices',
  questionTurnTracker: true,
  onTimerExpire: 'start_voting',
  allowCustomWords: true,
};

export function normalizeSpyfallRules(raw: Record<string, unknown>): SpyfallRules {
  const imposterCount =
    raw.imposterCount === '1' || raw.imposterCount === '2' || raw.imposterCount === 'auto'
      ? raw.imposterCount
      : DEFAULT_SPYFALL_RULES.imposterCount;

  const roundMinutes =
    raw.roundMinutes === '3' ||
    raw.roundMinutes === '5' ||
    raw.roundMinutes === '8' ||
    raw.roundMinutes === '10'
      ? raw.roundMinutes
      : DEFAULT_SPYFALL_RULES.roundMinutes;

  const validCats = new Set([
    'all',
    'places',
    'jobs',
    'food',
    'movies',
    'animals',
    'countries',
    'sports',
    'general',
    'custom',
  ]);
  const category =
    typeof raw.category === 'string' && validCats.has(raw.category)
      ? (raw.category as SpyfallRules['category'])
      : DEFAULT_SPYFALL_RULES.category;

  const guessMode =
    raw.guessMode === 'choices' || raw.guessMode === 'text'
      ? raw.guessMode
      : DEFAULT_SPYFALL_RULES.guessMode;

  const onTimerExpire =
    raw.onTimerExpire === 'start_voting' || raw.onTimerExpire === 'imposter_wins'
      ? raw.onTimerExpire
      : DEFAULT_SPYFALL_RULES.onTimerExpire;

  return {
    imposterCount,
    roundMinutes,
    category,
    showCategoryToImposter:
      typeof raw.showCategoryToImposter === 'boolean'
        ? raw.showCategoryToImposter
        : DEFAULT_SPYFALL_RULES.showCategoryToImposter,
    guessMode,
    questionTurnTracker:
      typeof raw.questionTurnTracker === 'boolean'
        ? raw.questionTurnTracker
        : DEFAULT_SPYFALL_RULES.questionTurnTracker,
    onTimerExpire,
    allowCustomWords:
      typeof raw.allowCustomWords === 'boolean'
        ? raw.allowCustomWords
        : DEFAULT_SPYFALL_RULES.allowCustomWords,
  };
}

function createRng(seed?: number): () => number {
  if (seed === undefined) return Math.random;
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function resolveImposterCount(rule: SpyfallRules['imposterCount'], playerCount: number): number {
  if (playerCount <= 3) return 1;
  const maxAllowed = Math.max(1, playerCount - 2);
  if (rule === '1') return 1;
  if (rule === '2') return Math.min(2, maxAllowed);
  // auto
  return playerCount >= 6 ? Math.min(2, maxAllowed) : 1;
}

function pickWordAndChoices(
  categoryRule: SpyfallRules['category'],
  customWords: LocalizedText[],
  rng: () => number
): {
  categoryId: SpyfallCategoryId;
  categoryLabel: LocalizedText;
  secretWord: LocalizedText;
  guessChoices: LocalizedText[];
} {
  if (categoryRule === 'custom' && customWords.length > 0) {
    const shuffledCustom = shuffle(customWords, rng);
    const secretWord = shuffledCustom[0];
    const others = shuffledCustom.slice(1, 8);
    if (others.length < 7) {
      const fillers = shuffle(
        SPYFALL_WORD_BANK.filter(
          (e) => e.word.ar !== secretWord.ar && !others.some((o) => o.ar === e.word.ar)
        ),
        rng
      )
        .slice(0, 7 - others.length)
        .map((e) => e.word);
      others.push(...fillers);
    }
    return {
      categoryId: 'custom',
      categoryLabel: SPYFALL_CATEGORY_LABELS.custom,
      secretWord,
      guessChoices: shuffle([secretWord, ...others], rng),
    };
  }

  const pool =
    categoryRule === 'all' || categoryRule === 'custom'
      ? SPYFALL_WORD_BANK
      : SPYFALL_WORD_BANK.filter((w) => w.category === categoryRule);

  const chosen = pool[Math.floor(rng() * pool.length)] ?? SPYFALL_WORD_BANK[0];
  const sameCategoryPool = SPYFALL_WORD_BANK.filter(
    (w) => w.category === chosen.category && w.id !== chosen.id
  );
  const distractors = shuffle(sameCategoryPool, rng)
    .slice(0, 7)
    .map((w) => w.word);

  return {
    categoryId: chosen.category,
    categoryLabel: SPYFALL_CATEGORY_LABELS[chosen.category],
    secretWord: chosen.word,
    guessChoices: shuffle([chosen.word, ...distractors], rng),
  };
}

function buildRoundState(params: {
  players: SpyfallPlayer[];
  rules: SpyfallRules;
  roundNumber: number;
  customWords: LocalizedText[];
  seed?: number;
}): SpyfallState {
  const rng = createRng(params.seed);
  const resetPlayers: SpyfallPlayer[] = params.players.map((p) => ({
    ...p,
    eliminated: false,
    readyForDiscussion: false,
  }));

  const imposterCount = resolveImposterCount(params.rules.imposterCount, resetPlayers.length);
  const shuffledIds = shuffle(
    resetPlayers.map((p) => p.id),
    rng
  );
  const imposterIds = shuffledIds.slice(0, imposterCount);

  const picked = pickWordAndChoices(params.rules.category, params.customWords, rng);
  const roundMinutesNum = Number(params.rules.roundMinutes) || 5;
  const discussionDurationSec = Math.max(60, roundMinutesNum * 60);

  const askerIndex = Math.floor(rng() * resetPlayers.length);
  const targetIndex = (askerIndex + 1) % resetPlayers.length;

  return {
    phase: 'reveal',
    players: resetPlayers,
    rules: params.rules,
    roundNumber: params.roundNumber,
    categoryId: picked.categoryId,
    categoryLabel: picked.categoryLabel,
    secretWord: picked.secretWord,
    guessChoices: picked.guessChoices,
    imposterIds,
    eliminatedImposterIds: [],
    localRevealIndex: 0,
    discussionDurationSec,
    discussionEndsAt: null,
    discussionRemainingMs: discussionDurationSec * 1000,
    askerIndex,
    targetIndex,
    voteRound: 1,
    votes: {},
    localVoteIndex: 0,
    lastVoteSummary: null,
    guessingImposterId: null,
    imposterGuessText: null,
    imposterGuessCorrect: null,
    winnerRole: null,
    winReason: null,
    winnerPlayerIds: [],
    customWords: params.customWords,
  };
}

export function createInitialSpyfallState(params: {
  modeId: string;
  rules: SpyfallRules;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
  seed?: number;
}): SpyfallState {
  const players: SpyfallPlayer[] = [...params.players]
    .sort((a, b) => a.seatIndex - b.seatIndex)
    .map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      seatIndex: p.seatIndex,
      eliminated: false,
      readyForDiscussion: false,
    }));

  return buildRoundState({
    players,
    rules: params.rules,
    roundNumber: 1,
    customWords: [],
    seed: params.seed,
  });
}

function getAlivePlayers(state: SpyfallState): SpyfallPlayer[] {
  return state.players.filter((p) => !p.eliminated);
}

function nextAlivePlayerIndex(state: SpyfallState, currentIdx: number): number {
  const n = state.players.length;
  for (let offset = 1; offset <= n; offset++) {
    const idx = (currentIdx + offset) % n;
    if (!state.players[idx].eliminated) return idx;
  }
  return currentIdx;
}

export function applySpyfallAction(
  state: SpyfallState,
  playerId: string,
  action: SpyfallAction
): { state: SpyfallState; events: GameEngineEvent[]; error?: LocalizedText } {
  const actor = state.players.find((p) => p.id === playerId);

  switch (action.type) {
    case 'next_local_reveal': {
      if (state.phase !== 'reveal') {
        return { state, events: [], error: { ar: 'اللعبة ليست في مرحلة كشف الأدوار', en: 'Not in reveal phase' } };
      }
      const nextIdx = state.localRevealIndex + 1;
      if (nextIdx >= state.players.length) {
        const now = Date.now();
        return {
          state: {
            ...state,
            phase: 'discussion',
            localRevealIndex: nextIdx,
            discussionEndsAt: now + state.discussionDurationSec * 1000,
            discussionRemainingMs: state.discussionDurationSec * 1000,
          },
          events: [
            {
              type: 'deal',
              message: { ar: 'تم توزيع الأدوار! بدأ وقت النقاش والأسئلة.', en: 'Roles dealt! Discussion timer started.' },
            },
          ],
        };
      }
      return {
        state: { ...state, localRevealIndex: nextIdx },
        events: [{ type: 'move', actorId: playerId, message: { ar: 'تم تمرير البطاقة', en: 'Card passed' } }],
      };
    }

    case 'ready_for_discussion': {
      if (state.phase !== 'reveal') {
        return { state, events: [] };
      }
      const updatedPlayers = state.players.map((p) =>
        p.id === playerId ? { ...p, readyForDiscussion: true } : p
      );
      const allReady = updatedPlayers.every((p) => p.readyForDiscussion);
      if (allReady) {
        const now = Date.now();
        return {
          state: {
            ...state,
            players: updatedPlayers,
            phase: 'discussion',
            discussionEndsAt: now + state.discussionDurationSec * 1000,
            discussionRemainingMs: state.discussionDurationSec * 1000,
          },
          events: [
            {
              type: 'deal',
              message: { ar: 'الجميع جاهز! بدأ وقت النقاش.', en: 'Everyone is ready! Discussion started.' },
            },
          ],
        };
      }
      return {
        state: { ...state, players: updatedPlayers },
        events: [{ type: 'safe', actorId: playerId, message: { ar: 'جاهز للنقاش', en: 'Ready for discussion' } }],
      };
    }

    case 'start_discussion': {
      if (state.phase !== 'reveal') return { state, events: [] };
      const now = Date.now();
      return {
        state: {
          ...state,
          phase: 'discussion',
          discussionEndsAt: now + state.discussionDurationSec * 1000,
          discussionRemainingMs: state.discussionDurationSec * 1000,
        },
        events: [
          {
            type: 'deal',
            actorId: playerId,
            message: { ar: 'بدأ وقت النقاش والأسئلة!', en: 'Discussion started!' },
          },
        ],
      };
    }

    case 'next_question_turn': {
      if (state.phase !== 'discussion') return { state, events: [] };
      const nextAsker = nextAlivePlayerIndex(state, state.askerIndex);
      let nextTarget = nextAlivePlayerIndex(state, nextAsker);
      if (nextTarget === nextAsker) {
        nextTarget = nextAlivePlayerIndex(state, nextAsker + 1);
      }
      return {
        state: {
          ...state,
          askerIndex: nextAsker,
          targetIndex: nextTarget,
        },
        events: [{ type: 'move', actorId: playerId, message: { ar: 'تبديل دور السؤال', en: 'Next question turn' } }],
      };
    }

    case 'extend_timer': {
      if (state.phase !== 'discussion' || !state.discussionEndsAt) return { state, events: [] };
      const extraMs = (action.extraSeconds ?? 120) * 1000;
      return {
        state: {
          ...state,
          discussionEndsAt: state.discussionEndsAt + extraMs,
        },
        events: [
          {
            type: 'safe',
            actorId: playerId,
            message: { ar: 'تم تمديد وقت النقاش دقيقتين', en: 'Extended discussion by 2 minutes' },
          },
        ],
      };
    }

    case 'start_voting': {
      if (state.phase !== 'discussion') return { state, events: [] };
      const remaining = state.discussionEndsAt
        ? Math.max(0, state.discussionEndsAt - Date.now())
        : state.discussionRemainingMs;
      return {
        state: {
          ...state,
          phase: 'voting',
          discussionEndsAt: null,
          discussionRemainingMs: remaining,
          votes: {},
          localVoteIndex: 0,
          voteRound: 1,
          lastVoteSummary: null,
        },
        events: [
          {
            type: 'move',
            actorId: playerId,
            message: { ar: 'توقف المؤقّت — بدأت مرحلة التصويت!', en: 'Timer stopped — voting phase started!' },
          },
        ],
      };
    }

    case 'timeout_discussion': {
      if (state.phase !== 'discussion') return { state, events: [] };
      if (state.rules.onTimerExpire === 'imposter_wins') {
        return {
          state: {
            ...state,
            phase: 'finished',
            discussionEndsAt: null,
            discussionRemainingMs: 0,
            winnerRole: 'imposter',
            winReason: 'timer_expired',
            winnerPlayerIds: [...state.imposterIds],
          },
          events: [
            {
              type: 'win',
              message: {
                ar: 'انتهى الوقت دون كشف الجاسوس! فاز الجاسوس.',
                en: 'Time expired before catching the imposter! Imposter wins.',
              },
            },
          ],
        };
      }
      return {
        state: {
          ...state,
          phase: 'voting',
          discussionEndsAt: null,
          discussionRemainingMs: 0,
          votes: {},
          localVoteIndex: 0,
          voteRound: 1,
          lastVoteSummary: null,
        },
        events: [
          {
            type: 'move',
            message: {
              ar: 'انتهى وقت النقاش! حان وقت التصويت الحاسم.',
              en: 'Time is up! Final voting begins.',
            },
          },
        ],
      };
    }

    case 'cast_vote': {
      if (state.phase !== 'voting') {
        return { state, events: [], error: { ar: 'التصويت غير متاح الآن', en: 'Not in voting phase' } };
      }
      if (!actor || actor.eliminated) {
        return { state, events: [], error: { ar: 'لا يمكنك التصويت', en: 'You cannot vote' } };
      }
      const target = state.players.find((p) => p.id === action.targetId);
      if (!target || target.eliminated || target.id === playerId) {
        return { state, events: [], error: { ar: 'اختيار تصويت غير صالح', en: 'Invalid vote target' } };
      }

      const nextVotes = { ...state.votes, [playerId]: action.targetId };
      const alivePlayers = getAlivePlayers(state);
      const allVoted = alivePlayers.every((p) => Boolean(nextVotes[p.id]));

      if (!allVoted) {
        return {
          state: {
            ...state,
            votes: nextVotes,
            localVoteIndex: state.localVoteIndex + 1,
          },
          events: [{ type: 'move', actorId: playerId, message: { ar: 'تم تسجيل صوتك', en: 'Vote recorded' } }],
        };
      }

      // Tally all votes
      const counts = new Map<string, number>();
      for (const votedId of Object.values(nextVotes)) {
        counts.set(votedId, (counts.get(votedId) ?? 0) + 1);
      }
      let maxCount = 0;
      for (const c of counts.values()) {
        if (c > maxCount) maxCount = c;
      }
      const topTargets = Array.from(counts.entries())
        .filter(([, c]) => c === maxCount)
        .map(([id]) => id);

      if (topTargets.length > 1) {
        // Tie vote!
        if (state.voteRound === 1) {
          return {
            state: {
              ...state,
              votes: {},
              localVoteIndex: 0,
              voteRound: 2,
              lastVoteSummary: {
                round: 1,
                votes: nextVotes,
                accusedId: null,
                wasTie: true,
              },
            },
            events: [
              {
                type: 'swap',
                message: {
                  ar: 'تعادلت الأصوات! جولة تصويت فاصلة.',
                  en: 'Vote tied! Starting a tie-breaker revote.',
                },
              },
            ],
          };
        }
        return {
          state: {
            ...state,
            votes: nextVotes,
            phase: 'finished',
            lastVoteSummary: {
              round: state.voteRound,
              votes: nextVotes,
              accusedId: null,
              wasTie: true,
            },
            winnerRole: 'imposter',
            winReason: 'tie_vote_imposter_wins',
            winnerPlayerIds: [...state.imposterIds],
          },
          events: [
            {
              type: 'win',
              message: {
                ar: 'تكرر التعادل في التصويت! فاز الجاسوس.',
                en: 'Voting tied again! Imposter wins.',
              },
            },
          ],
        };
      }

      const accusedId = topTargets[0];
      const isAccusedImposter = state.imposterIds.includes(accusedId);
      const summary = {
        round: state.voteRound,
        votes: nextVotes,
        accusedId,
        wasTie: false,
      };

      if (!isAccusedImposter) {
        // Innocent voted out -> Imposter wins immediately!
        return {
          state: {
            ...state,
            votes: nextVotes,
            lastVoteSummary: summary,
            phase: 'finished',
            winnerRole: 'imposter',
            winReason: 'innocent_voted_out',
            winnerPlayerIds: [...state.imposterIds],
          },
          events: [
            {
              type: 'win',
              targetId: accusedId,
              message: {
                ar: 'تم التصويت على لاعب بريء! فاز الجاسوس فوراً.',
                en: 'An innocent player was voted out! Imposter wins immediately.',
              },
            },
          ],
        };
      }

      // Imposter caught -> grant Last-Chance Guess!
      return {
        state: {
          ...state,
          votes: nextVotes,
          lastVoteSummary: summary,
          phase: 'imposter_guess',
          guessingImposterId: accusedId,
          imposterGuessText: null,
          imposterGuessCorrect: null,
        },
        events: [
          {
            type: 'burn',
            targetId: accusedId,
            message: {
              ar: 'تم كشف الجاسوس! لديه فرصة أخيرة لتخمين الكلمة السرية.',
              en: 'Imposter caught! They get one last chance to guess the secret word.',
            },
          },
        ],
      };
    }

    case 'submit_imposter_guess': {
      if (state.phase !== 'imposter_guess') {
        return { state, events: [], error: { ar: 'ليس وقت تخمين الجاسوس', en: 'Not in imposter guess phase' } };
      }
      if (playerId !== state.guessingImposterId) {
        return { state, events: [], error: { ar: 'فقط الجاسوس المكشوف يمكنه التخمين', en: 'Only the caught imposter can guess' } };
      }
      const trimmed = action.guess.trim();
      if (!trimmed) {
        return { state, events: [], error: { ar: 'أدخل تخميناً أولاً', en: 'Enter a guess first' } };
      }

      const correct = isSpyfallGuessMatch(trimmed, state.secretWord);
      if (correct) {
        return {
          state: {
            ...state,
            phase: 'finished',
            imposterGuessText: trimmed,
            imposterGuessCorrect: true,
            winnerRole: 'imposter',
            winReason: 'imposter_guessed_word',
            winnerPlayerIds: [...state.imposterIds],
          },
          events: [
            {
              type: 'win',
              actorId: playerId,
              message: {
                ar: 'خمن الجاسوس الكلمة السرية بنجاح! فاز الجاسوس.',
                en: 'The imposter guessed the secret word! Imposter wins.',
              },
            },
          ],
        };
      }

      // Wrong guess -> eliminate this imposter
      const updatedPlayers = state.players.map((p) =>
        p.id === playerId ? { ...p, eliminated: true } : p
      );
      const updatedEliminatedImposters = [...state.eliminatedImposterIds, playerId];
      const aliveImposters = state.imposterIds.filter(
        (id) => !updatedEliminatedImposters.includes(id)
      );
      const aliveCivilians = updatedPlayers.filter(
        (p) => !p.eliminated && !state.imposterIds.includes(p.id)
      );

      if (aliveImposters.length === 0) {
        const civilianIds = state.players
          .filter((p) => !state.imposterIds.includes(p.id))
          .map((p) => p.id);
        return {
          state: {
            ...state,
            players: updatedPlayers,
            eliminatedImposterIds: updatedEliminatedImposters,
            imposterGuessText: trimmed,
            imposterGuessCorrect: false,
            phase: 'finished',
            winnerRole: 'civilians',
            winReason: 'imposter_caught',
            winnerPlayerIds: civilianIds,
          },
          events: [
            {
              type: 'win',
              message: {
                ar: 'أخطأ الجاسوس في التخمين! فاز اللاعبون.',
                en: 'The imposter guessed wrong! Civilians win.',
              },
            },
          ],
        };
      }

      if (aliveImposters.length >= aliveCivilians.length) {
        return {
          state: {
            ...state,
            players: updatedPlayers,
            eliminatedImposterIds: updatedEliminatedImposters,
            imposterGuessText: trimmed,
            imposterGuessCorrect: false,
            phase: 'finished',
            winnerRole: 'imposter',
            winReason: 'imposter_parity',
            winnerPlayerIds: [...state.imposterIds],
          },
          events: [
            {
              type: 'win',
              message: {
                ar: 'تساوى عدد الجواسيس المتبقين مع اللاعبين! فاز الجواسيس.',
                en: 'Remaining imposters reached parity! Imposters win.',
              },
            },
          ],
        };
      }

      // 2-imposter game: 1 caught & eliminated, 1 still hidden -> resume discussion!
      const resumeMs = Math.max(state.discussionRemainingMs ?? 0, 120_000);
      return {
        state: {
          ...state,
          players: updatedPlayers,
          eliminatedImposterIds: updatedEliminatedImposters,
          imposterGuessText: trimmed,
          imposterGuessCorrect: false,
          guessingImposterId: null,
          phase: 'discussion',
          discussionEndsAt: Date.now() + resumeMs,
          discussionRemainingMs: resumeMs,
          votes: {},
          localVoteIndex: 0,
        },
        events: [
          {
            type: 'burn',
            targetId: playerId,
            message: {
              ar: 'تم إقصاء أحد الجواسيس! لكن لا يزال هناك جاسوس آخر بينكم — استمروا في النقاش.',
              en: 'One imposter was eliminated, but another remains! Discussion resumes.',
            },
          },
        ],
      };
    }

    case 'set_custom_words': {
      const cleaned: LocalizedText[] = action.words
        .map((w) => w.trim())
        .filter((w) => w.length > 0)
        .map((w) => ({ ar: w, en: w }));
      if (cleaned.length === 0) {
        return { state, events: [], error: { ar: 'أضف كلمة واحدة على الأقل', en: 'Add at least one word' } };
      }
      if (action.startImmediately) {
        const nextRules: SpyfallRules = { ...state.rules, category: 'custom' };
        return {
          state: buildRoundState({
            players: state.players,
            rules: nextRules,
            roundNumber: state.roundNumber + 1,
            customWords: cleaned,
          }),
          events: [
            {
              type: 'deal',
              message: {
                ar: `بدأت جولة جديدة بقائمة مخصصة (${cleaned.length} كلمة)!`,
                en: `New round started with custom list (${cleaned.length} words)!`,
              },
            },
          ],
        };
      }
      return {
        state: {
          ...state,
          customWords: cleaned,
        },
        events: [
          {
            type: 'safe',
            message: {
              ar: `تم حفظ ${cleaned.length} كلمة مخصصة للجولات القادمة`,
              en: `Saved ${cleaned.length} custom words for upcoming rounds`,
            },
          },
        ],
      };
    }

    case 'new_round': {
      const nextCustomWords = action.customWords
        ? action.customWords
            .map((w) => w.trim())
            .filter((w) => w.length > 0)
            .map((w) => ({ ar: w, en: w }))
        : state.customWords;
      const nextRules: SpyfallRules = action.category
        ? { ...state.rules, category: action.category }
        : state.rules;
      return {
        state: buildRoundState({
          players: state.players,
          rules: nextRules,
          roundNumber: state.roundNumber + 1,
          customWords: nextCustomWords,
        }),
        events: [
          {
            type: 'deal',
            actorId: playerId,
            message: { ar: 'بدأت جولة جديدة!', en: 'New round started!' },
          },
        ],
      };
    }

    default:
      return { state, events: [] };
  }
}

export function sanitizeSpyfallState(
  state: SpyfallState,
  viewerPlayerId: string | null
): SanitizedSpyfallState {
  const isFinished = state.phase === 'finished';
  const isViewerImposter = viewerPlayerId ? state.imposterIds.includes(viewerPlayerId) : false;
  const viewerRole = viewerPlayerId
    ? isViewerImposter
      ? 'imposter'
      : 'civilian'
    : null;

  const canSeeSecretWord = isFinished || (viewerPlayerId !== null && !isViewerImposter);
  const canSeeCategory =
    isFinished || !isViewerImposter || state.rules.showCategoryToImposter;

  const visibleImposterIds = isFinished
    ? state.imposterIds
    : isViewerImposter
      ? state.imposterIds
      : state.eliminatedImposterIds;

  return {
    phase: state.phase,
    players: state.players,
    rules: state.rules,
    roundNumber: state.roundNumber,
    categoryId: state.categoryId,
    categoryLabel: canSeeCategory ? state.categoryLabel : null,
    secretWord: canSeeSecretWord ? state.secretWord : null,
    viewerRole,
    guessChoices:
      state.phase === 'imposter_guess' || isFinished ? state.guessChoices : [],
    imposterIds: visibleImposterIds,
    eliminatedImposterIds: state.eliminatedImposterIds,
    localRevealIndex: state.localRevealIndex,
    discussionDurationSec: state.discussionDurationSec,
    discussionEndsAt: state.discussionEndsAt,
    discussionRemainingMs: state.discussionRemainingMs,
    askerIndex: state.askerIndex,
    targetIndex: state.targetIndex,
    voteRound: state.voteRound,
    votedPlayerIds: Object.keys(state.votes),
    votes: state.phase === 'voting' ? null : state.votes,
    localVoteIndex: state.localVoteIndex,
    lastVoteSummary: state.lastVoteSummary,
    guessingImposterId: state.guessingImposterId,
    imposterGuessText: state.imposterGuessText,
    imposterGuessCorrect: state.imposterGuessCorrect,
    winnerRole: state.winnerRole,
    winReason: state.winReason,
    winnerPlayerIds: state.winnerPlayerIds,
    customWordsCount: state.customWords.length,
  };
}

export function getSpyfallCurrentTurnPlayerId(state: SpyfallState): string | null {
  if (state.phase === 'reveal') {
    return state.players[state.localRevealIndex]?.id ?? null;
  }
  if (state.phase === 'voting') {
    const alive = getAlivePlayers(state);
    const pending = alive.filter((p) => !state.votes[p.id]);
    return pending[0]?.id ?? null;
  }
  if (state.phase === 'imposter_guess') {
    return state.guessingImposterId;
  }
  return null;
}

export function getSpyfallMatchSummary(state: SpyfallState): GameMatchSummary | null {
  if (state.phase !== 'finished') return null;
  return {
    winnerPlayerIds: state.winnerPlayerIds,
    winnerTeamIndex: null,
    playerKills: {},
    playerBurns: {},
  };
}
