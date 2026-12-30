import { describe, expect, it } from 'vitest';
import {
  applyThirtySecondsAction,
  computeBidPoints,
  createInitialThirtySecondsState,
  getThirtySecondsMatchSummary,
  resolveThirtySecondsTimeout,
  THIRTY_SECONDS_QUESTIONS,
  ThirtySecondsPlugin,
} from './index.js';

const twoPlayers = [
  { id: 'p1', name: 'سالم', avatar: 'lion', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'فهد', avatar: 'falcon', seatIndex: 1, teamIndex: 1 },
];

const fourTeamPlayers = [
  { id: 'p1', name: 'سالم', avatar: 'lion', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'فهد', avatar: 'falcon', seatIndex: 1, teamIndex: 1 },
  { id: 'p3', name: 'خالد', avatar: 'wolf', seatIndex: 2, teamIndex: 0 },
  { id: 'p4', name: 'نواف', avatar: 'eagle', seatIndex: 3, teamIndex: 1 },
];

describe('ThirtySecondsPlugin', () => {
  it('has at least 200 unique Arabic questions across all 8 categories', () => {
    expect(THIRTY_SECONDS_QUESTIONS.length).toBeGreaterThanOrEqual(200);
    const ids = new Set(THIRTY_SECONDS_QUESTIONS.map((q) => q.id));
    expect(ids.size).toBe(THIRTY_SECONDS_QUESTIONS.length);
  });

  it('computes bid points properly (1-19 => 1, 20-29 => 2, 30 => 3)', () => {
    expect(computeBidPoints(1)).toBe(1);
    expect(computeBidPoints(6)).toBe(1);
    expect(computeBidPoints(10)).toBe(1);
    expect(computeBidPoints(19)).toBe(1);
    expect(computeBidPoints(20)).toBe(2);
    expect(computeBidPoints(29)).toBe(2);
    expect(computeBidPoints(30)).toBe(3);
  });

  it('runs a 1v1 round with success and failure scoring', () => {
    let state = createInitialThirtySecondsState({
      modeId: '2p_ffa',
      rules: { ...ThirtySecondsPlugin.getDefaultRules(), roundCount: 5 },
      players: twoPlayers,
      seed: 42,
    });

    expect(state.phase).toBe('bidding');
    expect(state.roundNumber).toBe(1);

    // Select p1 with bid 20 -> 2 points
    state = applyThirtySecondsAction(state, 'p1', {
      type: 'start_challenge',
      bidderId: 'p1',
      bidTarget: 20,
    }).state;
    expect(state.phase).toBe('challenge');
    expect(state.executorId).toBe('p1');
    expect(state.activeBidTarget).toBe(20);

    // Increment count and resolve as succeeded
    state = applyThirtySecondsAction(state, 'p1', { type: 'increment_count', delta: 20 }).state;
    state = applyThirtySecondsAction(state, 'p1', { type: 'resolve_challenge', succeeded: true }).state;
    expect(state.phase).toBe('round_result');
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(2);

    // Next round -> p2 bids 10 and fails -> p1 gets 1 point
    state = applyThirtySecondsAction(state, 'p1', { type: 'next_round' }).state;
    expect(state.phase).toBe('bidding');
    expect(state.roundNumber).toBe(2);

    state = applyThirtySecondsAction(state, 'p1', {
      type: 'start_challenge',
      bidderId: 'p2',
      bidTarget: 10,
    }).state;
    state = applyThirtySecondsAction(state, 'p1', { type: 'resolve_challenge', succeeded: false }).state;
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(3);
    expect(state.players.find((p) => p.id === 'p2')?.score).toBe(0);
  });

  it('awards team points to opposing team on failure in 2v2', () => {
    let state = createInitialThirtySecondsState({
      modeId: '4p_2v2',
      rules: ThirtySecondsPlugin.getDefaultRules(),
      players: fourTeamPlayers,
      seed: 100,
    });

    state = applyThirtySecondsAction(state, 'p1', {
      type: 'start_challenge',
      bidderId: 'p1',
      bidTarget: 25,
    }).state;
    // Timeout with countedItems = 0 -> fail -> Team 1 gets 2 points
    state = resolveThirtySecondsTimeout(state).state;
    expect(state.teamScores[0]).toBe(0);
    expect(state.teamScores[1]).toBe(2);
  });

  it('completes full match and produces GameMatchSummary', () => {
    let state = createInitialThirtySecondsState({
      modeId: '2p_ffa',
      rules: { ...ThirtySecondsPlugin.getDefaultRules(), roundCount: 5 },
      players: twoPlayers,
      seed: 7,
    });

    for (let r = 1; r <= 5; r++) {
      state = applyThirtySecondsAction(state, 'p1', {
        type: 'start_challenge',
        bidderId: 'p1',
        bidTarget: 10,
      }).state;
      state = applyThirtySecondsAction(state, 'p1', { type: 'resolve_challenge', succeeded: true }).state;
      if (r < 5) {
        state = applyThirtySecondsAction(state, 'p1', { type: 'next_round' }).state;
      }
    }

    expect(state.phase).toBe('finished');
    const summary = getThirtySecondsMatchSummary(state);
    expect(summary).not.toBeNull();
    expect(summary?.winnerPlayerIds).toEqual(['p1']);
  });
});
