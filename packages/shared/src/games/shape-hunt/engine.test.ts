import { describe, expect, it } from 'vitest';
import {
  ShapeHuntPlugin,
  WRONG_TAP_FREEZE_MS,
  applyShapeHuntAction,
  createShapeHuntInitialState,
  getDefaultShapeHuntRules,
} from './index.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    avatar: '🎲',
    seatIndex: i,
    teamIndex: i,
  }));
}

describe('Shape Hunt engine', () => {
  it('generates unique tiles for 6x6, 8x6, and 8x8 boards', () => {
    for (const boardSize of ['6x6', '8x6', '8x8'] as const) {
      const rules = { ...getDefaultShapeHuntRules(), boardSize };
      const state = createShapeHuntInitialState({
        modeId: '4p_ffa',
        rules,
        players: makePlayers(4),
        seed: 42,
      });
      const expectedCount = boardSize === '6x6' ? 36 : boardSize === '8x6' ? 48 : 64;
      expect(state.board).toHaveLength(expectedCount);
      const keys = new Set(state.board.map((c) => `${c.shape}-${c.color}-${c.number}`));
      expect(keys.size).toBe(expectedCount);
    }
  });

  it('supports 2 to 8 players with distinct colors', () => {
    const state = createShapeHuntInitialState({
      modeId: '8p_ffa',
      rules: getDefaultShapeHuntRules(),
      players: makePlayers(8),
      seed: 100,
    });
    expect(state.players).toHaveLength(8);
    const colors = new Set(state.players.map((p) => p.color));
    expect(colors.size).toBe(8);
  });

  it('rolls triple dice that always exist on the board', () => {
    let state = createShapeHuntInitialState({
      modeId: '4p_ffa',
      rules: getDefaultShapeHuntRules(),
      players: makePlayers(4),
      seed: 123,
    });
    const res = applyShapeHuntAction(state, 'p1', { type: 'roll_dice', playerId: 'p1' });
    state = res.state;
    expect(state.phase).toBe('searching');
    expect(state.dice).not.toBeNull();
    const match = state.board.find(
      (c) =>
        c.shape === state.dice!.shape &&
        c.color === state.dice!.color &&
        c.number === state.dice!.number,
    );
    expect(match).toBeDefined();
  });

  it('freezes player for 0.9s on wrong tap and awards 1 coin + moves pawn on correct tap', () => {
    let state = createShapeHuntInitialState({
      modeId: '2p_ffa',
      rules: { ...getDefaultShapeHuntRules(), totalRounds: 2 },
      players: makePlayers(2),
      seed: 77,
    });
    state = applyShapeHuntAction(state, 'p1', { type: 'roll_dice', playerId: 'p1' }).state;

    const matchCell = state.board.find(
      (c) =>
        c.shape === state.dice!.shape &&
        c.color === state.dice!.color &&
        c.number === state.dice!.number,
    )!;
    const wrongCell = state.board.find((c) => c.index !== matchCell.index)!;

    // Wrong tap freezes p1 for ~900ms
    const beforeWrong = Date.now();
    state = applyShapeHuntAction(state, 'p1', {
      type: 'tap_cell',
      cellIndex: wrongCell.index,
      playerId: 'p1',
    }).state;
    expect(state.players[0].wrongTaps).toBe(1);
    expect(state.players[0].frozenUntil).toBeGreaterThanOrEqual(beforeWrong + WRONG_TAP_FREEZE_MS - 50);

    // Player 2 taps the right cell and wins round 1
    state = applyShapeHuntAction(state, 'p2', {
      type: 'tap_cell',
      cellIndex: matchCell.index,
      playerId: 'p2',
    }).state;
    expect(state.players[1].coins).toBe(1);
    expect(state.players[1].pawnCellIndex).toBe(matchCell.index);
    expect(state.phase).toBe('waiting_roll');
    expect(state.roundNumber).toBe(2);
  });

  it('supports local shared claim_local_win flow and finishes after totalRounds', () => {
    let state = createShapeHuntInitialState({
      modeId: '3p_ffa',
      rules: { ...getDefaultShapeHuntRules(), totalRounds: 1 },
      players: makePlayers(3),
      seed: 99,
    });
    state = applyShapeHuntAction(state, 'p1', { type: 'roll_dice' }).state;
    const matchCell = state.board.find(
      (c) =>
        c.shape === state.dice!.shape &&
        c.color === state.dice!.color &&
        c.number === state.dice!.number,
    )!;

    state = applyShapeHuntAction(state, 'p1', {
      type: 'tap_cell',
      cellIndex: matchCell.index,
      isLocalShared: true,
    }).state;
    expect(state.phase).toBe('claiming_local');
    expect(state.pendingClaimCellIndex).toBe(matchCell.index);

    state = applyShapeHuntAction(state, 'p1', {
      type: 'claim_local_win',
      seatIndex: 2,
    }).state;
    expect(state.phase).toBe('finished');
    expect(state.players[2].coins).toBe(1);
    expect(state.players[2].pawnCellIndex).toBe(matchCell.index);
    expect(state.winnerSeats).toEqual([2]);
    expect(ShapeHuntPlugin.getMatchSummary(state)?.winnerPlayerIds).toEqual(['p3']);
  });
});
