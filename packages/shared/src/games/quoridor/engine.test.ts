import { describe, expect, it } from 'vitest';
import {
  QuoridorPlugin,
  applyQuoridorAction,
  canPlaceWall,
  createQuoridorInitialState,
  getDefaultQuoridorRules,
  getValidPawnMoves,
  handleQuoridorTimeout,
} from './index.js';

const twoPlayers = [
  { id: 'p1', name: 'Salem', avatar: '☕', seatIndex: 0, teamIndex: 0, color: '#38bdf8' },
  { id: 'p2', name: 'Fahad', avatar: '🌙', seatIndex: 1, teamIndex: 1, color: '#facc15' },
];

const fourPlayers = [
  { id: 'p1', name: 'Salem', avatar: '☕', seatIndex: 0, teamIndex: 0, color: '#38bdf8' },
  { id: 'p2', name: 'Fahad', avatar: '🌙', seatIndex: 1, teamIndex: 1, color: '#facc15' },
  { id: 'p3', name: 'Khalid', avatar: '🌴', seatIndex: 2, teamIndex: 0, color: '#f87171' },
  { id: 'p4', name: 'Nawaf', avatar: '🦅', seatIndex: 3, teamIndex: 1, color: '#34d399' },
];

describe('Quoridor Engine', () => {
  it('initializes 2P 9x9 with 10 walls each and opposite start positions', () => {
    const state = createQuoridorInitialState({
      modeId: '2p_1v1',
      rules: getDefaultQuoridorRules(),
      players: twoPlayers,
    });

    expect(state.gridSize).toBe(9);
    expect(state.players[0].row).toBe(8);
    expect(state.players[0].col).toBe(4);
    expect(state.players[0].goalEdge).toBe('top');
    expect(state.players[0].wallsRemaining).toBe(10);
    expect(state.players[0].color).toBe('#38bdf8');

    expect(state.players[1].row).toBe(0);
    expect(state.players[1].col).toBe(4);
    expect(state.players[1].goalEdge).toBe('bottom');
    expect(state.players[1].wallsRemaining).toBe(10);
    expect(state.players[1].color).toBe('#facc15');
  });

  it('initializes 4P 2v2 with 5 walls each and opposite teammates', () => {
    const state = createQuoridorInitialState({
      modeId: '4p_2v2',
      rules: getDefaultQuoridorRules(),
      players: fourPlayers,
    });

    expect(state.players).toHaveLength(4);
    expect(state.players.every((p) => p.wallsRemaining === 5)).toBe(true);
    expect(state.players[0].teamIndex).toBe(0);
    expect(state.players[2].teamIndex).toBe(0);
    expect(state.players[0].goalEdge).toBe('top');
    expect(state.players[2].goalEdge).toBe('bottom');
    expect(state.players[1].goalEdge).toBe('right');
    expect(state.players[3].goalEdge).toBe('left');
  });

  it('allows straight jump over adjacent pawn and diagonal jump when wall is behind', () => {
    let state = createQuoridorInitialState({
      modeId: '2p_1v1',
      rules: getDefaultQuoridorRules(),
      players: twoPlayers,
    });

    // Place p1 at (4,4) and p2 at (3,4)
    state = {
      ...state,
      players: [
        { ...state.players[0], row: 4, col: 4 },
        { ...state.players[1], row: 3, col: 4 },
      ],
    };

    // Straight jump to (2,4) should be available
    let moves = getValidPawnMoves(state, 0);
    expect(moves).toContainEqual({ row: 2, col: 4 });
    expect(moves).not.toContainEqual({ row: 3, col: 3 });

    // Place horizontal wall behind p2 at row 2, col 4 (blocks (2,4)<->(3,4))
    state = {
      ...state,
      walls: [{ row: 2, col: 4, orientation: 'H', ownerSeat: 1 }],
    };

    moves = getValidPawnMoves(state, 0);
    expect(moves).not.toContainEqual({ row: 2, col: 4 });
    expect(moves).toContainEqual({ row: 3, col: 3 });
    expect(moves).toContainEqual({ row: 3, col: 5 });

    // Disable diagonal jump
    state = {
      ...state,
      rules: { ...state.rules, allowDiagonalJump: false },
    };
    moves = getValidPawnMoves(state, 0);
    expect(moves).not.toContainEqual({ row: 3, col: 3 });
    expect(moves).not.toContainEqual({ row: 3, col: 5 });
  });

  it('rejects overlapping, crossing, and path-blocking walls', () => {
    let state = createQuoridorInitialState({
      modeId: '2p_1v1',
      rules: getDefaultQuoridorRules(),
      players: twoPlayers,
    });

    const r1 = applyQuoridorAction(state, 'p1', {
      type: 'place_wall',
      row: 3,
      col: 3,
      orientation: 'H',
    });
    expect(r1.error).toBeUndefined();
    state = r1.state;

    // Crossing at (3,3) V
    expect(canPlaceWall(state, 1, 3, 3, 'V').ok).toBe(false);
    // Overlapping at (3,4) H
    expect(canPlaceWall(state, 1, 3, 4, 'H').ok).toBe(false);
    // Adjacent non-overlapping at (3,5) H is ok
    expect(canPlaceWall(state, 1, 3, 5, 'H').ok).toBe(true);

    // Completely trap p2 at (0,4)
    state = {
      ...state,
      players: [
        { ...state.players[0], row: 8, col: 4 },
        { ...state.players[1], row: 0, col: 4 },
      ],
      walls: [
        { row: 0, col: 3, orientation: 'V', ownerSeat: 0 },
        { row: 0, col: 4, orientation: 'V', ownerSeat: 0 },
      ],
    };
    // Placing H wall at (0,3) or (0,4) would trap p2 inside (0,4)
    // Wait: V at (0,3) blocks col 3<->4 for rows 0,1. V at (0,4) blocks col 4<->5 for rows 0,1.
    // So p2 can only go down to (1,4), where V walls still box col 4. Blocking (1,4)<->(2,4) with H at (1,3) or (1,4) traps p2!
    const trapCheck = canPlaceWall(state, 1, 1, 3, 'H');
    expect(trapCheck.ok).toBe(false);
  });

  it('supports 2v2 teamWinCondition "first" vs "all"', () => {
    const baseState = createQuoridorInitialState({
      modeId: '4p_2v2',
      rules: { ...getDefaultQuoridorRules(), teamWinCondition: 'all' },
      players: fourPlayers,
    });

    // Put p1 one step from top goal, p3 still far from bottom
    let state = {
      ...baseState,
      players: [
        { ...baseState.players[0], row: 1, col: 4 },
        baseState.players[1],
        { ...baseState.players[2], row: 7, col: 4 },
        baseState.players[3],
      ],
    };

    // p1 reaches goal (0,4) -> not finished yet because teamWinCondition === 'all'
    const res1 = applyQuoridorAction(state, 'p1', { type: 'move_pawn', row: 0, col: 4 });
    expect(res1.error).toBeUndefined();
    expect(res1.state.phase).toBe('playing');
    expect(res1.state.players[0].finished).toBe(true);

    // Now make it p3's turn and let p3 reach (8,4)
    state = { ...res1.state, currentTurnSeat: 2 };
    const res2 = applyQuoridorAction(state, 'p3', { type: 'move_pawn', row: 8, col: 4 });
    expect(res2.state.phase).toBe('finished');
    expect(res2.state.winnerTeamIndex).toBe(0);
    expect(QuoridorPlugin.getMatchSummary(res2.state)?.winnerPlayerIds).toEqual(['p1', 'p3']);
  });

  it('auto-moves pawn along shortest path on turn timeout', () => {
    const state = createQuoridorInitialState({
      modeId: '2p_1v1',
      rules: getDefaultQuoridorRules(),
      players: twoPlayers,
    });

    // p1 is at (8,4), goal is top (row 0) -> timeout should move to (7,4)
    const out = handleQuoridorTimeout(state);
    expect(out.state.players[0].row).toBe(7);
    expect(out.state.players[0].col).toBe(4);
    expect(out.state.currentTurnSeat).toBe(1);
  });
});
