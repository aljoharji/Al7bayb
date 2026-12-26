import { describe, expect, it } from 'vitest';
import {
  applyInsanHayawanAction,
  createInitialInsanHayawanState,
  DEFAULT_INSAN_HAYAWAN_RULES,
  getInsanHayawanMatchSummary,
  normalizeInsanHayawanRules,
  resolveInsanHayawanTimeout,
  sanitizeInsanHayawanState,
} from './engine.js';
import { getDuplicateKey, startsWithTargetLetter } from './arabic.js';

const PLAYERS = [
  { id: 'p1', name: 'أحمد', avatar: '🦁', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'سارة', avatar: '🦊', seatIndex: 1, teamIndex: 1 },
  { id: 'p3', name: 'خالد', avatar: '🦅', seatIndex: 2, teamIndex: 2 },
];

describe('Insan Hayawan Arabic utilities', () => {
  it('handles hamza leniency and الـ prefix stripping', () => {
    expect(
      startsWithTargetLetter('الأسد', 'أ', { lenientHamza: true, ignoreAlPrefix: true }),
    ).toBe(true);
    expect(
      startsWithTargetLetter('إبراهيم', 'أ', { lenientHamza: true, ignoreAlPrefix: true }),
    ).toBe(true);
    expect(
      startsWithTargetLetter('ابراهيم', 'أ', { lenientHamza: false, ignoreAlPrefix: false }),
    ).toBe(false);
    expect(
      getDuplicateKey('البطة', { lenientHamza: true, ignoreAlPrefix: true }),
    ).toBe(getDuplicateKey('بطه', { lenientHamza: true, ignoreAlPrefix: true }));
  });
});

describe('Insan Hayawan Engine', () => {
  it('creates initial state with 5 core categories and excludes rare letters by default', () => {
    const state = createInitialInsanHayawanState({
      modeId: '3p_ffa',
      rules: DEFAULT_INSAN_HAYAWAN_RULES,
      players: PLAYERS,
      seed: 42,
    });

    expect(state.phase).toBe('spinning');
    expect(state.categories).toHaveLength(5);
    expect(state.availableLetters).not.toContain('ذ');
    expect(state.availableLetters).not.toContain('ض');
    expect(state.availableLetters).not.toContain('ظ');
    expect(state.availableLetters).not.toContain('غ');
  });

  it('requires all categories filled before stop_round succeeds', () => {
    let state = createInitialInsanHayawanState({
      modeId: '3p_ffa',
      rules: DEFAULT_INSAN_HAYAWAN_RULES,
      players: PLAYERS,
      seed: 10,
    });
    state = applyInsanHayawanAction(state, 'p1', { type: 'begin_writing' }).state;
    expect(state.phase).toBe('writing');

    const failRes = applyInsanHayawanAction(state, 'p1', {
      type: 'stop_round',
      answers: { human: 'أحمد', animal: '', plant: 'أرز', object: 'إبرة', country: 'ألمانيا' },
    });
    expect(failRes.error).toBeDefined();
    expect(failRes.state.phase).toBe('writing');
  });

  it('scores unique (10), duplicate (5), and rejected/empty (0) answers across sequential review', () => {
    const rules = normalizeInsanHayawanRules({ roundCount: '5' });
    let state = createInitialInsanHayawanState({
      modeId: '3p_ffa',
      rules,
      players: PLAYERS,
      seed: 123,
    });
    // Force letter to 'ب' for deterministic test
    state = { ...state, currentLetter: 'ب' };
    state = applyInsanHayawanAction(state, 'p1', { type: 'begin_writing' }).state;

    state = applyInsanHayawanAction(state, 'p2', {
      type: 'update_answers',
      answers: { human: 'بدر', animal: 'بقرة', plant: 'بطيخ', object: 'مفتاح', country: '' },
    }).state;

    state = applyInsanHayawanAction(state, 'p3', {
      type: 'update_answers',
      answers: { human: 'باسم', animal: 'بطة', plant: 'برتقال', object: 'باب', country: 'بلجيكا' },
    }).state;

    // p1 completes all 5 and stops the round
    state = applyInsanHayawanAction(state, 'p1', {
      type: 'stop_round',
      answers: { human: 'بدر', animal: 'بقره', plant: 'بقدونس', object: 'باب', country: 'البحرين' },
    }).state;

    expect(state.phase).toBe('review');
    expect(state.stoppedByPlayerId).toBe('p1');
    expect(state.reviewCategoryIndex).toBe(0);

    // Check sanitized state hides nothing in review
    const sanitized = sanitizeInsanHayawanState(state, 'p2');
    expect(sanitized.review.human.answers.p1.rawText).toBe('بدر');

    // Vote on plant: p1 and p2 reject p3's برتقال just to test voting
    state = applyInsanHayawanAction(state, 'p1', {
      type: 'vote_answer',
      categoryId: 'plant',
      targetPlayerId: 'p3',
      accept: false,
    }).state;
    state = applyInsanHayawanAction(state, 'p2', {
      type: 'vote_answer',
      categoryId: 'plant',
      targetPlayerId: 'p3',
      accept: false,
    }).state;

    // Star best answer
    state = applyInsanHayawanAction(state, 'p2', {
      type: 'star_best_answer',
      categoryId: 'country',
      targetPlayerId: 'p1',
    }).state;

    // Advance through all 5 categories
    for (let i = 0; i < 5; i++) {
      state = applyInsanHayawanAction(state, 'p1', { type: 'next_review_category' }).state;
    }

    expect(state.phase).toBe('round_summary');
    // p1: human=بدر(dup with p2 -> 5), animal=بقره(dup with p2 بقرة -> 5), plant=بقدونس(10), object=باب(dup with p3 -> 5), country=البحرين(10) => 35
    const p1 = state.players.find((p) => p.id === 'p1')!;
    const p2 = state.players.find((p) => p.id === 'p2')!;
    const p3 = state.players.find((p) => p.id === 'p3')!;

    expect(p1.score).toBe(35);
    // p2: human=5, animal=5, plant=10, object=0 (مفتاح wrong letter), country=0 (empty) => 20
    expect(p2.score).toBe(20);
    // p3: human=10, animal=10, plant=0 (voted out), object=5, country=10 => 35
    expect(p3.score).toBe(35);

    expect(state.roundHistory[0]?.bestAnswer?.word).toBe('البحرين');
  });

  it('supports pause, timeout, custom categories, reset_scores, and finishing match', () => {
    const rules = normalizeInsanHayawanRules({ roundCount: '5' });
    let state = createInitialInsanHayawanState({
      modeId: '3p_ffa',
      rules,
      players: PLAYERS,
      seed: 99,
    });

    // Add custom category
    state = applyInsanHayawanAction(state, 'p1', {
      type: 'update_settings',
      patch: { includeColor: true },
      customCategories: [{ id: 'custom_1', label: { ar: 'عاصمة', en: 'Capital' }, isCore: false, isCustom: true }],
    }).state;
    expect(state.categories).toHaveLength(7);

    // Begin writing and pause
    state = applyInsanHayawanAction(state, 'p1', { type: 'begin_writing' }).state;
    state = applyInsanHayawanAction(state, 'p1', { type: 'toggle_pause' }).state;
    expect(state.isPaused).toBe(true);
    // Timeout while paused does nothing
    expect(resolveInsanHayawanTimeout(state).state.phase).toBe('writing');

    // Resume and timeout
    state = applyInsanHayawanAction(state, 'p1', { type: 'toggle_pause' }).state;
    expect(state.isPaused).toBe(false);
    state = resolveInsanHayawanTimeout(state).state;
    expect(state.phase).toBe('review');

    // Reset scores
    state = applyInsanHayawanAction(state, 'p1', { type: 'reset_scores' }).state;
    expect(state.currentRound).toBe(1);
    expect(state.usedLetters).toHaveLength(0);
    expect(state.phase).toBe('spinning');

    // Play 5 quick rounds to finish
    for (let r = 1; r <= 5; r++) {
      state = applyInsanHayawanAction(state, 'p1', { type: 'begin_writing' }).state;
      state = resolveInsanHayawanTimeout(state).state;
      for (let c = 0; c < state.categories.length; c++) {
        state = applyInsanHayawanAction(state, 'p1', { type: 'next_review_category' }).state;
      }
      if (r < 5) {
        expect(state.phase).toBe('round_summary');
        state = applyInsanHayawanAction(state, 'p1', { type: 'next_round' }).state;
      }
    }

    expect(state.phase).toBe('finished');
    const summary = getInsanHayawanMatchSummary(state);
    expect(summary).not.toBeNull();
    expect(summary?.winnerPlayerIds.length).toBeGreaterThan(0);
  });
});
