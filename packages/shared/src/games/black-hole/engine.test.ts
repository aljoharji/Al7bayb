import { describe, expect, it } from 'vitest';
import {
  BlackHolePlugin,
  TOTAL_CELLS,
  applyBlackHoleAction,
  createBlackHoleInitialState,
  getAdjacentCellIndices,
  getDefaultBlackHoleRules,
  handleBlackHoleTimeout,
  rowColToIndex,
} from './index.js';

const twoPlayers = [
  { id: 'p1', name: 'أحمد', avatar: '☕', seatIndex: 0, teamIndex: 0, color: 'red' },
  { id: 'p2', name: 'سالم', avatar: '🌙', seatIndex: 1, teamIndex: 1, color: 'blue' },
];

describe('Black Hole Engine', () => {
  it('initializes a 21-cell empty pyramid with 1..10 for each player', () => {
    const state = createBlackHoleInitialState({
      modeId: '2p_1v1',
      rules: getDefaultBlackHoleRules(),
      players: twoPlayers,
    });

    expect(state.board).toHaveLength(TOTAL_CELLS);
    expect(state.board.every((c) => c.ownerSeat === null && c.value === null)).toBe(true);
    expect(state.players[0].remainingNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(state.players[1].remainingNumbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(state.currentTurnSeat).toBe(0);
    expect(state.phase).toBe('playing');
  });

  it('computes pyramid adjacency accurately', () => {
    // Apex (0,0) -> (1,0)=1, (1,1)=2
    expect(getAdjacentCellIndices(rowColToIndex(0, 0))).toEqual([1, 2]);

    // Right edge of row 2: (2,2)=5 -> (1,1)=2, (2,1)=4, (3,2)=8, (3,3)=9
    expect(getAdjacentCellIndices(rowColToIndex(2, 2))).toEqual([2, 4, 8, 9]);

    // Interior cell (2,1)=4 -> (1,0)=1, (1,1)=2, (2,0)=3, (2,2)=5, (3,1)=7, (3,2)=8
    expect(getAdjacentCellIndices(rowColToIndex(2, 1))).toEqual([1, 2, 3, 5, 7, 8]);
  });

  it('enforces sequential order and rejects invalid moves', () => {
    let state = createBlackHoleInitialState({
      modeId: '2p_1v1',
      rules: getDefaultBlackHoleRules(),
      players: twoPlayers,
    });

    // Out of order value in sequential mode
    const badVal = applyBlackHoleAction(state, 'p1', { type: 'place_number', cellIndex: 0, value: 5 });
    expect(badVal.error).toBeDefined();

    // Out of turn
    const badTurn = applyBlackHoleAction(state, 'p2', { type: 'place_number', cellIndex: 0 });
    expect(badTurn.error).toBeDefined();

    // Valid move: p1 places 1 at cell 0
    const ok = applyBlackHoleAction(state, 'p1', { type: 'place_number', cellIndex: 0 });
    expect(ok.error).toBeUndefined();
    state = ok.state;
    expect(state.board[0].ownerSeat).toBe(0);
    expect(state.board[0].value).toBe(1);
    expect(state.players[0].remainingNumbers).toEqual([2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(state.currentTurnSeat).toBe(1);

    // Duplicate cell
    const dupCell = applyBlackHoleAction(state, 'p2', { type: 'place_number', cellIndex: 0 });
    expect(dupCell.error).toBeDefined();
  });

  it('supports free-choice mode and prevents reusing numbers', () => {
    let state = createBlackHoleInitialState({
      modeId: '2p_1v1',
      rules: { ...getDefaultBlackHoleRules(), orderMode: 'free' },
      players: twoPlayers,
    });

    const ok = applyBlackHoleAction(state, 'p1', { type: 'place_number', cellIndex: 4, value: 10 });
    expect(ok.error).toBeUndefined();
    state = ok.state;
    expect(state.board[4].value).toBe(10);
    expect(state.players[0].remainingNumbers).not.toContain(10);

    // p2 places 7
    state = applyBlackHoleAction(state, 'p2', { type: 'place_number', cellIndex: 5, value: 7 }).state;

    // p1 cannot reuse 10
    const reuse = applyBlackHoleAction(state, 'p1', { type: 'place_number', cellIndex: 6, value: 10 });
    expect(reuse.error).toBeDefined();
  });

  it('finishes after 20 placements, identifies the Black Hole, and crowns highest sum winner', () => {
    let state = createBlackHoleInitialState({
      modeId: '2p_1v1',
      rules: { ...getDefaultBlackHoleRules(), orderMode: 'sequential', winCondition: 'highest' },
      players: twoPlayers,
    });

    // Leave cell 0 (apex) as the Black Hole!
    // Neighbors of cell 0 are cell 1 (p1's 1) and cell 2 (p2's 1) -> wait, let's make p2 win:
    // p1 places at 1, 3, 4, ..., 19 (odd indices), p2 places at 2, 4...
    // Specifically: cell 1 gets p1's 1, cell 2 gets p2's 10 if we use free mode, or in sequential:
    // Let's place p1 at cells 1..10 (1..10) and p2 at cells 11..20 (1..10):
    // Cell 0's neighbors are 1 (p1=1) and 2 (p1=2) -> p1 sum = 3, p2 sum = 0!
    for (let i = 0; i < 10; i++) {
      const p1Cell = 1 + i; // cells 1..10
      const p2Cell = 11 + i; // cells 11..20
      state = applyBlackHoleAction(state, 'p1', { type: 'place_number', cellIndex: p1Cell }).state;
      state = applyBlackHoleAction(state, 'p2', { type: 'place_number', cellIndex: p2Cell }).state;
    }

    expect(state.phase).toBe('finished');
    expect(state.blackHoleIndex).toBe(0);
    expect(state.adjacentCellIndices).toEqual([1, 2]);
    expect(state.players[0].score).toBe(3); // 1 + 2
    expect(state.players[0].adjacentNumbers).toEqual([1, 2]);
    expect(state.players[1].score).toBe(0);
    expect(state.winnerSeats).toEqual([0]);
    expect(state.isDraw).toBe(false);

    const summary = BlackHolePlugin.getMatchSummary(state);
    expect(summary?.winnerPlayerIds).toEqual(['p1']);
  });

  it('supports lowest-sum win condition and draw detection', () => {
    let state = createBlackHoleInitialState({
      modeId: '2p_1v1',
      rules: { ...getDefaultBlackHoleRules(), orderMode: 'sequential', winCondition: 'lowest' },
      players: twoPlayers,
    });

    // Leave cell 0 (apex) empty.
    // p1 places 1 at cell 1, p2 places 1 at cell 2 -> both have sum 1 around cell 0 => DRAW!
    state = applyBlackHoleAction(state, 'p1', { type: 'place_number', cellIndex: 1 }).state;
    state = applyBlackHoleAction(state, 'p2', { type: 'place_number', cellIndex: 2 }).state;

    for (let i = 0; i < 9; i++) {
      state = applyBlackHoleAction(state, 'p1', { type: 'place_number', cellIndex: 3 + i * 2 }).state;
      state = applyBlackHoleAction(state, 'p2', { type: 'place_number', cellIndex: 4 + i * 2 }).state;
    }

    expect(state.phase).toBe('finished');
    expect(state.blackHoleIndex).toBe(0);
    expect(state.players[0].score).toBe(1);
    expect(state.players[1].score).toBe(1);
    expect(state.isDraw).toBe(true);
    expect(state.winnerSeats).toEqual([]);
  });

  it('handles turn timeout by placing a number automatically', () => {
    const state = createBlackHoleInitialState({
      modeId: '2p_1v1',
      rules: getDefaultBlackHoleRules(),
      players: twoPlayers,
    });

    const timedOut = handleBlackHoleTimeout(state);
    expect(timedOut.state.turnNumber).toBe(2);
    expect(timedOut.state.currentTurnSeat).toBe(1);
    expect(timedOut.state.players[0].remainingNumbers).toHaveLength(9);
  });
});
