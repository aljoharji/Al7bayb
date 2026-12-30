import { describe, expect, it } from 'vitest';
import {
  ALL_KHAMMEN_QUESTIONS,
  applyKhammenAction,
  createInitialKhammenState,
  DEFAULT_KHAMMEN_RULES,
  getKhammenMatchSummary,
  KhammenAlJawabPlugin,
  matchQuestionAnswer,
  resolveKhammenTimeout,
  sanitizeKhammenState,
} from './index.js';

const PLAYERS_2 = [
  { id: 'p1', name: 'أحمد', avatar: '😎', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'سارة', avatar: '🌟', seatIndex: 1, teamIndex: 1 },
];

const PLAYERS_2V2 = [
  { id: 'p1', name: 'أحمد', avatar: '😎', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'سارة', avatar: '🌟', seatIndex: 1, teamIndex: 1 },
  { id: 'p3', name: 'خالد', avatar: '🔥', seatIndex: 2, teamIndex: 0 },
  { id: 'p4', name: 'نورة', avatar: '💎', seatIndex: 3, teamIndex: 1 },
];

describe('Khammen Al-Jawab Question Bank & Matcher', () => {
  it('contains at least 200 unique questions with exactly 10 answers each', () => {
    expect(ALL_KHAMMEN_QUESTIONS.length).toBeGreaterThanOrEqual(200);
    const ids = new Set<string>();
    for (const q of ALL_KHAMMEN_QUESTIONS) {
      expect(ids.has(q.id)).toBe(false);
      ids.add(q.id);
      expect(q.prompt.trim().length).toBeGreaterThan(5);
      expect(q.answers).toHaveLength(10);
      for (const a of q.answers) {
        expect(a.display.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('matches Arabic hamza/teh-marbuta/Al-prefix, English synonyms, and minor typos', () => {
    const foodQ = ALL_KHAMMEN_QUESTIONS.find((q) => q.id === 'food_01')!;
    expect(matchQuestionAnswer('البيتزا', foodQ)?.matchedIndex).toBe(0);
    expect(matchQuestionAnswer('Pizza', foodQ)?.matchedIndex).toBe(0);
    expect(matchQuestionAnswer('برجر', foodQ)?.matchedIndex).toBe(1);
    expect(matchQuestionAnswer('همبرغر', foodQ)?.matchedIndex).toBe(1);
    expect(matchQuestionAnswer('باستة', foodQ)?.matchedIndex).toBe(3); // ة/ه + fuzzy
    expect(matchQuestionAnswer('سباجيتي', foodQ)?.matchedIndex).toBe(3); // typo tolerance

    const geoQ = ALL_KHAMMEN_QUESTIONS.find((q) => q.id === 'geo_01')!;
    expect(matchQuestionAnswer('الاردن', geoQ)?.matchedIndex).toBe(5);
    expect(matchQuestionAnswer('الأردن', geoQ)?.matchedIndex).toBe(5);
    expect(matchQuestionAnswer('امارات', geoQ)?.matchedIndex).toBe(2);
  });
});

describe('Khammen Al-Jawab Engine', () => {
  it('sanitizes unrevealed answers and handles correct, duplicate, and wrong guesses', () => {
    let state = createInitialKhammenState({
      modeId: '2p_ffa',
      rules: { ...DEFAULT_KHAMMEN_RULES, tieBreaker: 'split' },
      players: PLAYERS_2,
      seed: 42,
      nowMs: 1000,
    });

    const sanitizedBefore = sanitizeKhammenState(state, 'p1');
    expect(sanitizedBefore.cards.every((c) => !c.revealed && c.answerText === null)).toBe(true);

    const firstAnswer = state.currentQuestion.answers[0].display;
    const res1 = applyKhammenAction(state, 'p1', { type: 'submit_guess', guess: firstAnswer }, 2000);
    state = res1.state;

    expect(state.players.find((p) => p.id === 'p1')?.roundAnswers).toBe(1);
    const claimedCard = state.cards[0];
    expect(claimedCard.revealed).toBe(true);
    expect(claimedCard.claimedByPlayerId).toBe('p1');

    // Duplicate guess by p2
    const resDup = applyKhammenAction(state, 'p2', { type: 'submit_guess', guess: firstAnswer }, 3000);
    state = resDup.state;
    expect(state.players.find((p) => p.id === 'p2')?.roundAnswers).toBe(0);
    expect(state.lastFeedbackByPlayer.p2?.status).toBe('duplicate');

    // Wrong guess by p2
    const resWrong = applyKhammenAction(state, 'p2', { type: 'submit_guess', guess: 'إجابة غير موجودة إطلاقاً' }, 4000);
    state = resWrong.state;
    expect(state.lastFeedbackByPlayer.p2?.status).toBe('wrong');
  });

  it('ends round early when all 10 cards are revealed and applies 1x -> 2x -> 4x multipliers', () => {
    let state = createInitialKhammenState({
      modeId: '2p_ffa',
      rules: { ...DEFAULT_KHAMMEN_RULES, tieBreaker: 'split' },
      players: PLAYERS_2,
      seed: 101,
      nowMs: 1000,
    });

    // Round 1 (1x): p1 gets 6, p2 gets 4 -> p1 wins 1 pt
    for (let i = 0; i < 6; i += 1) {
      state = applyKhammenAction(
        state,
        'p1',
        { type: 'submit_guess', guess: state.currentQuestion.answers[i].display },
        2000 + i * 100
      ).state;
    }
    for (let i = 6; i < 10; i += 1) {
      state = applyKhammenAction(
        state,
        'p2',
        { type: 'submit_guess', guess: state.currentQuestion.answers[i].display },
        3000 + i * 100
      ).state;
    }

    expect(state.phase).toBe('round_summary');
    expect(state.players.find((p) => p.id === 'p1')?.totalPoints).toBe(1);
    expect(state.players.find((p) => p.id === 'p2')?.totalPoints).toBe(0);

    // Advance to Round 2 (2x)
    state = applyKhammenAction(state, 'p1', { type: 'next_round' }, 5000).state;
    expect(state.roundNumber).toBe(2);
    expect(state.multiplier).toBe(2);
    expect(state.phase).toBe('playing');

    // Round 2: p2 gets 3 answers, timeout -> p2 wins 2 pts
    for (let i = 0; i < 3; i += 1) {
      state = applyKhammenAction(
        state,
        'p2',
        { type: 'submit_guess', guess: state.currentQuestion.answers[i].display },
        6000 + i * 100
      ).state;
    }
    state = resolveKhammenTimeout(state, 66000).state;
    expect(state.phase).toBe('round_summary');
    expect(state.players.find((p) => p.id === 'p2')?.totalPoints).toBe(2);

    // Advance to Round 3 (4x)
    state = applyKhammenAction(state, 'p1', { type: 'next_round' }, 67000).state;
    expect(state.roundNumber).toBe(3);
    expect(state.multiplier).toBe(4);

    // Round 3: p2 gets 1 answer, timeout -> p2 wins 4 pts (total 6 pts)
    state = applyKhammenAction(
      state,
      'p2',
      { type: 'submit_guess', guess: state.currentQuestion.answers[0].display },
      68000
    ).state;
    state = resolveKhammenTimeout(state, 127000).state;
    expect(state.phase).toBe('round_summary');
    expect(state.players.find((p) => p.id === 'p2')?.totalPoints).toBe(6);

    // Finalize match
    state = applyKhammenAction(state, 'p1', { type: 'next_round' }, 128000).state;
    expect(state.phase).toBe('match_end');
    expect(state.winnerPlayerIds).toEqual(['p2']);

    const summary = getKhammenMatchSummary(state);
    expect(summary?.winnerPlayerIds).toEqual(['p2']);
  });

  it('triggers 20s sudden-death tiebreaker when tied and sudden_death rule is active', () => {
    let state = createInitialKhammenState({
      modeId: '2p_ffa',
      rules: { ...DEFAULT_KHAMMEN_RULES, tieBreaker: 'sudden_death' },
      players: PLAYERS_2,
      seed: 77,
      nowMs: 1000,
    });

    // Both get 1 answer
    state = applyKhammenAction(
      state,
      'p1',
      { type: 'submit_guess', guess: state.currentQuestion.answers[0].display },
      2000
    ).state;
    state = applyKhammenAction(
      state,
      'p2',
      { type: 'submit_guess', guess: state.currentQuestion.answers[1].display },
      2500
    ).state;

    state = resolveKhammenTimeout(state, 61000).state;
    expect(state.phase).toBe('tiebreaker');
    expect(state.tiedPlayerIds).toEqual(['p1', 'p2']);
    expect(state.roundEndsAt).toBe(81000);

    // p1 scores 1 in tiebreaker -> wins Round 1
    state = applyKhammenAction(
      state,
      'p1',
      { type: 'submit_guess', guess: state.currentQuestion.answers[0].display },
      65000
    ).state;
    state = resolveKhammenTimeout(state, 81000).state;
    expect(state.phase).toBe('round_summary');
    expect(state.players.find((p) => p.id === 'p1')?.totalPoints).toBe(1);
    expect(state.roundHistory[0].wasTieBreaker).toBe(true);
  });

  it('supports 2v2 team mode scoring', () => {
    let state = createInitialKhammenState({
      modeId: '2v2',
      rules: { ...DEFAULT_KHAMMEN_RULES, tieBreaker: 'split' },
      players: PLAYERS_2V2,
      seed: 99,
      nowMs: 1000,
    });

    expect(state.isTeamMode).toBe(true);
    // Team 0 (p1 + p3) gets 2 answers, Team 1 (p2) gets 1 answer
    state = applyKhammenAction(
      state,
      'p1',
      { type: 'submit_guess', guess: state.currentQuestion.answers[0].display },
      2000
    ).state;
    state = applyKhammenAction(
      state,
      'p3',
      { type: 'submit_guess', guess: state.currentQuestion.answers[1].display },
      2500
    ).state;
    state = applyKhammenAction(
      state,
      'p2',
      { type: 'submit_guess', guess: state.currentQuestion.answers[2].display },
      3000
    ).state;

    state = resolveKhammenTimeout(state, 61000).state;
    expect(state.phase).toBe('round_summary');
    expect(state.roundHistory[0].winnerTeamIndex).toBe(0);
    expect(state.players.find((p) => p.id === 'p1')?.totalPoints).toBe(1);
    expect(state.players.find((p) => p.id === 'p3')?.totalPoints).toBe(1);
    expect(state.players.find((p) => p.id === 'p2')?.totalPoints).toBe(0);
    expect(KhammenAlJawabPlugin.getTurnTimerSeconds(state.rules, state)).toBe(0);
  });
});
