import { describe, expect, it } from 'vitest';
import {
  applyJackarooAction,
  createInitialJackarooState,
  DEFAULT_JACKAROO_RULES,
  getBaseIndexForSeat,
  getLegalActionsForPlayer,
  getSafeEntranceForSeat,
  sanitizeJackarooState,
  type Card,
  type JackarooModeId,
  type JackarooRules,
  type JackarooState,
} from './index.js';

function makePlayers(count: number, seatTeams: number[]) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    name: `Player ${i}`,
    avatar: '☕',
    seatIndex: i,
    teamIndex: seatTeams[i],
  }));
}

function makeCard(rank: Card['rank'], suit: Card['suit'] = 'spades', suffix = '0'): Card {
  return { id: `test_${rank}_${suit}_${suffix}`, rank, suit };
}

function createPlayingState(
  modeId: JackarooModeId = '4p_2v2',
  ruleOverrides: Partial<JackarooRules> = {}
): JackarooState {
  const seatTeamsMap: Record<JackarooModeId, number[]> = {
    '2p_1v1': [0, 1],
    '3p_ffa': [0, 1, 2],
    '4p_2v2': [0, 1, 0, 1],
    '4p_ffa': [0, 1, 2, 3],
    '5p_ffa': [0, 1, 2, 3, 4],
    '6p_3v3': [0, 1, 0, 1, 0, 1],
    '6p_2v2v2': [0, 1, 2, 0, 1, 2],
  };
  const teams = seatTeamsMap[modeId];
  return createInitialJackarooState({
    modeId,
    rules: {
      ...DEFAULT_JACKAROO_RULES,
      partnerCardExchange: false,
      ...ruleOverrides,
    },
    players: makePlayers(teams.length, teams),
    seed: 42,
  });
}

describe('Jackaroo Rules Engine', () => {
  it('initializes all 7 modes with accurate deck counts, board variants, and 4-card first hand', () => {
    const s2 = createPlayingState('2p_1v1');
    expect(s2.boardVariant).toBe('square4');
    expect(s2.trackLength).toBe(76);
    expect(s2.players[0].boardSlot).toBe(0);
    expect(s2.players[1].boardSlot).toBe(2);
    expect(s2.deck.length + s2.players.reduce((a, p) => a + p.hand.length, 0)).toBe(52);

    const s3 = createPlayingState('3p_ffa');
    expect(s3.boardVariant).toBe('tri3');
    expect(s3.trackLength).toBe(57);
    expect(s3.players.every((p) => p.hand.length === 4)).toBe(true);
    expect(s3.deck.length).toBe(52 - 12);

    const s4 = createPlayingState('4p_2v2');
    expect(s4.players.every((p) => p.hand.length === 4)).toBe(true);
    expect(s4.deck.length).toBe(52 - 16);

    const s5 = createPlayingState('5p_ffa');
    expect(s5.boardVariant).toBe('pent5');
    expect(s5.trackLength).toBe(95);
    expect(s5.players.every((p) => p.hand.length === 4)).toBe(true);
    expect(s5.deck.length).toBe(104 - 20);

    const s6 = createPlayingState('6p_3v3');
    expect(s6.boardVariant).toBe('hex6');
    expect(s6.trackLength).toBe(114);
    expect(s6.players.every((p) => p.hand.length === 4)).toBe(true);
    expect(s6.deck.length).toBe(104 - 24);

    const s6Trio = createPlayingState('6p_2v2v2');
    expect(s6Trio.players.map((p) => p.teamIndex)).toEqual([0, 1, 2, 0, 1, 2]);
  });

  it('executes simultaneous partner card exchange in 4p 2v2 and 6p 3v3', () => {
    let state = createPlayingState('4p_2v2', { partnerCardExchange: true });
    expect(state.phase).toBe('exchange');

    const chosen: Record<string, Card> = {};
    for (const p of state.players) {
      chosen[p.id] = p.hand[0];
      const res = applyJackarooAction(state, p.id, { type: 'select_exchange', cardId: p.hand[0].id });
      expect(res.error).toBeUndefined();
      state = res.state;
    }

    expect(state.phase).toBe('playing');
    // p0 <-> p2, p1 <-> p3
    expect(state.players[0].hand.some((c) => c.id === chosen.p2.id)).toBe(true);
    expect(state.players[2].hand.some((c) => c.id === chosen.p0.id)).toBe(true);
    expect(state.players[1].hand.some((c) => c.id === chosen.p3.id)).toBe(true);
    expect(state.players[3].hand.some((c) => c.id === chosen.p1.id)).toBe(true);

    // Verify 6p 3v3 clockwise within team (0 -> 2 -> 4 -> 0)
    let state6 = createPlayingState('6p_3v3', { partnerCardExchange: true });
    const chosen6: Record<string, Card> = {};
    for (const p of state6.players) {
      chosen6[p.id] = p.hand[0];
      state6 = applyJackarooAction(state6, p.id, { type: 'select_exchange', cardId: p.hand[0].id }).state;
    }
    expect(state6.phase).toBe('playing');
    expect(state6.players[2].hand.some((c) => c.id === chosen6.p0.id)).toBe(true);
    expect(state6.players[4].hand.some((c) => c.id === chosen6.p2.id)).toBe(true);
    expect(state6.players[0].hand.some((c) => c.id === chosen6.p4.id)).toBe(true);
  });

  it('supports Ace (spawn, 1, 11) and enforces protected Base blocking', () => {
    const state = createPlayingState('4p_2v2');
    state.currentTurnSeat = 0;
    const ace = makeCard('A');
    state.players[0].hand = [ace];

    // Spawn p0 marble 0 onto base (index 0)
    const spawned = applyJackarooAction(state, 'p0', {
      type: 'spawn',
      cardId: ace.id,
      marbleId: 'm_0_0',
    });
    expect(spawned.error).toBeUndefined();
    const m0 = spawned.state.marbles.find((m) => m.id === 'm_0_0')!;
    expect(m0.zone).toBe('track');
    expect(m0.trackIndex).toBe(0);
    expect(m0.protectedOnBase).toBe(true);

    // Put p1's marble at index 74 trying to move 5 forward (passing over p0's protected base at 0)
    const s2 = spawned.state;
    s2.currentTurnSeat = 1;
    const m1 = s2.marbles.find((m) => m.id === 'm_1_0')!;
    m1.zone = 'track';
    m1.trackIndex = 74;
    const card6 = makeCard('6');
    s2.players[1].hand = [card6];

    const legalBlocked = getLegalActionsForPlayer(s2, 'p1');
    // Blocked by p0's protected Base -> must burn instead!
    expect(legalBlocked.every((a) => a.type === 'burn_card')).toBe(true);

    // When baseProtectionBlocks is OFF, p1 CAN pass over index 0 (without eating m0)
    s2.rules.baseProtectionBlocks = false;
    const legalPass = getLegalActionsForPlayer(s2, 'p1');
    expect(legalPass.some((a) => a.type === 'move' && a.marbleId === 'm_1_0' && a.steps === 6)).toBe(true);

    // Ace can also move 1 or 11 once marble is on track
    s2.currentTurnSeat = 0;
    const ace2 = makeCard('A', 'hearts');
    s2.players[0].hand = [ace2];
    const aceMoves = getLegalActionsForPlayer(s2, 'p0').filter((a) => a.type === 'move');
    expect(aceMoves.map((a) => (a.type === 'move' ? a.steps : 0)).sort((a, b) => a - b)).toEqual([1, 11]);
  });

  it('supports Burning King eating every unprotected marble along path vs landing-only King', () => {
    const state = createPlayingState('4p_2v2', { burningKing: true });
    state.currentTurnSeat = 0;
    const king = makeCard('K');
    state.players[0].hand = [king];

    // Place p0 marble at index 2 (not protected)
    const m0 = state.marbles.find((m) => m.id === 'm_0_0')!;
    m0.zone = 'track';
    m0.trackIndex = 2;

    // Place two opponent marbles in its 13-step path (indices 5 and 10) and one at landing (15)
    const opp1 = state.marbles.find((m) => m.id === 'm_1_0')!;
    opp1.zone = 'track';
    opp1.trackIndex = 5;
    const opp2 = state.marbles.find((m) => m.id === 'm_1_1')!;
    opp2.zone = 'track';
    opp2.trackIndex = 10;
    const opp3 = state.marbles.find((m) => m.id === 'm_3_0')!;
    opp3.zone = 'track';
    opp3.trackIndex = 15;

    const res = applyJackarooAction(state, 'p0', {
      type: 'move',
      cardId: king.id,
      marbleId: 'm_0_0',
      steps: 13,
      enterSafe: false,
    });
    expect(res.error).toBeUndefined();
    expect(res.state.marbles.find((m) => m.id === 'm_0_0')!.trackIndex).toBe(15);
    expect(res.state.marbles.find((m) => m.id === 'm_1_0')!.zone).toBe('home');
    expect(res.state.marbles.find((m) => m.id === 'm_1_1')!.zone).toBe('home');
    expect(res.state.marbles.find((m) => m.id === 'm_3_0')!.zone).toBe('home');
    expect(res.state.players[0].kills).toBe(3);

    // With burningKing OFF: only landing marble (15) is eaten
    state.rules.burningKing = false;
    const resNormal = applyJackarooAction(state, 'p0', {
      type: 'move',
      cardId: king.id,
      marbleId: 'm_0_0',
      steps: 13,
      enterSafe: false,
    });
    expect(resNormal.state.marbles.find((m) => m.id === 'm_1_0')!.zone).toBe('track');
    expect(resNormal.state.marbles.find((m) => m.id === 'm_1_1')!.zone).toBe('track');
    expect(resNormal.state.marbles.find((m) => m.id === 'm_3_0')!.zone).toBe('home');
    expect(resNormal.state.players[0].kills).toBe(1);
  });

  it('enforces Q=12 only, J=swap only (ignoring protected base & safe zone), and 5 moving opponent marbles', () => {
    const state = createPlayingState('4p_2v2', { fiveMovesAnyMarble: true });
    state.currentTurnSeat = 0;

    const m0 = state.marbles.find((m) => m.id === 'm_0_0')!;
    m0.zone = 'track';
    m0.trackIndex = 3; // 3 + 12 = 15, does not cross oppProtected at 19

    const oppProtected = state.marbles.find((m) => m.id === 'm_1_0')!;
    oppProtected.zone = 'track';
    oppProtected.trackIndex = getBaseIndexForSeat(state, 1);
    oppProtected.protectedOnBase = true;

    const oppFree = state.marbles.find((m) => m.id === 'm_1_1')!;
    oppFree.zone = 'track';
    oppFree.trackIndex = 25;

    const oppSafe = state.marbles.find((m) => m.id === 'm_1_2')!;
    oppSafe.zone = 'safe';
    oppSafe.safeIndex = 0;

    // Q moves 12 only
    const q = makeCard('Q');
    state.players[0].hand = [q];
    const qLegal = getLegalActionsForPlayer(state, 'p0');
    expect(qLegal).toEqual([
      { type: 'move', cardId: q.id, marbleId: 'm_0_0', steps: 12, enterSafe: false },
    ]);

    // J swaps ONLY with oppFree (not oppProtected, not oppSafe)
    const j = makeCard('J');
    state.players[0].hand = [j];
    const jLegal = getLegalActionsForPlayer(state, 'p0');
    expect(jLegal).toEqual([
      { type: 'swap', cardId: j.id, marbleId: 'm_0_0', targetMarbleId: 'm_1_1' },
    ]);
    const swapped = applyJackarooAction(state, 'p0', jLegal[0]).state;
    expect(swapped.marbles.find((m) => m.id === 'm_0_0')!.trackIndex).toBe(25);
    expect(swapped.marbles.find((m) => m.id === 'm_1_1')!.trackIndex).toBe(3);

    // 5 can move oppFree forward 5 steps (to 30) when fiveMovesAnyMarble is ON
    const five = makeCard('5');
    state.players[0].hand = [five];
    const fiveLegal = getLegalActionsForPlayer(state, 'p0');
    expect(fiveLegal.some((a) => a.type === 'move' && a.marbleId === 'm_1_1' && a.steps === 5)).toBe(true);
    // Cannot move oppProtected or oppSafe
    expect(fiveLegal.some((a) => a.type === 'move' && a.marbleId === 'm_1_0')).toBe(false);
    expect(fiveLegal.some((a) => a.type === 'move' && a.marbleId === 'm_1_2')).toBe(false);
  });

  it('cycles dealing 4 -> 4 -> 5 -> reshuffle cleanly across full hands', () => {
    let state = createPlayingState('4p_2v2');
    expect(state.players.every((p) => p.hand.length === 4)).toBe(true);

    // Play out hand 1 (4 cards each = 16 turns)
    for (let t = 0; t < 16; t++) {
      const curPlayer = state.players[state.currentTurnSeat];
      const legal = getLegalActionsForPlayer(state, curPlayer.id);
      expect(legal.length).toBeGreaterThan(0);
      state = applyJackarooAction(state, curPlayer.id, legal[0]).state;
    }
    // Hand 2 dealt: 4 cards each
    expect(state.dealCycleIndex).toBe(1);
    expect(state.players.every((p) => p.hand.length === 4)).toBe(true);

    // Play out hand 2 (16 turns)
    for (let t = 0; t < 16; t++) {
      const curPlayer = state.players[state.currentTurnSeat];
      const legal = getLegalActionsForPlayer(state, curPlayer.id);
      state = applyJackarooAction(state, curPlayer.id, legal[0]).state;
    }
    // Hand 3 dealt: 5 cards each, deck should now be empty (52 - 16 - 16 - 20 = 0)
    expect(state.dealCycleIndex).toBe(2);
    expect(state.players.every((p) => p.hand.length === 5)).toBe(true);
    expect(state.deck.length).toBe(0);

    // Play out hand 3 (20 turns) -> reshuffle & rotate dealer!
    for (let t = 0; t < 20; t++) {
      const curPlayer = state.players[state.currentTurnSeat];
      const legal = getLegalActionsForPlayer(state, curPlayer.id);
      state = applyJackarooAction(state, curPlayer.id, legal[0]).state;
    }
    expect(state.dealCycleIndex).toBe(0);
    expect(state.roundNumber).toBe(2);
    expect(state.dealerSeat).toBe(1);
    expect(state.players.every((p) => p.hand.length === 4)).toBe(true);
    expect(state.deck.length).toBe(36);
  });

  it('handles Card 4 backwards shortcut to enter Safe Zone vs non-shortcut rule', () => {
    const state = createPlayingState('4p_2v2', { allowFourShortcut: true });
    state.currentTurnSeat = 0;

    const m0 = state.marbles.find((m) => m.id === 'm_0_0')!;
    m0.zone = 'track';
    m0.trackIndex = 0; // Base
    m0.protectedOnBase = true;

    const four = makeCard('4');
    state.players[0].hand = [four];
    const after4 = applyJackarooAction(state, 'p0', {
      type: 'move',
      cardId: four.id,
      marbleId: 'm_0_0',
      steps: -4,
      enterSafe: false,
    }).state;

    // 0 - 4 mod 76 = 72; safe entrance is 74
    const mAfter4 = after4.marbles.find((m) => m.id === 'm_0_0')!;
    expect(mAfter4.trackIndex).toBe(72);
    expect(mAfter4.protectedOnBase).toBe(false);
    expect(getSafeEntranceForSeat(after4, 0)).toBe(74);

    // Next turn for p0 with card 5 -> enters Safe Zone slot 2 (72->73->74->safe[0]->safe[1]->safe[2])!
    after4.currentTurnSeat = 0;
    const five = makeCard('5');
    after4.players[0].hand = [five];
    const resSafe = applyJackarooAction(after4, 'p0', {
      type: 'move',
      cardId: five.id,
      marbleId: 'm_0_0',
      steps: 5,
      enterSafe: true,
    });
    expect(resSafe.error).toBeUndefined();
    expect(resSafe.state.marbles.find((m) => m.id === 'm_0_0')!.zone).toBe('safe');
    expect(resSafe.state.marbles.find((m) => m.id === 'm_0_0')!.safeIndex).toBe(2);

    // Now test with allowFourShortcut OFF: cannot enter safe zone after backing up from base
    const strictState = createPlayingState('4p_2v2', { allowFourShortcut: false });
    strictState.currentTurnSeat = 0;
    const sm0 = strictState.marbles.find((m) => m.id === 'm_0_0')!;
    sm0.zone = 'track';
    sm0.trackIndex = 0;
    sm0.protectedOnBase = true;
    strictState.players[0].hand = [four];
    const strictAfter4 = applyJackarooAction(strictState, 'p0', {
      type: 'move',
      cardId: four.id,
      marbleId: 'm_0_0',
      steps: -4,
      enterSafe: false,
    }).state;
    strictAfter4.currentTurnSeat = 0;
    strictAfter4.players[0].hand = [five];
    const strictLegal = getLegalActionsForPlayer(strictAfter4, 'p0');
    expect(strictLegal.some((a) => a.type === 'move' && a.enterSafe)).toBe(false);
  });

  it('handles Card 10 Force Burn and skips burned player turn', () => {
    const state = createPlayingState('4p_2v2', { tenBurnsNext: true });
    state.currentTurnSeat = 0;
    const ten = makeCard('10');
    const victimCard = makeCard('8');
    state.players[0].hand = [ten, makeCard('2')];
    state.players[1].hand = [victimCard, makeCard('3')];

    const afterTen = applyJackarooAction(state, 'p0', { type: 'force_burn_ten', cardId: ten.id }).state;
    expect(afterTen.phase).toBe('forced_burn');
    expect(afterTen.forcedBurnTargetSeat).toBe(1);
    expect(afterTen.currentTurnSeat).toBe(1);

    // p1 can ONLY burn a card
    const p1Legal = getLegalActionsForPlayer(afterTen, 'p1');
    expect(p1Legal.every((a) => a.type === 'burn_card')).toBe(true);

    const afterBurn = applyJackarooAction(afterTen, 'p1', {
      type: 'burn_card',
      cardId: victimCard.id,
    }).state;
    expect(afterBurn.phase).toBe('playing');
    expect(afterBurn.currentTurnSeat).toBe(2); // skipped p1!
    expect(afterBurn.players[1].hand.length).toBe(1);
    expect(afterBurn.players[1].burns).toBe(1);
  });

  it('handles Card 7 split sequentially (including clearing own Safe Zone slot) and partner assistance win', () => {
    const state = createPlayingState('4p_2v2');
    state.currentTurnSeat = 0;

    // p0 has 3 marbles already in Safe Zone slots 0, 2, 3 — and 1 marble on track at 73 (1 step before safe entrance 74)
    // Wait: if marble A is at Safe[0] and marble B is at track 73:
    // Moving A by 1 step (Safe[0] -> Safe[1]) frees Safe[0], wait -> 1+6=7 wouldn't fit Safe[0] for B;
    // Better: A at Safe[0] moves +1 -> Safe[1] (1 step), B at track 69 moves +6 -> 74 -> Safe[0] (6 steps: 70,71,72,73,74,Safe[0])!
    const m0 = state.marbles.find((m) => m.id === 'm_0_0')!;
    m0.zone = 'safe';
    m0.safeIndex = 0;
    const m1 = state.marbles.find((m) => m.id === 'm_0_1')!;
    m1.zone = 'safe';
    m1.safeIndex = 2;
    const m2 = state.marbles.find((m) => m.id === 'm_0_2')!;
    m2.zone = 'safe';
    m2.safeIndex = 3;
    const m3 = state.marbles.find((m) => m.id === 'm_0_3')!;
    m3.zone = 'track';
    m3.trackIndex = 69;

    const seven = makeCard('7');
    state.players[0].hand = [seven, makeCard('2')];

    const res = applyJackarooAction(state, 'p0', {
      type: 'split_seven',
      cardId: seven.id,
      firstMarbleId: 'm_0_0',
      firstSteps: 1,
      firstEnterSafe: false,
      secondMarbleId: 'm_0_3',
      secondSteps: 6,
      secondEnterSafe: true,
    });
    expect(res.error).toBeUndefined();
    expect(res.state.players[0].finished).toBe(true);
    expect(res.state.phase).toBe('playing'); // partner p2 hasn't finished yet!

    // Now put p2 (partner of p0) with 3 marbles in safe [1,2,3] and 1 marble at safeEntrance (36)
    const next = res.state;
    const p2Marbles = next.marbles.filter((m) => m.ownerSeat === 2);
    p2Marbles[0].zone = 'safe';
    p2Marbles[0].safeIndex = 1;
    p2Marbles[1].zone = 'safe';
    p2Marbles[1].safeIndex = 2;
    p2Marbles[2].zone = 'safe';
    p2Marbles[2].safeIndex = 3;
    p2Marbles[3].zone = 'track';
    p2Marbles[3].trackIndex = getSafeEntranceForSeat(next, 2); // 36

    // It's p0's turn again! p0 is finished, so p0 controls p2's marble!
    next.currentTurnSeat = 0;
    const ace = makeCard('A');
    next.players[0].hand = [ace];
    const winRes = applyJackarooAction(next, 'p0', {
      type: 'move',
      cardId: ace.id,
      marbleId: p2Marbles[3].id,
      steps: 1,
      enterSafe: true,
    });
    expect(winRes.error).toBeUndefined();
    expect(winRes.state.phase).toBe('finished');
    expect(winRes.state.winnerTeamIndex).toBe(0);
    expect(winRes.state.winnerPlayerIds).toEqual(['p0', 'p2']);
  });

  it('sanitizes state so players cannot see opponent hands', () => {
    const state = createPlayingState('4p_2v2');
    const viewP0 = sanitizeJackarooState(state, 'p0');
    expect(viewP0.players[0].hand).toHaveLength(4);
    expect(viewP0.players[1].hand).toBeNull();
    expect(viewP0.players[1].handCount).toBe(4);
  });
});
