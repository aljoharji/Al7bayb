import { describe, expect, it } from 'vitest';
import {
  applyCoupAction,
  createInitialCoupState,
  DEFAULT_COUP_RULES,
  getCoupMatchSummary,
  resolveCoupTimeout,
  sanitizeCoupState,
} from './engine.js';
import type { CoupState } from './types.js';

const PLAYERS_3 = [
  { id: 'p1', name: 'أحمد', avatar: '😎', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'سارة', avatar: '🦊', seatIndex: 1, teamIndex: 1 },
  { id: 'p3', name: 'خالد', avatar: '🦁', seatIndex: 2, teamIndex: 2 },
];

describe('Coup game engine', () => {
  it('initializes 18-card deck (2 per player + 12 in deck) and sanitizes hidden cards', () => {
    const state = createInitialCoupState({
      modeId: '3p_ffa',
      rules: DEFAULT_COUP_RULES,
      players: PLAYERS_3,
      seed: 12345,
    });

    expect(state.players.length).toBe(3);
    expect(state.deck.length).toBe(12);
    for (const p of state.players) {
      expect(p.coins).toBe(2);
      expect(p.cards.length).toBe(2);
      expect(p.eliminated).toBe(false);
    }

    const sanitized = sanitizeCoupState(state, 'p1') as CoupState & { deckCount: number };
    expect(sanitized.deckCount).toBe(12);
    expect(sanitized.deck.length).toBe(0);
    expect(sanitized.players[0].cards[0].role).not.toBe('hidden');
    expect(sanitized.players[1].cards[0].role).toBe('hidden');
  });

  it('income_1 adds 1 coin immediately; income_2 can be blocked by Duke', () => {
    let state = createInitialCoupState({
      modeId: '3p_ffa',
      rules: DEFAULT_COUP_RULES,
      players: PLAYERS_3,
      seed: 1,
    });

    let res = applyCoupAction(state, 'p1', { type: 'declare_action', kind: 'income_1' });
    expect(res.error).toBeUndefined();
    state = res.state;
    expect(state.players[0].coins).toBe(3);
    expect(state.turnOrder[state.currentTurnIndex]).toBe('p2');

    // p2 tries income_2, p3 blocks with duke
    res = applyCoupAction(state, 'p2', { type: 'declare_action', kind: 'income_2' });
    expect(res.state.phase).toBe('awaiting_block');
    res = applyCoupAction(res.state, 'p3', { type: 'block', role: 'duke' });
    expect(res.state.phase).toBe('awaiting_block_challenge');

    // p1 & p2 accept the block -> turn advances, p2 still has 2 coins
    res = applyCoupAction(res.state, 'p1', { type: 'accept' });
    res = applyCoupAction(res.state, 'p2', { type: 'accept' });
    expect(res.state.players[1].coins).toBe(2);
    expect(res.state.turnOrder[res.state.currentTurnIndex]).toBe('p3');
  });

  it('target challenging honest Assassin loses BOTH cards immediately', () => {
    const state = createInitialCoupState({
      modeId: '3p_ffa',
      rules: DEFAULT_COUP_RULES,
      players: PLAYERS_3,
      seed: 99,
    });
    state.players[0].coins = 5;
    state.players[0].cards[0].role = 'assassin';

    let res = applyCoupAction(state, 'p1', {
      type: 'declare_action',
      kind: 'assassinate',
      targetId: 'p2',
    });
    expect(res.state.players[0].coins).toBe(2);
    expect(res.state.phase).toBe('awaiting_challenge');

    // p2 (the target) challenges Assassin -> p1 is honest -> p2 loses BOTH cards!
    res = applyCoupAction(res.state, 'p2', { type: 'challenge' });
    expect(res.state.players[1].eliminated).toBe(true);
    expect(res.state.players[1].cards.every((c) => c.revealed)).toBe(true);
    expect(res.state.phase).toBe('choose_action');
  });

  it('supports assassinChoosesVictimCard rule and declares winner when 1 survivor remains', () => {
    const state = createInitialCoupState({
      modeId: '2p_ffa',
      rules: { ...DEFAULT_COUP_RULES, assassinChoosesVictimCard: true },
      players: PLAYERS_3.slice(0, 2),
      seed: 77,
    });
    state.players[0].coins = 4;
    state.players[0].cards[0].role = 'assassin';

    let res = applyCoupAction(state, 'p1', {
      type: 'declare_action',
      kind: 'assassinate',
      targetId: 'p2',
    });
    // p2 accepts challenge, then accepts assassination (doesn't block)
    res = applyCoupAction(res.state, 'p2', { type: 'accept' });
    expect(res.state.phase).toBe('awaiting_block');
    res = applyCoupAction(res.state, 'p2', { type: 'accept' });
    expect(res.state.phase).toBe('choose_loss');
    expect(res.state.pendingLoss?.chooserId).toBe('p1');

    // Assassin picks slot 1 -> turn advances to p2
    res = applyCoupAction(res.state, 'p1', { type: 'choose_loss', cardIndex: 1 });
    expect(res.state.players[1].cards[1].revealed).toBe(true);

    // p2 takes income_1 -> turn returns to p1
    res = applyCoupAction(res.state, 'p2', { type: 'declare_action', kind: 'income_1' });
    expect(res.error).toBeUndefined();

    // Finish p2 off with Coup
    res.state.players[0].coins = 7;
    res = applyCoupAction(res.state, 'p1', {
      type: 'declare_action',
      kind: 'coup',
      targetId: 'p2',
    });
    expect(res.state.phase).toBe('finished');
    const summary = getCoupMatchSummary(res.state);
    expect(summary?.winnerPlayerIds).toEqual(['p1']);
  });

  it('enforces mandatory Coup at 10+ coins and resolves timeout', () => {
    const state = createInitialCoupState({
      modeId: '3p_ffa',
      rules: DEFAULT_COUP_RULES,
      players: PLAYERS_3,
      seed: 42,
    });
    state.players[0].coins = 10;

    const invalid = applyCoupAction(state, 'p1', { type: 'declare_action', kind: 'income_1' });
    expect(invalid.error).toBeDefined();

    const valid = applyCoupAction(state, 'p1', {
      type: 'declare_action',
      kind: 'coup',
      targetId: 'p2',
    });
    expect(valid.error).toBeUndefined();
    expect(valid.state.players[0].coins).toBe(3);
    expect(valid.state.phase).toBe('choose_loss');

    const timedOut = resolveCoupTimeout(valid.state);
    expect(timedOut.state.players[1].cards.filter((c) => c.revealed).length).toBe(1);
    expect(getCoupMatchSummary(timedOut.state)).toBeNull();
  });
});
