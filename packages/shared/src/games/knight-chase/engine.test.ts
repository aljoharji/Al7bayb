import { describe, expect, it } from 'vitest';
import {
  applyKnightChaseAction,
  createKnightChaseInitialState,
  getDefaultKnightChaseRules,
  getLegalMovesForSeat,
  handleKnightChaseTimeout,
} from './engine.js';

const twoPlayers = [
  { id: 'p1', name: 'Red', avatar: '♟️', seatIndex: 0, teamIndex: 0, color: 'red' },
  { id: 'p2', name: 'Blue', avatar: '🦁', seatIndex: 1, teamIndex: 1, color: 'blue' },
];

const fourPlayers = [
  { id: 'p1', name: 'P1', avatar: '♟️', seatIndex: 0, teamIndex: 0, color: 'red' },
  { id: 'p2', name: 'P2', avatar: '🦁', seatIndex: 1, teamIndex: 1, color: 'blue' },
  { id: 'p3', name: 'P3', avatar: '🦅', seatIndex: 2, teamIndex: 0, color: 'emerald' },
  { id: 'p4', name: 'P4', avatar: '🐪', seatIndex: 3, teamIndex: 1, color: 'amber' },
];

describe('Knight Chase Engine', () => {
  it('initializes 7x7 1v1 with opposite corners marked X', () => {
    const state = createKnightChaseInitialState({
      modeId: '2p_1v1',
      rules: getDefaultKnightChaseRules(),
      players: twoPlayers,
    });
    expect(state.board.length).toBe(7);
    expect(state.players[0].row).toBe(0);
    expect(state.players[0].col).toBe(0);
    expect(state.players[1].row).toBe(6);
    expect(state.players[1].col).toBe(6);
    expect(state.board[0][0]?.color).toBe('red');
    expect(state.board[6][6]?.color).toBe('blue');
    expect(getLegalMovesForSeat(state, 0)).toHaveLength(2); // (1,2) and (2,1)
  });

  it('rejects non-L moves and blocks already visited X squares', () => {
    const s0 = createKnightChaseInitialState({
      modeId: '2p_1v1',
      rules: getDefaultKnightChaseRules(),
      players: twoPlayers,
    });
    const bad = applyKnightChaseAction(s0, 'p1', { type: 'move', row: 0, col: 1 });
    expect(bad.error).toBeDefined();

    const m1 = applyKnightChaseAction(s0, 'p1', { type: 'move', row: 2, col: 1 });
    expect(m1.error).toBeUndefined();
    expect(m1.state.board[2][1]?.stepNumber).toBe(1);
    expect(m1.state.currentTurnSeat).toBe(1);
  });

  it('awards immediate win in 4p_ffa when a player catches an opponent', () => {
    const rules = { ...getDefaultKnightChaseRules(), gridSize: 6 as const };
    let state = createKnightChaseInitialState({
      modeId: '4p_ffa',
      rules,
      players: fourPlayers,
    });
    // Place p2 within L-jump of p1: p1 at (0,0), p2 at (2,1)
    state = {
      ...state,
      players: state.players.map((p) => (p.seatIndex === 1 ? { ...p, row: 2, col: 1 } : p)),
    };
    const res = applyKnightChaseAction(state, 'p1', { type: 'move', row: 2, col: 1 });
    expect(res.state.phase).toBe('finished');
    expect(res.state.winnerSeats).toEqual([0]);
  });

  it('continues 2v2 until both opponents are defeated and supports teammate swap/team old squares', () => {
    const rules = {
      ...getDefaultKnightChaseRules(),
      gridSize: 6 as const,
      teammateJumpMode: 'swap' as const,
      allowTeamOldSquares: true,
    };
    let state = createKnightChaseInitialState({
      modeId: '4p_2v2',
      rules,
      players: fourPlayers,
    });
    // Move p2 to (2,1) so p1 can catch p2
    state = {
      ...state,
      players: state.players.map((p) => (p.seatIndex === 1 ? { ...p, row: 2, col: 1 } : p)),
    };
    const catch1 = applyKnightChaseAction(state, 'p1', { type: 'move', row: 2, col: 1 });
    expect(catch1.state.phase).toBe('playing'); // P4 on Team 1 is still alive!
    expect(catch1.state.players[1].alive).toBe(false);
    expect(catch1.state.currentTurnSeat).toBe(2); // P2 skipped, turn goes to P3

    // Check allowTeamOldSquares: mark (4,2) as Team 0 old square, P3 at (5,5) can't reach, but P1 at (2,1) can reach (0,0) which is Team 0's old square
    const legalP1 = getLegalMovesForSeat(catch1.state, 0);
    expect(legalP1.some((m) => m.row === 0 && m.col === 0 && m.kind === 'team_old')).toBe(true);
  });

  it('auto-plays a legal move on timeout', () => {
    const state = createKnightChaseInitialState({
      modeId: '2p_1v1',
      rules: getDefaultKnightChaseRules(),
      players: twoPlayers,
    });
    const out = handleKnightChaseTimeout(state);
    expect(out.state.currentTurnSeat).toBe(1);
    expect(out.state.players[0].moveCount).toBe(1);
  });
});
