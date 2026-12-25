import { describe, expect, it } from 'vitest';
import {
  LinesAndBoxesPlugin,
  applyLinesAndBoxesAction,
  createLinesAndBoxesInitialState,
  getDefaultLinesAndBoxesRules,
  handleLinesAndBoxesTimeout,
} from './index.js';

const twoPlayers = [
  { id: 'p1', name: 'Salem', avatar: '☕', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'Fahad', avatar: '🌙', seatIndex: 1, teamIndex: 1 },
];

const fourPlayers = [
  { id: 'p1', name: 'Salem', avatar: '☕', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'Fahad', avatar: '🌙', seatIndex: 1, teamIndex: 1 },
  { id: 'p3', name: 'Khalid', avatar: '🦅', seatIndex: 2, teamIndex: 0 },
  { id: 'p4', name: 'Nawaf', avatar: '🌴', seatIndex: 3, teamIndex: 1 },
];

describe('Lines & Boxes Engine', () => {
  it('initializes 3x3 board with 12 hEdges, 12 vEdges, and 9 boxes', () => {
    const state = createLinesAndBoxesInitialState({
      modeId: '2p_1v1',
      rules: getDefaultLinesAndBoxesRules(),
      players: twoPlayers,
    });

    expect(state.gridSize).toBe(3);
    expect(state.hEdges).toHaveLength(12);
    expect(state.vEdges).toHaveLength(12);
    expect(state.boxes).toHaveLength(9);
    expect(state.currentTurnSeat).toBe(0);
    expect(state.phase).toBe('playing');
  });

  it('alternates turns when no box is closed and grants extra turn when box is closed', () => {
    let state = createLinesAndBoxesInitialState({
      modeId: '2p_1v1',
      rules: { ...getDefaultLinesAndBoxesRules(), extraTurnOnBox: true },
      players: twoPlayers,
    });

    // p1 draws top of (0,0) -> no box, turn passes to p2
    let res = applyLinesAndBoxesAction(state, 'p1', { type: 'draw_line', orientation: 'h', row: 0, col: 0 });
    expect(res.error).toBeUndefined();
    state = res.state;
    expect(state.currentTurnSeat).toBe(1);

    // p2 draws left of (0,0) -> turn passes to p1
    res = applyLinesAndBoxesAction(state, 'p2', { type: 'draw_line', orientation: 'v', row: 0, col: 0 });
    state = res.state;
    expect(state.currentTurnSeat).toBe(0);

    // p1 draws bottom of (0,0) -> turn passes to p2
    res = applyLinesAndBoxesAction(state, 'p1', { type: 'draw_line', orientation: 'h', row: 1, col: 0 });
    state = res.state;
    expect(state.currentTurnSeat).toBe(1);

    // p2 draws right of (0,0) -> closes box (0,0), p2 gets score 1 and keeps turn!
    res = applyLinesAndBoxesAction(state, 'p2', { type: 'draw_line', orientation: 'v', row: 0, col: 1 });
    state = res.state;
    expect(state.boxes[0]).toBe(1);
    expect(state.players[1].score).toBe(1);
    expect(state.currentTurnSeat).toBe(1);
  });

  it('claims two boxes at once when a shared middle edge completes both', () => {
    let state = createLinesAndBoxesInitialState({
      modeId: '2p_1v1',
      rules: { ...getDefaultLinesAndBoxesRules(), extraTurnOnBox: true },
      players: twoPlayers,
    });

    // Setup 3 sides of (0,0) and 3 sides of (0,1), leaving shared v(0,1)
    const moves: Array<[string, 'h' | 'v', number, number]> = [
      ['p1', 'h', 0, 0],
      ['p2', 'h', 1, 0],
      ['p1', 'v', 0, 0],
      ['p2', 'h', 0, 1],
      ['p1', 'h', 1, 1],
      ['p2', 'v', 0, 2],
    ];
    for (const [pid, orientation, row, col] of moves) {
      state = applyLinesAndBoxesAction(state, pid, { type: 'draw_line', orientation, row, col }).state;
    }

    // p1 draws shared edge v(0,1) -> claims both boxes 0 and 1!
    const res = applyLinesAndBoxesAction(state, 'p1', { type: 'draw_line', orientation: 'v', row: 0, col: 1 });
    state = res.state;
    expect(state.boxes[0]).toBe(0);
    expect(state.boxes[1]).toBe(0);
    expect(state.players[0].score).toBe(2);
    expect(state.currentTurnSeat).toBe(0);
  });

  it('rejects duplicate line, out-of-turn action, and out-of-bounds edge', () => {
    let state = createLinesAndBoxesInitialState({
      modeId: '2p_1v1',
      rules: getDefaultLinesAndBoxesRules(),
      players: twoPlayers,
    });

    const wrongTurn = applyLinesAndBoxesAction(state, 'p2', { type: 'draw_line', orientation: 'h', row: 0, col: 0 });
    expect(wrongTurn.error).toBeDefined();

    const oob = applyLinesAndBoxesAction(state, 'p1', { type: 'draw_line', orientation: 'h', row: 4, col: 0 });
    expect(oob.error).toBeDefined();

    state = applyLinesAndBoxesAction(state, 'p1', { type: 'draw_line', orientation: 'h', row: 0, col: 0 }).state;

    const dup = applyLinesAndBoxesAction(state, 'p2', { type: 'draw_line', orientation: 'h', row: 0, col: 0 });
    expect(dup.error).toBeDefined();
  });

  it('supports 2v2 team scoring and extraTurnOnBox=false', () => {
    let state = createLinesAndBoxesInitialState({
      modeId: '4p_2v2',
      rules: { ...getDefaultLinesAndBoxesRules(), gridSize: 3, extraTurnOnBox: false },
      players: fourPlayers,
    });

    expect(state.teamCount).toBe(2);
    expect(state.players[0].teamIndex).toBe(0);
    expect(state.players[2].teamIndex).toBe(0);
    expect(state.players[1].teamIndex).toBe(1);

    state = applyLinesAndBoxesAction(state, 'p1', { type: 'draw_line', orientation: 'h', row: 0, col: 0 }).state;
    state = applyLinesAndBoxesAction(state, 'p2', { type: 'draw_line', orientation: 'h', row: 1, col: 0 }).state;
    state = applyLinesAndBoxesAction(state, 'p3', { type: 'draw_line', orientation: 'v', row: 0, col: 0 }).state;
    state = applyLinesAndBoxesAction(state, 'p4', { type: 'draw_line', orientation: 'v', row: 0, col: 1 }).state;

    expect(state.players[3].score).toBe(1);
    expect(state.currentTurnSeat).toBe(0);
  });

  it('plays full 3x3 game to completion via onTurnTimeout and produces match summary', () => {
    let state = createLinesAndBoxesInitialState({
      modeId: '2p_1v1',
      rules: getDefaultLinesAndBoxesRules(),
      players: twoPlayers,
    });

    let guard = 0;
    while (state.phase === 'playing' && guard < 100) {
      state = handleLinesAndBoxesTimeout(state).state;
      guard++;
    }

    expect(state.phase).toBe('finished');
    expect(state.boxes.every((b) => b !== null)).toBe(true);
    expect(state.players[0].score + state.players[1].score).toBe(9);

    const summary = LinesAndBoxesPlugin.getMatchSummary(state);
    expect(summary).not.toBeNull();
    expect(summary!.winnerPlayerIds.length).toBeGreaterThanOrEqual(1);
  });
});
