import { describe, expect, it } from 'vitest';
import {
  BeachTowelsPlugin,
  applyBeachTowelsAction,
  createBeachTowelsInitialState,
  getDefaultBeachTowelsRules,
  getLegalPlacements,
  handleBeachTowelsTimeout,
} from './index.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    avatar: '🏖️',
    seatIndex: i,
    teamIndex: i,
  }));
}

describe('Beach Towels Engine', () => {
  it('initializes a 6x6 2-player game with fixed alternating directions', () => {
    const state = createBeachTowelsInitialState({
      modeId: '2p_1v1',
      rules: getDefaultBeachTowelsRules(),
      players: makePlayers(2),
    });

    expect(state.phase).toBe('playing');
    expect(state.board).toHaveLength(36);
    expect(state.players[0].currentDirection).toBe('vertical');
    expect(state.players[1].currentDirection).toBe('horizontal');
    expect(state.currentTurnSeat).toBe(0);
  });

  it('validates vertical and horizontal placements and rejects overlaps or out-of-bounds', () => {
    let state = createBeachTowelsInitialState({
      modeId: '2p_1v1',
      rules: getDefaultBeachTowelsRules(),
      players: makePlayers(2),
    });

    // Out of bounds vertical at bottom row (row=5)
    const oob = applyBeachTowelsAction(state, 'p1', { type: 'place_towel', row: 5, col: 0 });
    expect(oob.error).toBeDefined();

    // Valid vertical at (0,0) -> cells 0 and 6
    const res1 = applyBeachTowelsAction(state, 'p1', { type: 'place_towel', row: 0, col: 0 });
    expect(res1.error).toBeUndefined();
    state = res1.state;
    expect(state.board[0]).toBe(1);
    expect(state.board[6]).toBe(1);
    expect(state.lastTowelId).toBe(1);
    expect(state.currentTurnSeat).toBe(1);

    // P2 tries overlapping horizontal at (1,0) -> cells 6 and 7 (6 is occupied!)
    const overlap = applyBeachTowelsAction(state, 'p2', { type: 'place_towel', row: 1, col: 0 });
    expect(overlap.error).toBeDefined();

    // Valid horizontal at (1,1) -> cells 7 and 8
    const res2 = applyBeachTowelsAction(state, 'p2', { type: 'place_towel', row: 1, col: 1 });
    expect(res2.error).toBeUndefined();
    state = res2.state;
    expect(state.board[7]).toBe(2);
    expect(state.board[8]).toBe(2);
    expect(state.lastTowelId).toBe(2);
  });

  it('supports rotate_round direction mode where each player flips direction every round', () => {
    let state = createBeachTowelsInitialState({
      modeId: '2p_1v1',
      rules: { ...getDefaultBeachTowelsRules(), directionMode: 'rotate_round' },
      players: makePlayers(2),
    });

    expect(state.players[0].currentDirection).toBe('vertical');
    expect(state.players[1].currentDirection).toBe('horizontal');

    // P1 places vertical, then P1's next direction becomes horizontal
    state = applyBeachTowelsAction(state, 'p1', { type: 'place_towel', row: 0, col: 0 }).state;
    expect(state.players[0].currentDirection).toBe('horizontal');

    // P2 places horizontal, then P2's next direction becomes vertical
    state = applyBeachTowelsAction(state, 'p2', { type: 'place_towel', row: 0, col: 1 }).state;
    expect(state.players[1].currentDirection).toBe('vertical');
    expect(state.roundNumber).toBe(2);
  });

  it('supports free_choice direction mode with pre-game choosing phase', () => {
    let state = createBeachTowelsInitialState({
      modeId: '3p_ffa',
      rules: { ...getDefaultBeachTowelsRules(), directionMode: 'free_choice' },
      players: makePlayers(3),
    });

    expect(state.phase).toBe('choosing_directions');
    expect(BeachTowelsPlugin.getCurrentTurnPlayerId(state)).toBe('p1');

    // Cannot place towel before choosing directions
    const premature = applyBeachTowelsAction(state, 'p1', { type: 'place_towel', row: 0, col: 0 });
    expect(premature.error).toBeDefined();

    state = applyBeachTowelsAction(state, 'p1', {
      type: 'choose_direction',
      orientation: 'horizontal',
    }).state;
    state = applyBeachTowelsAction(state, 'p2', {
      type: 'choose_direction',
      orientation: 'horizontal',
    }).state;
    expect(state.phase).toBe('choosing_directions');

    state = applyBeachTowelsAction(state, 'p3', {
      type: 'choose_direction',
      orientation: 'vertical',
    }).state;

    expect(state.phase).toBe('playing');
    expect(state.players[0].currentDirection).toBe('horizontal');
    expect(state.players[1].currentDirection).toBe('horizontal');
    expect(state.players[2].currentDirection).toBe('vertical');
  });

  it('eliminates trapped players in 3p_ffa and declares the last survivor winner', () => {
    // Play a full game to completion via timeout/random legal moves on a 5x5 board
    let state = createBeachTowelsInitialState({
      modeId: '3p_ffa',
      rules: { ...getDefaultBeachTowelsRules(), gridSize: 5 },
      players: makePlayers(3),
    });

    let safety = 0;
    while (state.phase === 'playing' && safety < 50) {
      const active = state.players[state.currentTurnSeat];
      const legal = getLegalPlacements(
        state.board,
        state.rules.gridSize,
        active.currentDirection!
      );
      expect(legal.length).toBeGreaterThan(0);
      state = applyBeachTowelsAction(state, active.id, {
        type: 'place_towel',
        row: legal[0].row,
        col: legal[0].col,
      }).state;
      safety++;
    }

    expect(state.phase).toBe('finished');
    expect(state.winnerIds).toHaveLength(1);
    expect(state.eliminatedOrder).toHaveLength(2);

    const summary = BeachTowelsPlugin.getMatchSummary(state);
    expect(summary).not.toBeNull();
    expect(summary!.winnerPlayerIds).toEqual(state.winnerIds);
  });

  it('handles turn timeout in both choosing_directions and playing phases', () => {
    let state = createBeachTowelsInitialState({
      modeId: '2p_1v1',
      rules: { ...getDefaultBeachTowelsRules(), directionMode: 'free_choice' },
      players: makePlayers(2),
    });

    state = handleBeachTowelsTimeout(state).state;
    state = handleBeachTowelsTimeout(state).state;
    expect(state.phase).toBe('playing');

    state = handleBeachTowelsTimeout(state).state;
    expect(state.towels).toHaveLength(1);
  });
});
