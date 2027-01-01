import { describe, expect, it } from 'vitest';
import {
  applyThreeInFiveAction,
  createInitialThreeInFiveState,
  DEFAULT_THREE_IN_FIVE_RULES,
  THREE_IN_FIVE_QUESTIONS,
} from './index.js';

const PLAYERS = [
  { id: 'p1', name: 'سالم', avatar: '🦁', seatIndex: 0, teamIndex: 0, color: '#C89B54' },
  { id: 'p2', name: 'فهد', avatar: '🦊', seatIndex: 1, teamIndex: 1, color: '#38BDF8' },
  { id: 'p3', name: 'خالد', avatar: '🐺', seatIndex: 2, teamIndex: 2, color: '#34D399' },
];

describe('3 in 5 Engine', () => {
  it('loads all 9 built-in categories with 525+ Arabic prompts', () => {
    expect(THREE_IN_FIVE_QUESTIONS.length).toBeGreaterThanOrEqual(525);
    const categories = new Set(THREE_IN_FIVE_QUESTIONS.map((q) => q.category));
    expect(categories.size).toBe(9);
  });

  it('cycles turns on survival and eliminates on failure until 1 winner remains', () => {
    let state = createInitialThreeInFiveState({
      modeId: '3p_ffa',
      rules: DEFAULT_THREE_IN_FIVE_RULES,
      players: PLAYERS,
      seed: 42,
    });

    expect(state.phase).toBe('ready');
    expect(state.activePlayerId).toBe('p1');
    const q1 = state.currentQuestion.id;

    // Turn 1: p1 starts timer, goes to judging, and survives
    state = applyThreeInFiveAction(state, 'p1', { type: 'start_timer' }).state;
    expect(state.phase).toBe('counting');
    state = applyThreeInFiveAction(state, 'p1', { type: 'go_to_judging' }).state;
    expect(state.phase).toBe('judging');
    state = applyThreeInFiveAction(state, 'p1', { type: 'judge_turn', survived: true }).state;

    expect(state.phase).toBe('ready');
    expect(state.activePlayerId).toBe('p2');
    expect(state.players.find((p) => p.id === 'p1')?.survivedCount).toBe(1);
    expect(state.currentQuestion.id).not.toBe(q1);

    // Turn 2: p2 fails -> eliminated
    state = applyThreeInFiveAction(state, 'p2', { type: 'start_timer' }).state;
    state = applyThreeInFiveAction(state, 'p2', { type: 'stop_timer' }).state;
    expect(state.phase).toBe('counting');
    expect(state.countingEndsAt).toBe(0);
    state = applyThreeInFiveAction(state, 'p2', { type: 'go_to_judging' }).state;
    state = applyThreeInFiveAction(state, 'p2', { type: 'judge_turn', survived: false }).state;

    expect(state.players.find((p) => p.id === 'p2')?.status).toBe('eliminated');
    expect(state.activePlayerId).toBe('p3');
    expect(state.phase).toBe('ready');

    // Turn 3: p3 fails -> p1 immediately wins as last survivor!
    state = applyThreeInFiveAction(state, 'p3', { type: 'start_timer' }).state;
    state = applyThreeInFiveAction(state, 'p3', { type: 'go_to_judging' }).state;
    state = applyThreeInFiveAction(state, 'p3', { type: 'judge_turn', survived: false }).state;

    expect(state.phase).toBe('finished');
    expect(state.winnerPlayerIds).toEqual(['p1']);
  });

  it('never repeats a question within the same session while pool has unused items', () => {
    let state = createInitialThreeInFiveState({
      modeId: '2p_ffa',
      rules: {
        ...DEFAULT_THREE_IN_FIVE_RULES,
        cat_animals: true,
        cat_food: false,
        cat_places: false,
        cat_sports: false,
        cat_tech: false,
        cat_jobs: false,
        cat_colors: false,
        cat_entertainment: false,
        cat_daily: false,
      },
      players: PLAYERS.slice(0, 2),
      seed: 123,
    });

    const seen = new Set<string>([state.currentQuestion.id]);
    for (let i = 0; i < 25; i++) {
      state = applyThreeInFiveAction(state, 'p1', { type: 'skip_question' }).state;
      expect(seen.has(state.currentQuestion.id)).toBe(false);
      seen.add(state.currentQuestion.id);
    }
  });

  it('supports custom-only mode and mid-game custom prompts', () => {
    let state = createInitialThreeInFiveState({
      modeId: '2p_ffa',
      rules: {
        ...DEFAULT_THREE_IN_FIVE_RULES,
        customOnly: true,
        customPrompts: ['سمّ 3 أشياء في الشنطة'],
      },
      players: PLAYERS.slice(0, 2),
      seed: 7,
    });

    expect(state.currentQuestion.isCustom).toBe(true);
    expect(state.currentQuestion.text).toBe('سمّ 3 أشياء في الشنطة');

    state = applyThreeInFiveAction(state, 'p1', {
      type: 'add_custom_prompts',
      prompts: ['سمّ 3 أكلات سريعة', 'سمّ 3 أشياء في الشنطة'],
    }).state;
    expect(state.rules.customPrompts).toEqual(['سمّ 3 أشياء في الشنطة', 'سمّ 3 أكلات سريعة']);
  });
});
