import { describe, expect, it } from 'vitest';
import { DixitPlugin } from './index.js';
import type { DixitState } from './types.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    avatar: '🐰',
    seatIndex: i,
    teamIndex: i,
    color: ['red', 'blue', 'emerald', 'amber', 'purple', 'cyan'][i],
  }));
}

describe('Dixit engine', () => {
  it('deals 7 cards in 3-player mode and requires 2 cards per non-storyteller', () => {
    const init = DixitPlugin.createInitialState({
      modeId: '3p_ffa',
      rules: DixitPlugin.getDefaultRules(),
      players: makePlayers(3),
      seed: 42,
    });

    expect(init.handSize).toBe(7);
    expect(init.requiredSubmissions).toBe(2);
    expect(init.players.every((p) => p.hand.length === 7)).toBe(true);

    const r1 = DixitPlugin.applyAction(init, 'p1', {
      type: 'submit_clue',
      cardId: init.players[0].hand[0],
      clueText: 'قمر في فنجان',
    });
    expect(r1.error).toBeUndefined();
    expect(r1.state.phase).toBe('submit');

    const r2 = DixitPlugin.applyAction(r1.state, 'p2', {
      type: 'submit_cards',
      cardIds: [r1.state.players[1].hand[0], r1.state.players[1].hand[1]],
    });
    expect(r2.error).toBeUndefined();
    expect(r2.state.phase).toBe('submit');

    const r3 = DixitPlugin.applyAction(r2.state, 'p3', {
      type: 'submit_cards',
      cardIds: [r2.state.players[2].hand[0], r2.state.players[2].hand[1]],
    });
    expect(r3.error).toBeUndefined();
    expect(r3.state.phase).toBe('vote');
    expect(r3.state.tableCards).toHaveLength(5);
  });

  it('scores +3 for storyteller and correct guessers when some (not all) guess right, plus decoy bonus', () => {
    let state: DixitState = DixitPlugin.createInitialState({
      modeId: '4p_ffa',
      rules: DixitPlugin.getDefaultRules(),
      players: makePlayers(4),
      seed: 100,
    });

    expect(state.handSize).toBe(6);
    expect(state.requiredSubmissions).toBe(1);

    state = DixitPlugin.applyAction(state, 'p1', {
      type: 'submit_clue',
      cardId: state.players[0].hand[0],
      clueText: 'أمل في الظلام',
    }).state;

    for (const pid of ['p2', 'p3', 'p4']) {
      const p = state.players.find((x) => x.id === pid)!;
      state = DixitPlugin.applyAction(state, pid, {
        type: 'submit_cards',
        cardIds: [p.hand[0]],
      }).state;
    }

    expect(state.phase).toBe('vote');

    const stSlot = state.tableCards.find((tc) => tc.isStoryteller)!.slotNumber;
    const p2Slot = state.tableCards.find((tc) => tc.ownerId === 'p2')!.slotNumber;

    // p2 cannot vote for own card
    const selfVote = DixitPlugin.applyAction(state, 'p2', { type: 'cast_vote', slotNumber: p2Slot });
    expect(selfVote.error).toBeDefined();

    // p2 guesses storyteller (+3), p3 votes for p2 (+1 decoy to p2), p4 votes for p2 (+1 decoy to p2)
    state = DixitPlugin.applyAction(state, 'p2', { type: 'cast_vote', slotNumber: stSlot }).state;
    state = DixitPlugin.applyAction(state, 'p3', { type: 'cast_vote', slotNumber: p2Slot }).state;
    state = DixitPlugin.applyAction(state, 'p4', { type: 'cast_vote', slotNumber: p2Slot }).state;

    expect(state.phase).toBe('reveal');
    expect(state.players.find((p) => p.id === 'p1')!.score).toBe(3); // storyteller +3
    expect(state.players.find((p) => p.id === 'p2')!.score).toBe(5); // +3 guess + 2 decoy
    expect(state.players.find((p) => p.id === 'p3')!.score).toBe(0);
    expect(state.players.find((p) => p.id === 'p4')!.score).toBe(0);
  });

  it('gives storyteller 0 and others +2 when everyone guesses right', () => {
    let state = DixitPlugin.createInitialState({
      modeId: '3p_ffa',
      rules: DixitPlugin.getDefaultRules(),
      players: makePlayers(3),
      seed: 7,
    });

    state = DixitPlugin.applyAction(state, 'p1', {
      type: 'submit_clue',
      cardId: state.players[0].hand[0],
      clueText: 'واضح جداً',
    }).state;
    state = DixitPlugin.applyAction(state, 'p2', {
      type: 'submit_cards',
      cardIds: state.players[1].hand.slice(0, 2),
    }).state;
    state = DixitPlugin.applyAction(state, 'p3', {
      type: 'submit_cards',
      cardIds: state.players[2].hand.slice(0, 2),
    }).state;

    const stSlot = state.tableCards.find((tc) => tc.isStoryteller)!.slotNumber;
    state = DixitPlugin.applyAction(state, 'p2', { type: 'cast_vote', slotNumber: stSlot }).state;
    state = DixitPlugin.applyAction(state, 'p3', { type: 'cast_vote', slotNumber: stSlot }).state;

    expect(state.phase).toBe('reveal');
    expect(state.players.find((p) => p.id === 'p1')!.score).toBe(0);
    expect(state.players.find((p) => p.id === 'p2')!.score).toBe(2);
    expect(state.players.find((p) => p.id === 'p3')!.score).toBe(2);
  });

  it('sanitizes hands and table card owners during voting', () => {
    let state = DixitPlugin.createInitialState({
      modeId: '4p_ffa',
      rules: DixitPlugin.getDefaultRules(),
      players: makePlayers(4),
      seed: 12,
    });
    state = DixitPlugin.applyAction(state, 'p1', {
      type: 'submit_clue',
      cardId: state.players[0].hand[0],
      clueText: 'تلميح',
    }).state;
    for (const pid of ['p2', 'p3', 'p4']) {
      const p = state.players.find((x) => x.id === pid)!;
      state = DixitPlugin.applyAction(state, pid, { type: 'submit_cards', cardIds: [p.hand[0]] }).state;
    }

    const viewP2 = DixitPlugin.sanitizeStateForPlayer(state, 'p2') as DixitState;
    expect(viewP2.players.find((p) => p.id === 'p2')!.hand.length).toBe(5);
    expect(viewP2.players.find((p) => p.id === 'p3')!.hand.length).toBe(0);
    expect(viewP2.tableCards.some((tc) => tc.isOwnCard)).toBe(true);
    expect(viewP2.tableCards.every((tc) => !tc.isStoryteller)).toBe(true);
  });
});
