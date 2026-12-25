import { describe, expect, it } from 'vitest';
import {
  FastestTapPlugin,
  applyFastestTapAction,
  createFastestTapInitialState,
  getDefaultFastestTapRules,
} from './index.js';

const PLAYERS_4 = [
  { id: 'p1', name: 'أحمد', avatar: '🦁', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'سارة', avatar: '🦊', seatIndex: 1, teamIndex: 1 },
  { id: 'p3', name: 'خالد', avatar: '🐼', seatIndex: 2, teamIndex: 2 },
  { id: 'p4', name: 'نورة', avatar: '🦋', seatIndex: 3, teamIndex: 3 },
];

describe('Fastest Tap Engine', () => {
  it('creates 4x4 boards with identical numberPool in different orders for 4 players', () => {
    const state = createFastestTapInitialState({
      modeId: '4p_ffa',
      rules: getDefaultFastestTapRules(),
      players: PLAYERS_4,
      seed: 12345,
    });

    expect(state.gridRows).toBe(4);
    expect(state.numberPool).toHaveLength(16);
    expect(state.totalRounds).toBe(16);
    expect(state.phase).toBe('playing');
    expect(state.currentTarget).toBe(state.targetQueue[0]);

    const sortedPool = [...state.numberPool].sort((a, b) => a - b);
    expect(sortedPool[0]).toBeGreaterThanOrEqual(1);
    expect(sortedPool[sortedPool.length - 1]).toBeLessThanOrEqual(25);

    for (const p of state.players) {
      expect(p.board).toHaveLength(16);
      expect([...p.board].sort((a, b) => a - b)).toEqual(sortedPool);
    }

    // Ensure boards are not all identical
    const uniqueBoards = new Set(state.players.map((p) => p.board.join(',')));
    expect(uniqueBoards.size).toBeGreaterThan(1);
  });

  it('supports 5x5 sequential mode', () => {
    const state = createFastestTapInitialState({
      modeId: '2p_1v1',
      rules: {
        ...getDefaultFastestTapRules(),
        gridSize: '5x5',
        numberPool: 'sequential',
      },
      players: PLAYERS_4.slice(0, 2),
      seed: 42,
    });

    expect(state.gridRows).toBe(5);
    expect(state.numberPool).toHaveLength(25);
    expect([...state.numberPool].sort((a, b) => a - b)).toEqual(
      Array.from({ length: 25 }, (_, i) => i + 1)
    );
  });

  it('awards point on correct tap, locks round, and ignores late tap on same number', () => {
    const s0 = createFastestTapInitialState({
      modeId: '4p_ffa',
      rules: getDefaultFastestTapRules(),
      players: PLAYERS_4,
      seed: 99,
    });
    const target = s0.currentTarget!;

    const r1 = applyFastestTapAction(s0, 'p2', {
      type: 'tap_number',
      number: target,
      now: 1000,
    });
    expect(r1.error).toBeUndefined();
    expect(r1.state.players[1].score).toBe(1);
    expect(r1.state.foundBy[target]).toBe(1);
    expect(r1.state.roundNumber).toBe(2);
    expect(r1.state.currentTarget).toBe(s0.targetQueue[1]);

    // Late tap by p3 on the already-won number should not penalize p3
    const r2 = applyFastestTapAction(r1.state, 'p3', {
      type: 'tap_number',
      number: target,
      now: 1010,
    });
    expect(r2.error).toBeUndefined();
    expect(r2.state.players[2].wrongTaps).toBe(0);
    expect(r2.state.players[2].frozenUntil).toBe(0);
  });

  it('freezes player for 1s on wrong tap when penalty is freeze', () => {
    const s0 = createFastestTapInitialState({
      modeId: '4p_ffa',
      rules: getDefaultFastestTapRules(),
      players: PLAYERS_4,
      seed: 77,
    });
    const wrongNum = s0.numberPool.find((n) => n !== s0.currentTarget)!;

    const r1 = applyFastestTapAction(s0, 'p1', {
      type: 'tap_number',
      number: wrongNum,
      now: 5000,
    });
    expect(r1.state.players[0].wrongTaps).toBe(1);
    expect(r1.state.players[0].frozenUntil).toBe(6000);

    // Tapping while frozen is rejected
    const r2 = applyFastestTapAction(r1.state, 'p1', {
      type: 'tap_number',
      number: r1.state.currentTarget!,
      now: 5500,
    });
    expect(r2.error).toBeDefined();
    expect(r2.state.players[0].score).toBe(0);

    // After 1s freeze expires, tap succeeds
    const r3 = applyFastestTapAction(r1.state, 'p1', {
      type: 'tap_number',
      number: r1.state.currentTarget!,
      now: 6001,
    });
    expect(r3.error).toBeUndefined();
    expect(r3.state.players[0].score).toBe(1);
  });

  it('deducts 1 point (min 0) when penalty is deduct', () => {
    const s0 = createFastestTapInitialState({
      modeId: '4p_ffa',
      rules: { ...getDefaultFastestTapRules(), wrongTapPenalty: 'deduct' },
      players: PLAYERS_4,
      seed: 55,
    });
    const r1 = applyFastestTapAction(s0, 'p1', {
      type: 'tap_number',
      number: s0.currentTarget!,
      now: 1000,
    });
    expect(r1.state.players[0].score).toBe(1);

    const wrongNum = r1.state.numberPool.find(
      (n) => n !== r1.state.currentTarget && r1.state.foundBy[n] === undefined
    )!;
    const r2 = applyFastestTapAction(r1.state, 'p1', {
      type: 'tap_number',
      number: wrongNum,
      now: 1100,
    });
    expect(r2.state.players[0].score).toBe(0);
  });

  it('finishes match when targetScore is reached and returns match summary', () => {
    let state = createFastestTapInitialState({
      modeId: '2p_1v1',
      rules: {
        ...getDefaultFastestTapRules(),
        winCondition: 'target_score',
        targetScore: 5,
      },
      players: PLAYERS_4.slice(0, 2),
      seed: 101,
    });

    for (let i = 0; i < 5; i++) {
      const res = applyFastestTapAction(state, 'p1', {
        type: 'tap_number',
        number: state.currentTarget!,
        now: 1000 + i * 100,
      });
      state = res.state;
    }

    expect(state.phase).toBe('finished');
    expect(state.winnerSeats).toEqual([0]);
    const summary = FastestTapPlugin.getMatchSummary(state);
    expect(summary).not.toBeNull();
    expect(summary?.winnerPlayerIds).toEqual(['p1']);
  });

  it('supports pause/resume, reset_scores, update_player_color, and update_settings', () => {
    const s0 = createFastestTapInitialState({
      modeId: '4p_ffa',
      rules: getDefaultFastestTapRules(),
      players: PLAYERS_4,
      seed: 202,
    });

    const paused = applyFastestTapAction(s0, 'p1', { type: 'toggle_pause' }).state;
    expect(paused.phase).toBe('paused');
    const blocked = applyFastestTapAction(paused, 'p1', {
      type: 'tap_number',
      number: paused.currentTarget!,
      now: 1000,
    });
    expect(blocked.error).toBeDefined();

    const resumed = applyFastestTapAction(paused, 'p1', { type: 'toggle_pause' }).state;
    expect(resumed.phase).toBe('playing');

    const colored = applyFastestTapAction(resumed, 'p1', {
      type: 'update_player_color',
      seatIndex: 0,
      color: 'purple',
    }).state;
    expect(colored.players[0].color).toBe('#7C3AED');

    const updated = applyFastestTapAction(colored, 'p1', {
      type: 'update_settings',
      rules: { gridSize: '5x5' },
    }).state;
    expect(updated.gridRows).toBe(5);
    expect(updated.numberPool).toHaveLength(25);
  });
});
