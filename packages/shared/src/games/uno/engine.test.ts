import { describe, expect, it } from 'vitest';
import {
  applyUnoAction,
  canJumpInCard,
  canPlayUnoCard,
  createInitialUnoState,
  createUnoDeck,
  DEFAULT_UNO_RULES,
  getUnoMatchSummary,
  resolveUnoTimeout,
  sanitizeUnoState,
} from './engine.js';
import type { UnoCard, UnoRules, UnoState } from './types.js';

function makePlayers(count: number, teamCount = 0) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    name: `Player ${i}`,
    avatar: '😀',
    seatIndex: i,
    teamIndex: teamCount > 0 ? i % teamCount : i,
  }));
}

function c(id: string, color: UnoCard['color'], kind: UnoCard['kind'], value: number | null = null): UnoCard {
  return { id, color, kind, value };
}

function makeCustomState(overrides: Partial<UnoState> = {}, ruleOverrides: Partial<UnoRules> = {}): UnoState {
  const base = createInitialUnoState({
    modeId: '4p_ffa',
    rules: { ...DEFAULT_UNO_RULES, ...ruleOverrides },
    players: makePlayers(4),
    seed: 42,
  });
  return {
    ...base,
    ...overrides,
    rules: { ...base.rules, ...ruleOverrides },
  };
}

describe('UNO Engine', () => {
  it('creates standard 108-card and 216-card decks and deals 7 cards per player', () => {
    expect(createUnoDeck(1, 1)).toHaveLength(108);
    expect(createUnoDeck(2, 1)).toHaveLength(216);

    const state = createInitialUnoState({
      modeId: '4p_ffa',
      rules: DEFAULT_UNO_RULES,
      players: makePlayers(4),
      seed: 123,
    });

    expect(state.players.every((p) => p.hand.length === 7)).toBe(true);
    expect(state.discardPile).toHaveLength(1);
    expect(state.discardPile[0].kind).toBe('number');
    expect(state.drawPile.length).toBe(108 - 28 - 1);
  });

  it('acts as skip when Reverse is played in 2-player mode', () => {
    const state = createInitialUnoState({
      modeId: '2p_1v1',
      rules: DEFAULT_UNO_RULES,
      players: makePlayers(2),
      seed: 10,
    });
    state.activeColor = 'red';
    state.discardPile = [c('top', 'red', 'number', 5)];
    state.players[0].hand = [c('r1', 'red', 'reverse'), c('r2', 'red', 'number', 2)];
    state.players[1].hand = [c('b1', 'blue', 'number', 1), c('b2', 'blue', 'number', 2)];

    const res = applyUnoAction(state, 'p0', { type: 'play_card', cardId: 'r1' });
    expect(res.error).toBeUndefined();
    expect(res.state.currentTurnSeat).toBe(0);
  });

  it('supports matching and full draw stacking rules', () => {
    const matchingState = makeCustomState(
      {
        activeColor: 'red',
        discardPile: [c('top', 'red', 'number', 3)],
      },
      { stacking: 'matching' }
    );
    matchingState.players[0].hand = [c('p0d2', 'red', 'draw2'), c('p0x', 'red', 'number', 1)];
    matchingState.players[1].hand = [c('p1d2', 'blue', 'draw2'), c('p1w4', 'wild', 'wild4')];

    const r1 = applyUnoAction(matchingState, 'p0', { type: 'play_card', cardId: 'p0d2' });
    expect(r1.state.pendingDrawCount).toBe(2);
    expect(r1.state.currentTurnSeat).toBe(1);

    // Wild +4 cannot stack on +2 in 'matching' mode
    expect(canPlayUnoCard(r1.state, matchingState.players[1].hand[1])).toBe(false);
    // +2 CAN stack on +2 in 'matching' mode
    expect(canPlayUnoCard(r1.state, matchingState.players[1].hand[0])).toBe(true);

    const r2 = applyUnoAction(r1.state, 'p1', { type: 'play_card', cardId: 'p1d2' });
    expect(r2.state.pendingDrawCount).toBe(4);
    expect(r2.state.currentTurnSeat).toBe(2);

    // Full stacking allows Wild +4 on +2
    const fullState = makeCustomState(
      {
        activeColor: 'red',
        discardPile: [c('top', 'red', 'draw2')],
        pendingDrawCount: 2,
        pendingDrawMinType: 'draw2',
        currentTurnSeat: 1,
      },
      { stacking: 'full' }
    );
    expect(canPlayUnoCard(fullState, c('w4', 'wild', 'wild4'))).toBe(true);
  });

  it('supports single draw (playable) and draw-until-playable modes', () => {
    const singleState = makeCustomState(
      {
        activeColor: 'green',
        discardPile: [c('top', 'green', 'number', 4)],
        drawPile: [c('d1', 'green', 'number', 9)],
      },
      { drawMode: 'single' }
    );
    singleState.players[0].hand = [c('h1', 'red', 'number', 1)];

    const drawnRes = applyUnoAction(singleState, 'p0', { type: 'draw_card' });
    expect(drawnRes.state.drawnCardIdThisTurn).toBe('d1');
    expect(drawnRes.state.currentTurnSeat).toBe(0);

    const passRes = applyUnoAction(drawnRes.state, 'p0', { type: 'pass_turn' });
    expect(passRes.state.drawnCardIdThisTurn).toBeNull();
    expect(passRes.state.currentTurnSeat).toBe(1);

    const untilState = makeCustomState(
      {
        activeColor: 'blue',
        discardPile: [c('top', 'blue', 'number', 7)],
        drawPile: [c('match', 'blue', 'number', 2), c('miss2', 'red', 'number', 1), c('miss1', 'yellow', 'number', 3)],
      },
      { drawMode: 'until_playable' }
    );
    untilState.players[0].hand = [c('h1', 'red', 'number', 9)];

    const untilRes = applyUnoAction(untilState, 'p0', { type: 'draw_card' });
    expect(untilRes.state.players[0].hand).toHaveLength(4);
    expect(untilRes.state.drawnCardIdThisTurn).toBe('match');
  });

  it('applies 7-0 swap and rotate rules', () => {
    const state = makeCustomState(
      {
        activeColor: 'red',
        discardPile: [c('top', 'red', 'number', 1)],
      },
      { sevenZero: true }
    );
    state.players[0].hand = [c('seven', 'red', 'number', 7), c('a1', 'yellow', 'number', 2)];
    state.players[1].hand = [c('b1', 'blue', 'number', 5), c('b2', 'green', 'number', 6)];
    state.players[2].hand = [c('c1', 'green', 'number', 3)];
    state.players[3].hand = [c('d1', 'yellow', 'number', 8)];

    const play7 = applyUnoAction(state, 'p0', { type: 'play_card', cardId: 'seven' });
    expect(play7.state.phase).toBe('awaiting_swap_target');

    const swapRes = applyUnoAction(play7.state, 'p0', { type: 'choose_swap_target', targetSeat: 2 });
    expect(swapRes.state.phase).toBe('playing');
    expect(swapRes.state.players[0].hand.map((x) => x.id)).toEqual(['c1']);
    expect(swapRes.state.players[2].hand.map((x) => x.id)).toEqual(['a1']);

    // Now test 0 rotation
    swapRes.state.currentTurnSeat = 1;
    swapRes.state.activeColor = 'blue';
    swapRes.state.players[1].hand = [c('zero', 'blue', 'number', 0), c('keep1', 'red', 'number', 4)];
    const play0 = applyUnoAction(swapRes.state, 'p1', { type: 'play_card', cardId: 'zero' });
    expect(play0.state.players[2].hand.map((x) => x.id)).toEqual(['keep1']);
    expect(play0.state.players[3].hand.map((x) => x.id)).toEqual(['a1']);
  });

  it('allows Jump-In with exact matching card out of turn', () => {
    const state = makeCustomState(
      {
        activeColor: 'yellow',
        discardPile: [c('top', 'yellow', 'number', 6)],
        currentTurnSeat: 0,
      },
      { jumpIn: true }
    );
    state.players[2].hand = [c('exact', 'yellow', 'number', 6), c('other', 'red', 'number', 2)];
    expect(canJumpInCard(state, state.players[2].hand[0])).toBe(true);

    const res = applyUnoAction(state, 'p2', { type: 'jump_in', cardId: 'exact' });
    expect(res.error).toBeUndefined();
    expect(res.state.currentTurnSeat).toBe(3);
  });

  it('handles UNO call pre-arm and catch penalty', () => {
    const state = makeCustomState(
      {
        activeColor: 'red',
        discardPile: [c('top', 'red', 'number', 2)],
      },
      { unoCallPenalty: true }
    );
    state.players[0].hand = [c('r1', 'red', 'number', 3), c('r2', 'red', 'number', 4)];
    state.players[1].hand = [c('b1', 'blue', 'number', 3), c('b2', 'blue', 'number', 4)];

    // Player 0 forgets to call UNO
    const playForgot = applyUnoAction(state, 'p0', { type: 'play_card', cardId: 'r1' });
    expect(playForgot.state.players[0].unoVulnerable).toBe(true);

    const caught = applyUnoAction(playForgot.state, 'p1', { type: 'catch_uno', targetSeat: 0 });
    expect(caught.state.players[0].hand).toHaveLength(3);
    expect(caught.state.players[0].unoVulnerable).toBe(false);

    // Player 1 pre-arms UNO at 2 cards then plays
    const callRes = applyUnoAction(caught.state, 'p1', { type: 'call_uno' });
    expect(callRes.state.players[1].calledUno).toBe(true);
  });

  it('handles Wild +4 bluff challenge (guilty vs innocent)', () => {
    const state = makeCustomState(
      {
        activeColor: 'red',
        discardPile: [c('top', 'red', 'number', 5)],
      },
      { wildFourChallenge: true }
    );
    // Player 0 HAS a red card, so playing Wild+4 is a bluff!
    state.players[0].hand = [c('w4', 'wild', 'wild4'), c('guilty_red', 'red', 'number', 9)];

    const playW4 = applyUnoAction(state, 'p0', {
      type: 'play_card',
      cardId: 'w4',
      chosenColor: 'blue',
    });
    expect(playW4.state.phase).toBe('awaiting_wild4_challenge');
    expect(playW4.state.wild4Challenge?.sourceHadMatchingColor).toBe(true);

    const p0Before = playW4.state.players[0].hand.length;
    const challengeWin = applyUnoAction(playW4.state, 'p1', {
      type: 'respond_wild4_challenge',
      challenge: true,
    });
    expect(challengeWin.state.phase).toBe('playing');
    expect(challengeWin.state.players[0].hand.length).toBe(p0Before + 4);
    expect(challengeWin.state.currentTurnSeat).toBe(1);
  });

  it('supports 2v2 both_members team win condition and points rounds', () => {
    const state = createInitialUnoState({
      modeId: '4p_2v2',
      rules: {
        ...DEFAULT_UNO_RULES,
        teamWinCondition: 'both_members',
        winMode: 'points_200',
      },
      players: makePlayers(4, 2),
      seed: 99,
    });
    state.activeColor = 'red';
    state.discardPile = [c('top', 'red', 'number', 5)];
    // Team 0 is seats 0 and 2
    state.players[0].hand = [c('p0last', 'red', 'number', 6)];
    state.players[1].hand = [c('p1a', 'blue', 'wild4'), c('p1b', 'blue', 'number', 9)]; // 59 pts
    state.players[2].hand = [c('p2last', 'red', 'number', 8)];
    state.players[3].hand = [c('p3a', 'yellow', 'skip')]; // 20 pts

    // Seat 0 finishes first -> Team 0 hasn't won yet because seat 2 still has a card
    const r1 = applyUnoAction(state, 'p0', { type: 'play_card', cardId: 'p0last' });
    expect(r1.state.phase).toBe('playing');
    expect(r1.state.players[0].finishedRound).toBe(true);

    // Advance to seat 2
    r1.state.currentTurnSeat = 2;
    const r2 = applyUnoAction(r1.state, 'p2', { type: 'play_card', cardId: 'p2last' });
    expect(r2.state.phase).toBe('round_over');
    expect(r2.state.players[0].score).toBe(79);
    expect(r2.state.players[2].score).toBe(79);

    const nextR = applyUnoAction(r2.state, 'p0', { type: 'next_round' });
    expect(nextR.state.phase).toBe('playing');
    expect(nextR.state.roundNumber).toBe(2);
    expect(nextR.state.players.every((p) => p.hand.length === 7)).toBe(true);
  });

  it('sanitizes opponent hands and resolves turn timeouts cleanly', () => {
    const state = makeCustomState();
    const sanitized = sanitizeUnoState(state, 'p0');
    expect(sanitized.players[0].hand).toHaveLength(7);
    expect(sanitized.players[1].hand).toHaveLength(0);
    expect(sanitized.players[1].handCount).toBe(7);

    const timedOut = resolveUnoTimeout(state);
    expect(timedOut.state.currentTurnSeat).toBe(1);
    expect(getUnoMatchSummary(state)).toBeNull();
  });
});
