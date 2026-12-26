import { describe, expect, it } from 'vitest';
import {
  applyCockroachPokerAction,
  createCockroachPokerDeck,
  createInitialCockroachPokerState,
  CRITTER_TYPES,
  DEFAULT_COCKROACH_POKER_RULES,
  getCockroachPokerMatchSummary,
  getEligiblePassTargets,
  sanitizeCockroachPokerState,
} from './engine.js';
import type { CockroachPokerRules, CockroachPokerState, CritterCard } from './types.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    name: `Player ${i}`,
    avatar: '😀',
    seatIndex: i,
    teamIndex: i,
  }));
}

function makeCustomState(
  count: number,
  ruleOverrides: Partial<CockroachPokerRules> = {},
): CockroachPokerState {
  return createInitialCockroachPokerState({
    modeId: `${count}p_ffa`,
    rules: { ...DEFAULT_COCKROACH_POKER_RULES, ...ruleOverrides },
    players: makePlayers(count),
    seed: 12345,
  });
}

describe('Cockroach Poker Engine', () => {
  it('creates a 64-card deck with 8 of each of the 8 critters', () => {
    const deck = createCockroachPokerDeck();
    expect(deck).toHaveLength(64);
    for (const critter of CRITTER_TYPES) {
      expect(deck.filter((c) => c.critter === critter)).toHaveLength(8);
    }
  });

  it('deals equal hands for 2-6 players and respects 2p deck setting', () => {
    const s2Remove = makeCustomState(2, { twoPlayerDeckMode: 'remove_10' });
    expect(s2Remove.removedCount).toBe(10);
    expect(s2Remove.players.every((p) => p.hand.length === 27)).toBe(true);

    const s2Full = makeCustomState(2, { twoPlayerDeckMode: 'full_64' });
    expect(s2Full.removedCount).toBe(0);
    expect(s2Full.players.every((p) => p.hand.length === 32)).toBe(true);

    const s3 = makeCustomState(3);
    expect(s3.players.every((p) => p.hand.length === 21)).toBe(true);
    expect(s3.removedCount).toBe(1);

    const s4 = makeCustomState(4);
    expect(s4.players.every((p) => p.hand.length === 16)).toBe(true);
    expect(s4.removedCount).toBe(0);

    const s5 = makeCustomState(5);
    expect(s5.players.every((p) => p.hand.length === 12)).toBe(true);
    expect(s5.removedCount).toBe(4);

    const s6 = makeCustomState(6);
    expect(s6.players.every((p) => p.hand.length === 10)).toBe(true);
    expect(s6.removedCount).toBe(4);
  });

  it('resolves believe/doubt correctly and assigns next turn to penalty receiver', () => {
    const state = makeCustomState(4);
    const card: CritterCard = { id: 'cockroach_1', critter: 'cockroach' };
    state.players[0].hand = [card, ...state.players[0].hand.slice(1)];

    // p0 passes cockroach claiming 'cockroach' (truth) to p1
    const passRes = applyCockroachPokerAction(state, 'p0', {
      type: 'pass_from_hand',
      cardId: 'cockroach_1',
      targetPlayerId: 'p1',
      claimedCritter: 'cockroach',
    });
    expect(passRes.error).toBeUndefined();
    expect(passRes.state.phase).toBe('respond');
    expect(passRes.state.turnPlayerId).toBe('p1');

    // p1 believes -> correct! Card goes to p0 (sender), p0 starts next turn
    const believeRes = applyCockroachPokerAction(passRes.state, 'p1', {
      type: 'respond_claim',
      verdict: 'believe',
    });
    expect(believeRes.error).toBeUndefined();
    expect(believeRes.state.phase).toBe('select_pass');
    expect(believeRes.state.turnPlayerId).toBe('p0');
    expect(believeRes.state.players[0].exposed.cockroach).toBe(1);
    expect(believeRes.state.players[1].exposed.cockroach).toBe(0);

    // Now p0 passes a spider claiming 'bat' (lie) to p2
    const spiderCard: CritterCard = { id: 'spider_1', critter: 'spider' };
    believeRes.state.players[0].hand = [spiderCard, ...believeRes.state.players[0].hand.slice(1)];
    const pass2 = applyCockroachPokerAction(believeRes.state, 'p0', {
      type: 'pass_from_hand',
      cardId: 'spider_1',
      targetPlayerId: 'p2',
      claimedCritter: 'bat',
    });

    // p2 believes (wrong!) -> card goes to p2, p2 starts next turn
    const wrongRes = applyCockroachPokerAction(pass2.state, 'p2', {
      type: 'respond_claim',
      verdict: 'believe',
    });
    expect(wrongRes.state.players[2].exposed.spider).toBe(1);
    expect(wrongRes.state.turnPlayerId).toBe('p2');
  });

  it('enforces peek-and-pass chain and forces last player to respond', () => {
    const state = makeCustomState(3);
    const card: CritterCard = { id: 'rat_1', critter: 'rat' };
    state.players[0].hand = [card, ...state.players[0].hand.slice(1)];

    // p0 -> p1
    const r1 = applyCockroachPokerAction(state, 'p0', {
      type: 'pass_from_hand',
      cardId: 'rat_1',
      targetPlayerId: 'p1',
      claimedCritter: 'rat',
    });

    // p1 peeks
    const peek1 = applyCockroachPokerAction(r1.state, 'p1', { type: 'peek_card' });
    expect(peek1.error).toBeUndefined();
    expect(peek1.state.activeChain?.hasPeeked).toBe(true);
    expect(getEligiblePassTargets(peek1.state).map((p) => p.id)).toEqual(['p2']);

    // p1 cannot pass back to p0
    const badPass = applyCockroachPokerAction(peek1.state, 'p1', {
      type: 'pass_peeked',
      targetPlayerId: 'p0',
      claimedCritter: 'frog',
    });
    expect(badPass.error).toBeDefined();

    // p1 passes to p2 claiming 'frog' (lie)
    const r2 = applyCockroachPokerAction(peek1.state, 'p1', {
      type: 'pass_peeked',
      targetPlayerId: 'p2',
      claimedCritter: 'frog',
    });
    expect(r2.error).toBeUndefined();
    expect(r2.state.turnPlayerId).toBe('p2');
    expect(getEligiblePassTargets(r2.state)).toHaveLength(0);

    // p2 is last player -> peek_card must be rejected
    const badPeek = applyCockroachPokerAction(r2.state, 'p2', { type: 'peek_card' });
    expect(badPeek.error).toBeDefined();

    // p2 doubts -> correct! p1 gets the rat
    const doubtRes = applyCockroachPokerAction(r2.state, 'p2', {
      type: 'respond_claim',
      verdict: 'doubt',
    });
    expect(doubtRes.state.players[1].exposed.rat).toBe(1);
    expect(doubtRes.state.turnPlayerId).toBe('p1');
  });

  it('ends game immediately when a player reaches lossThreshold of same critter', () => {
    const state = makeCustomState(3, { lossThreshold: 4 });
    state.players[1].exposed.scorpion = 3;
    const card: CritterCard = { id: 'scorpion_4', critter: 'scorpion' };
    state.players[0].hand = [card, ...state.players[0].hand.slice(1)];

    const r1 = applyCockroachPokerAction(state, 'p0', {
      type: 'pass_from_hand',
      cardId: 'scorpion_4',
      targetPlayerId: 'p1',
      claimedCritter: 'fly',
    });
    // p1 believes lie -> gets 4th scorpion -> loses immediately
    const r2 = applyCockroachPokerAction(r1.state, 'p1', {
      type: 'respond_claim',
      verdict: 'believe',
    });
    expect(r2.state.phase).toBe('finished');
    expect(r2.state.loserPlayerId).toBe('p1');
    expect(r2.state.lossReason).toBe('four_of_a_kind');
    expect(r2.state.winnerPlayerIds).toEqual(['p0', 'p2']);

    const summary = getCockroachPokerMatchSummary(r2.state);
    expect(summary?.winnerPlayerIds).toEqual(['p0', 'p2']);
  });

  it('ends game when next turn player has empty hand', () => {
    const state = makeCustomState(2);
    const card: CritterCard = { id: 'bat_1', critter: 'bat' };
    state.players[0].hand = [card];
    state.players[1].hand = [{ id: 'fly_1', critter: 'fly' }];

    // p0 passes their last card to p1 claiming 'bat'
    const r1 = applyCockroachPokerAction(state, 'p0', {
      type: 'pass_from_hand',
      cardId: 'bat_1',
      targetPlayerId: 'p1',
      claimedCritter: 'bat',
    });
    // p1 believes -> correct -> p0 gets the card AND it's p0's turn, but p0 has 0 cards in hand!
    const r2 = applyCockroachPokerAction(r1.state, 'p1', {
      type: 'respond_claim',
      verdict: 'believe',
    });
    expect(r2.state.phase).toBe('finished');
    expect(r2.state.loserPlayerId).toBe('p0');
    expect(r2.state.lossReason).toBe('empty_hand');
    expect(r2.state.winnerPlayerIds).toEqual(['p1']);
  });

  it('sanitizes hands and hidden activeChain card for non-seeing players', () => {
    const state = makeCustomState(4);
    const card = state.players[0].hand[0];
    const r1 = applyCockroachPokerAction(state, 'p0', {
      type: 'pass_from_hand',
      cardId: card.id,
      targetPlayerId: 'p1',
      claimedCritter: 'ladybug',
    });

    const viewP0 = sanitizeCockroachPokerState(r1.state, 'p0');
    const viewP1 = sanitizeCockroachPokerState(r1.state, 'p1');
    const viewP2 = sanitizeCockroachPokerState(r1.state, 'p2');

    expect(viewP0.activeChain?.card).toEqual(card);
    expect(viewP1.activeChain?.card).toBeNull();
    expect(viewP2.activeChain?.card).toBeNull();
    expect(viewP1.players[0].hand).toHaveLength(0);
    expect(viewP1.players[0].handCount).toBe(15);

    const peek = applyCockroachPokerAction(r1.state, 'p1', { type: 'peek_card' });
    const viewP1AfterPeek = sanitizeCockroachPokerState(peek.state, 'p1');
    const viewP2AfterPeek = sanitizeCockroachPokerState(peek.state, 'p2');
    expect(viewP1AfterPeek.activeChain?.card).toEqual(card);
    expect(viewP2AfterPeek.activeChain?.card).toBeNull();
  });
});
