import { describe, expect, it } from 'vitest';
import {
  SetPlugin,
  applySetAction,
  buildSetDeck,
  createSetInitialState,
  findAllSets,
  getDefaultSetRules,
  isValidSet,
} from './index.js';
import type { SetCard } from './types.js';

const PLAYERS_4 = [
  { id: 'p1', name: 'أحمد', avatar: '😎', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'سارة', avatar: '🌟', seatIndex: 1, teamIndex: 1 },
  { id: 'p3', name: 'خالد', avatar: '🔥', seatIndex: 2, teamIndex: 2 },
  { id: 'p4', name: 'نورة', avatar: '🎯', seatIndex: 3, teamIndex: 3 },
];

describe('Set Game Engine', () => {
  it('builds a deck of 81 unique cards', () => {
    const deck = buildSetDeck();
    expect(deck).toHaveLength(81);
    const ids = new Set(deck.map((c) => c.id));
    expect(ids.size).toBe(81);
  });

  it('validates SET combinations accurately', () => {
    const c1: SetCard = { id: '1', shape: 'oval', color: 'red', count: 1, shading: 'solid' };
    const c2: SetCard = { id: '2', shape: 'squiggle', color: 'green', count: 2, shading: 'striped' };
    const c3: SetCard = { id: '3', shape: 'diamond', color: 'purple', count: 3, shading: 'open' };
    expect(isValidSet(c1, c2, c3)).toBe(true);

    // Same shape & shading, different color & count
    const a1: SetCard = { id: 'a1', shape: 'oval', color: 'red', count: 1, shading: 'solid' };
    const a2: SetCard = { id: 'a2', shape: 'oval', color: 'green', count: 2, shading: 'solid' };
    const a3: SetCard = { id: 'a3', shape: 'oval', color: 'purple', count: 3, shading: 'solid' };
    expect(isValidSet(a1, a2, a3)).toBe(true);

    // Invalid: 2 red, 1 purple
    const bad: SetCard = { id: 'b', shape: 'oval', color: 'purple', count: 2, shading: 'solid' };
    expect(isValidSet(a1, a1, bad)).toBe(false);
    expect(isValidSet(a1, { ...a2, color: 'red' }, a3)).toBe(false);
  });

  it('initializes 12 cards on board and 69 in deck', () => {
    const state = createSetInitialState({
      modeId: '4p_ffa',
      rules: getDefaultSetRules(),
      players: PLAYERS_4,
      seed: 42,
    });
    expect(state.board).toHaveLength(12);
    expect(state.deck).toHaveLength(69);
    expect(state.phase).toBe('playing');
  });

  it('handles valid claim, replaces cards in-place, and prevents double-claim', () => {
    const state = createSetInitialState({
      modeId: '4p_ffa',
      rules: getDefaultSetRules(),
      players: PLAYERS_4,
      seed: 42,
    });
    const sets = findAllSets(state.board);
    expect(sets.length).toBeGreaterThan(0);

    const [c1, c2, c3] = sets[0];
    const res = applySetAction(state, 'p1', {
      type: 'claim_set',
      cardIds: [c1.id, c2.id, c3.id],
    });

    expect(res.error).toBeUndefined();
    expect(res.state.players.find((p) => p.id === 'p1')?.score).toBe(1);
    expect(res.state.board).toHaveLength(12);
    expect(res.state.deck).toHaveLength(66);
    expect(res.state.recentSets).toHaveLength(1);

    // Second player trying to claim the same cards gets an error
    const raceRes = applySetAction(res.state, 'p2', {
      type: 'claim_set',
      cardIds: [c1.id, c2.id, c3.id],
    });
    expect(raceRes.error).toBeDefined();
  });

  it('applies penalty and freeze on invalid SET claim', () => {
    const state = createSetInitialState({
      modeId: '4p_ffa',
      rules: { ...getDefaultSetRules(), allowNegativeScore: false },
      players: PLAYERS_4,
      seed: 42,
    });

    // Pick 3 cards that are NOT a set
    const b = state.board;
    let nonSet: [SetCard, SetCard, SetCard] | null = null;
    for (let i = 0; i < b.length && !nonSet; i++) {
      for (let j = i + 1; j < b.length && !nonSet; j++) {
        for (let k = j + 1; k < b.length && !nonSet; k++) {
          if (!isValidSet(b[i], b[j], b[k])) {
            nonSet = [b[i], b[j], b[k]];
          }
        }
      }
    }
    expect(nonSet).not.toBeNull();

    const res = applySetAction(state, 'p1', {
      type: 'claim_set',
      cardIds: [nonSet![0].id, nonSet![1].id, nonSet![2].id],
    });

    const p1 = res.state.players.find((p) => p.id === 'p1')!;
    expect(p1.score).toBe(0); // clamped at 0 when allowNegativeScore is false
    expect(p1.mistakes).toBe(1);
    expect(p1.frozenUntil).toBeGreaterThan(Date.now());

    // Trying to claim while frozen returns error
    const sets = findAllSets(res.state.board);
    const frozenRes = applySetAction(res.state, 'p1', {
      type: 'claim_set',
      cardIds: [sets[0][0].id, sets[0][1].id, sets[0][2].id],
    });
    expect(frozenRes.error).toBeDefined();
  });

  it('rejects add_three when a SET exists on board, and supports hints in training mode', () => {
    const state = createSetInitialState({
      modeId: '4p_ffa',
      rules: { ...getDefaultSetRules(), trainingHints: true },
      players: PLAYERS_4,
      seed: 42,
    });

    const sets = findAllSets(state.board);
    if (sets.length > 0) {
      const addRes = applySetAction(state, 'p1', { type: 'add_three' });
      expect(addRes.error).toBeDefined();
    }

    const hint1 = applySetAction(state, 'p1', { type: 'request_hint' });
    expect(hint1.state.hintCardIds).toHaveLength(1);
    const hint2 = applySetAction(hint1.state, 'p1', { type: 'request_hint' });
    expect(hint2.state.hintCardIds).toHaveLength(2);
  });

  it('supports team mode (2v2) and target_score multi-round completion', () => {
    const state = createSetInitialState({
      modeId: '2v2',
      rules: {
        ...getDefaultSetRules(),
        winCondition: 'target_score',
        targetScore: 10,
        totalRounds: 3,
      },
      players: PLAYERS_4,
      seed: 100,
    });

    // Simulate team 0 reaching 10 points
    const boosted = {
      ...state,
      players: state.players.map((p) =>
        p.id === 'p1' ? { ...p, score: 9, roundScore: 9, setsFound: 9 } : p,
      ),
    };

    const sets = findAllSets(boosted.board);
    const res = applySetAction(boosted, 'p1', {
      type: 'claim_set',
      cardIds: [sets[0][0].id, sets[0][1].id, sets[0][2].id],
    });

    expect(res.state.phase).toBe('round_over');
    const nextRes = applySetAction(res.state, 'p1', { type: 'next_round' });
    expect(nextRes.state.round).toBe(2);
    expect(nextRes.state.phase).toBe('playing');

    // Finalize match on round 3
    const round3 = {
      ...nextRes.state,
      round: 3,
      players: nextRes.state.players.map((p) =>
        p.id === 'p1' ? { ...p, score: 19, roundScore: 9, setsFound: 19 } : p,
      ),
    };
    const sets3 = findAllSets(round3.board);
    const finalRes = applySetAction(round3, 'p1', {
      type: 'claim_set',
      cardIds: [sets3[0][0].id, sets3[0][1].id, sets3[0][2].id],
    });
    expect(finalRes.state.phase).toBe('match_over');
    const summary = SetPlugin.getMatchSummary(finalRes.state);
    expect(summary?.winnerTeamIndex).toBe(0);
    expect(summary?.winnerPlayerIds).toEqual(['p1', 'p3']);
  });
});
