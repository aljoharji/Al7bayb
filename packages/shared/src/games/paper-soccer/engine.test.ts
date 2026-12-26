import { describe, expect, it } from 'vitest';
import {
  PaperSoccerPlugin,
  applyPaperSoccerAction,
  createPaperSoccerInitialState,
  getAvailableMoves,
  getDefaultPaperSoccerRules,
} from './index.js';

const P1 = { id: 'p1', name: 'أحمد', avatar: '⚽', seatIndex: 0, teamIndex: 0, color: 'red' };
const P2 = { id: 'p2', name: 'سالم', avatar: '🥅', seatIndex: 1, teamIndex: 1, color: 'blue' };
const P3 = { id: 'p3', name: 'خالد', avatar: '🔥', seatIndex: 2, teamIndex: 0, color: 'emerald' };
const P4 = { id: 'p4', name: 'فهد', avatar: '⚡', seatIndex: 3, teamIndex: 1, color: 'amber' };

describe('PaperSoccer engine', () => {
  it('starts at the center intersection of an 8x10 pitch with 8 legal moves', () => {
    const state = createPaperSoccerInitialState({
      modeId: '2p_1v1',
      rules: getDefaultPaperSoccerRules(),
      players: [P1, P2],
    });

    expect(state.cols).toBe(8);
    expect(state.rows).toBe(10);
    expect(state.ball).toEqual({ x: 4, y: 5 });
    expect(state.visitedNodes).toEqual(['4,5']);
    expect(getAvailableMoves(state, 0)).toHaveLength(8);
  });

  it('passes turn on an unvisited non-wall node, and grants bonus move on visited node', () => {
    let state = createPaperSoccerInitialState({
      modeId: '2p_1v1',
      rules: getDefaultPaperSoccerRules(),
      players: [P1, P2],
    });

    // P1 moves up-right to (5,4) - unvisited
    const r1 = applyPaperSoccerAction(state, 'p1', { type: 'move', to: { x: 5, y: 4 } });
    expect(r1.error).toBeUndefined();
    state = r1.state;
    expect(state.hasBonusMove).toBe(false);
    expect(state.currentTurnSeat).toBe(1); // P2's turn

    // P2 moves back to center (4,5) - already visited, but segment (5,4)-(4,5) is already drawn!
    const bad = applyPaperSoccerAction(state, 'p2', { type: 'move', to: { x: 4, y: 5 } });
    expect(bad.error).toBeDefined();

    // P2 moves to (4,4) then back to (4,5) -> visited node grants bonus move!
    const r2 = applyPaperSoccerAction(state, 'p2', { type: 'move', to: { x: 4, y: 4 } });
    expect(r2.state.currentTurnSeat).toBe(0);
    const r3 = applyPaperSoccerAction(r2.state, 'p1', { type: 'move', to: { x: 4, y: 5 } });
    expect(r3.error).toBeUndefined();
    expect(r3.state.hasBonusMove).toBe(true);
    expect(r3.state.bonusReason).toBe('node');
    expect(r3.state.currentTurnSeat).toBe(0); // P1 keeps turn!
  });

  it('grants bonus move on diagonal X-crossing inside the same square', () => {
    let state = createPaperSoccerInitialState({
      modeId: '2p_1v1',
      rules: getDefaultPaperSoccerRules(),
      players: [P1, P2],
    });

    // P1: (4,5) -> (5,4)
    state = applyPaperSoccerAction(state, 'p1', { type: 'move', to: { x: 5, y: 4 } }).state;
    // P2: (5,4) -> (5,5)
    state = applyPaperSoccerAction(state, 'p2', { type: 'move', to: { x: 5, y: 5 } }).state;
    // P1: (5,5) -> (4,4) crosses (4,5)-(5,4) inside cell (4,4)!
    const res = applyPaperSoccerAction(state, 'p1', { type: 'move', to: { x: 4, y: 4 } });
    expect(res.error).toBeUndefined();
    expect(res.state.hasBonusMove).toBe(true);
    expect(res.state.bonusReason).toBe('cross');
    expect(res.state.currentTurnSeat).toBe(0);
  });

  it('grants bonus move on wall node when bounceOnWall is true, and not when false', () => {
    const base = createPaperSoccerInitialState({
      modeId: '2p_1v1',
      rules: { ...getDefaultPaperSoccerRules(), bounceOnWall: true },
      players: [P1, P2],
    });
    // Place ball near left wall
    const nearWall = { ...base, ball: { x: 1, y: 5 }, visitedNodes: ['4,5', '1,5'] };
    const bounceRes = applyPaperSoccerAction(nearWall, 'p1', { type: 'move', to: { x: 0, y: 5 } });
    expect(bounceRes.state.hasBonusMove).toBe(true);
    expect(bounceRes.state.bonusReason).toBe('wall');
    expect(bounceRes.state.currentTurnSeat).toBe(0);

    // Cannot slide along the left wall from (0,5) to (0,4)
    const wallMoves = getAvailableMoves(bounceRes.state, 0);
    expect(wallMoves.some((m) => m.x === 0 && m.y === 4)).toBe(false);

    // With bounceOnWall: false
    const noBounceBase = {
      ...nearWall,
      rules: { ...getDefaultPaperSoccerRules(), bounceOnWall: false },
    };
    const noBounceRes = applyPaperSoccerAction(noBounceBase, 'p1', {
      type: 'move',
      to: { x: 0, y: 5 },
    });
    expect(noBounceRes.state.hasBonusMove).toBe(false);
    expect(noBounceRes.state.currentTurnSeat).toBe(1);
  });

  it('prevents crossing goal pocket side walls from outside the goalposts', () => {
    const base = createPaperSoccerInitialState({
      modeId: '2p_1v1',
      rules: getDefaultPaperSoccerRules(),
      players: [P1, P2],
    });

    // Ball at (6, 10) on the bottom wall right outside the right goalpost (5, 10)
    const outsideRightPost = { ...base, ball: { x: 6, y: 10 }, visitedNodes: ['4,5', '6,10'] };
    const movesFrom6_10 = getAvailableMoves(outsideRightPost, 0);
    expect(movesFrom6_10.some((m) => m.x === 5 && m.y === 11)).toBe(false);

    // Ball at (2, 0) on the top wall right outside the left goalpost (3, 0)
    const outsideLeftTopPost = {
      ...base,
      currentTurnSeat: 1,
      ball: { x: 2, y: 0 },
      visitedNodes: ['4,5', '2,0'],
    };
    const movesFrom2_0 = getAvailableMoves(outsideLeftTopPost, 1);
    expect(movesFrom2_0.some((m) => m.x === 3 && m.y === -1)).toBe(false);

    // Ball on the goalpost itself (5, 10) cannot slide along goalpost wall to (5, 11),
    // but CAN enter the open goal mouth diagonally to (4, 11) or sideways to (4, 10)
    const onRightPost = { ...base, ball: { x: 5, y: 10 }, visitedNodes: ['4,5', '5,10'] };
    const movesFrom5_10 = getAvailableMoves(onRightPost, 0);
    expect(movesFrom5_10.some((m) => m.x === 5 && m.y === 11)).toBe(false);
    expect(movesFrom5_10.some((m) => m.x === 4 && m.y === 11)).toBe(true);
    expect(movesFrom5_10.some((m) => m.x === 4 && m.y === 10)).toBe(true);
  });

  it('forbids moving into own goal and awards win when entering opponent goal', () => {
    const base = createPaperSoccerInitialState({
      modeId: '2p_1v1',
      rules: getDefaultPaperSoccerRules(),
      players: [P1, P2],
    });

    // Near top goal (Team 0's own goal)
    const nearTop = { ...base, ball: { x: 4, y: 1 }, visitedNodes: ['4,5', '4,1'] };
    const p1Moves = getAvailableMoves(nearTop, 0);
    expect(p1Moves.some((m) => m.x === 4 && m.y === 0)).toBe(false); // Own goal forbidden for Team 0

    // Team 1 can score in top goal
    const p2Turn = { ...nearTop, currentTurnSeat: 1 };
    const goalRes = applyPaperSoccerAction(p2Turn, 'p2', { type: 'move', to: { x: 4, y: 0 } });
    expect(goalRes.state.phase).toBe('finished');
    expect(goalRes.state.winnerTeamIndex).toBe(1);
    expect(goalRes.state.winReason).toBe('goal');
    expect(PaperSoccerPlugin.getMatchSummary(goalRes.state)?.winnerPlayerIds).toEqual(['p2']);
  });

  it('supports 2v2 with unified team colors and A1 -> B1 -> A2 -> B2 turn order', () => {
    let state = createPaperSoccerInitialState({
      modeId: '4p_2v2',
      rules: getDefaultPaperSoccerRules(),
      players: [P1, P2, P3, P4],
    });

    expect(state.teamColors).toEqual(['#E11D48', '#2563EB']);
    expect(state.players.map((p) => p.color)).toEqual([
      '#E11D48',
      '#2563EB',
      '#E11D48',
      '#2563EB',
    ]);

    state = applyPaperSoccerAction(state, 'p1', { type: 'move', to: { x: 4, y: 6 } }).state;
    expect(state.currentTurnSeat).toBe(1); // B1
    state = applyPaperSoccerAction(state, 'p2', { type: 'move', to: { x: 4, y: 7 } }).state;
    expect(state.currentTurnSeat).toBe(2); // A2
    state = applyPaperSoccerAction(state, 'p3', { type: 'move', to: { x: 4, y: 8 } }).state;
    expect(state.currentTurnSeat).toBe(3); // B2
    state = applyPaperSoccerAction(state, 'p4', { type: 'move', to: { x: 4, y: 9 } }).state;
    expect(state.currentTurnSeat).toBe(0); // A1
  });
});
