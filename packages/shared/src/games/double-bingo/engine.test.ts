import { describe, expect, it } from 'vitest';
import {
  DoubleBingoPlugin,
  applyDoubleBingoAction,
  computeCompletedLines,
  createDoubleBingoInitialState,
  getDefaultDoubleBingoRules,
  handleDoubleBingoTimeout,
  sanitizeDoubleBingoState,
} from './index.js';

const PLAYERS = [
  { id: 'p1', name: 'أحمد', avatar: '🔵', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'سارة', avatar: '🔴', seatIndex: 1, teamIndex: 1 },
];

describe('Double Bingo Engine', () => {
  it('generates two distinct 5x5 boards containing numbers 1..25', () => {
    const state = createDoubleBingoInitialState({
      modeId: '2p_1v1',
      rules: getDefaultDoubleBingoRules(),
      players: PLAYERS,
      seed: 42,
    });

    for (const p of state.players) {
      expect(p.board).toHaveLength(25);
      const sorted = [...(p.board ?? [])].sort((a, b) => a - b);
      expect(sorted).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
    }
    expect(state.players[0].board).not.toEqual(state.players[1].board);
  });

  it('hides opponent board during play and hides P1 first pick from P2 until P2 confirms board', () => {
    const state0 = createDoubleBingoInitialState({
      modeId: '2p_1v1',
      rules: getDefaultDoubleBingoRules(),
      players: PLAYERS,
      seed: 7,
    });

    // P1 can reshuffle before picking
    const p1Reshuffle = applyDoubleBingoAction(state0, 'p1', { type: 'reshuffle_board' });
    expect(p1Reshuffle.error).toBeUndefined();

    // P1 picks number 12
    const afterP1Pick = applyDoubleBingoAction(p1Reshuffle.state, 'p1', {
      type: 'pick_number',
      number: 12,
    });
    expect(afterP1Pick.error).toBeUndefined();
    expect(afterP1Pick.state.currentTurnSeat).toBe(1);

    // Sanitized view for P2: P1 board is null, AND pickedNumbers/lastPick are hidden until P2 confirms!
    const p2ViewBeforeConfirm = sanitizeDoubleBingoState(afterP1Pick.state, 'p2');
    expect(p2ViewBeforeConfirm.players[0].board).toBeNull();
    expect(p2ViewBeforeConfirm.players[1].board).toHaveLength(25);
    expect(p2ViewBeforeConfirm.pickedNumbers).toEqual([]);
    expect(p2ViewBeforeConfirm.lastPick).toBeNull();

    // P2 can reshuffle without knowing P1's pick
    const p2Reshuffle = applyDoubleBingoAction(afterP1Pick.state, 'p2', { type: 'reshuffle_board' });
    expect(p2Reshuffle.error).toBeUndefined();

    // P2 cannot pick before confirming board
    const prematurePick = applyDoubleBingoAction(p2Reshuffle.state, 'p2', {
      type: 'pick_number',
      number: 5,
    });
    expect(prematurePick.error).toBeDefined();

    // P2 confirms board -> P1's first pick is now visible, reshuffle is locked
    const afterConfirm = applyDoubleBingoAction(p2Reshuffle.state, 'p2', { type: 'confirm_board' });
    expect(afterConfirm.error).toBeUndefined();
    const p2ViewAfterConfirm = sanitizeDoubleBingoState(afterConfirm.state, 'p2');
    expect(p2ViewAfterConfirm.pickedNumbers).toEqual([12]);
    expect(p2ViewAfterConfirm.lastPick?.number).toBe(12);

    // Reshuffling after confirm fails
    const lateReshuffle = applyDoubleBingoAction(afterConfirm.state, 'p2', {
      type: 'reshuffle_board',
    });
    expect(lateReshuffle.error).toBeDefined();
  });

  it('prevents picking the same number twice and enforces turns', () => {
    const state = createDoubleBingoInitialState({
      modeId: '2p_1v1',
      rules: getDefaultDoubleBingoRules(),
      players: PLAYERS,
      seed: 10,
    });

    // Wrong turn
    const wrongTurn = applyDoubleBingoAction(state, 'p2', { type: 'pick_number', number: 1 });
    expect(wrongTurn.error).toBeDefined();

    const s1 = applyDoubleBingoAction(state, 'p1', { type: 'pick_number', number: 9 }).state;
    const s2 = applyDoubleBingoAction(s1, 'p2', { type: 'confirm_board' }).state;

    // Duplicate number
    const dup = applyDoubleBingoAction(s2, 'p2', { type: 'pick_number', number: 9 });
    expect(dup.error).toBeDefined();
  });

  it('detects rows, columns, and diagonals and declares winner on reaching winningLines', () => {
    const base = createDoubleBingoInitialState({
      modeId: '2p_1v1',
      rules: { ...getDefaultDoubleBingoRules(), winningLines: 2 },
      players: PLAYERS,
      seed: 1,
    });

    // Deterministic boards:
    // P1 board: 1..25 in order (row 0 = 1..5, col 0 = 1,6,11,16,21)
    // P2 board: reversed 25..1 (no overlapping line with P1's row 0 + col 0 early)
    const p1Board = Array.from({ length: 25 }, (_, i) => i + 1);
    const p2Board = [
      25, 24, 23, 22, 10,
      20, 19, 18, 17, 15,
      14, 13, 12, 9, 8,
      7, 5, 4, 3, 2,
      1, 6, 11, 16, 21, // wait, that's row 4 for P2! Let's shuffle P2 safely:
    ];
    // Use a board for P2 where 1,2,3,4,5,6,11,16,21 don't form 2 lines
    const safeP2Board = [
      25, 1, 24, 6, 23,
      11, 22, 2, 20, 16,
      19, 18, 3, 17, 21,
      15, 4, 14, 13, 12,
      5, 10, 9, 8, 7,
    ];

    let s = {
      ...base,
      players: [
        { ...base.players[0], board: p1Board, boardLocked: true },
        { ...base.players[1], board: safeP2Board, boardLocked: true },
      ] as typeof base.players,
    };

    const sequence = [
      { by: 'p1', num: 1 },
      { by: 'p2', num: 2 },
      { by: 'p1', num: 3 },
      { by: 'p2', num: 4 },
      { by: 'p1', num: 5 }, // P1 completes row-0 (1,2,3,4,5) -> BINGO 1!
      { by: 'p2', num: 6 },
      { by: 'p1', num: 11 },
      { by: 'p2', num: 16 },
      { by: 'p1', num: 21 }, // P1 completes col-0 (1,6,11,16,21) -> BINGO 2! Win!
    ];

    for (let i = 0; i < sequence.length; i++) {
      const step = sequence[i];
      const res = applyDoubleBingoAction(s, step.by, { type: 'pick_number', number: step.num });
      expect(res.error).toBeUndefined();
      s = res.state;
      if (i === 4) {
        expect(s.players[0].completedLines).toHaveLength(1);
        expect(s.firstBingoAnnouncedSeats).toContain(0);
        expect(s.phase).toBe('playing');
      }
    }

    expect(s.phase).toBe('finished');
    expect(s.isDraw).toBe(false);
    expect(s.winnerSeat).toBe(0);
    expect(s.winnerPlayerIds).toEqual(['p1']);

    // On finished, sanitizeStateForPlayer reveals BOTH boards
    const p2EndView = sanitizeDoubleBingoState(s, 'p2');
    expect(p2EndView.players[0].board).toEqual(p1Board);
    expect(p2EndView.players[1].board).toEqual(safeP2Board);
  });

  it('declares a Draw when both players complete winningLines simultaneously', () => {
    const base = createDoubleBingoInitialState({
      modeId: '2p_1v1',
      rules: { ...getDefaultDoubleBingoRules(), winningLines: 1 },
      players: PLAYERS,
    });

    const board = Array.from({ length: 25 }, (_, i) => i + 1);
    let s = {
      ...base,
      players: [
        { ...base.players[0], board, boardLocked: true },
        { ...base.players[1], board: [...board], boardLocked: true },
      ] as typeof base.players,
    };

    // Diagonal main: 1, 7, 13, 19, 25
    const picks = [
      { by: 'p1', num: 1 },
      { by: 'p2', num: 7 },
      { by: 'p1', num: 13 },
      { by: 'p2', num: 19 },
      { by: 'p1', num: 25 },
    ];
    for (const p of picks) {
      s = applyDoubleBingoAction(s, p.by, { type: 'pick_number', number: p.num }).state;
    }

    expect(s.phase).toBe('finished');
    expect(s.isDraw).toBe(true);
    expect(s.winnerSeat).toBeNull();
    expect(s.winnerPlayerIds).toEqual([]);
    expect(DoubleBingoPlugin.getMatchSummary(s)?.winnerPlayerIds).toEqual([]);
  });

  it('handles turn timeout cleanly even when P2 has not confirmed board yet', () => {
    const state = createDoubleBingoInitialState({
      modeId: '2p_1v1',
      rules: { ...getDefaultDoubleBingoRules(), turnTimerSeconds: 15 },
      players: PLAYERS,
      seed: 99,
    });

    const s1 = applyDoubleBingoAction(state, 'p1', { type: 'pick_number', number: 1 }).state;
    const afterTimeout = handleDoubleBingoTimeout(s1);
    expect(afterTimeout.state.players[1].boardLocked).toBe(true);
    expect(afterTimeout.state.pickedNumbers).toHaveLength(2);
    expect(afterTimeout.state.currentTurnSeat).toBe(0);
  });

  it('computes all 12 possible lines correctly', () => {
    const board = Array.from({ length: 25 }, (_, i) => i + 1);
    const allPicked = Array.from({ length: 25 }, (_, i) => i + 1);
    expect(computeCompletedLines(board, allPicked)).toHaveLength(12);
  });
});
