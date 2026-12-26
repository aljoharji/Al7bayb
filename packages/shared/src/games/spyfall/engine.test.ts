import { describe, expect, it } from 'vitest';
import { isSpyfallGuessMatch, SpyfallPlugin } from './index.js';

const makePlayers = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `Player ${i + 1}`,
    avatar: '🎭',
    seatIndex: i,
    teamIndex: i,
  }));

describe('Spyfall (The Imposter) Engine', () => {
  it('assigns 1 imposter for 4 players and never leaks secret word to imposter', () => {
    const state = SpyfallPlugin.createInitialState({
      modeId: '4p_imposter',
      rules: SpyfallPlugin.getDefaultRules(),
      players: makePlayers(4),
      seed: 42,
    });

    expect(state.imposterIds).toHaveLength(1);
    const imposterId = state.imposterIds[0];
    const civilianId = state.players.find((p) => p.id !== imposterId)!.id;

    const imposterView = SpyfallPlugin.sanitizeStateForPlayer(state, imposterId) as ReturnType<
      typeof SpyfallPlugin.sanitizeStateForPlayer
    >;
    const civilianView = SpyfallPlugin.sanitizeStateForPlayer(state, civilianId) as ReturnType<
      typeof SpyfallPlugin.sanitizeStateForPlayer
    >;

    expect((imposterView as { viewerRole: string }).viewerRole).toBe('imposter');
    expect((imposterView as { secretWord: unknown }).secretWord).toBeNull();
    expect((imposterView as { guessChoices: unknown[] }).guessChoices).toHaveLength(0);

    expect((civilianView as { viewerRole: string }).viewerRole).toBe('civilian');
    expect((civilianView as { secretWord: unknown }).secretWord).toEqual(state.secretWord);
    expect((civilianView as { imposterIds: string[] }).imposterIds).toHaveLength(0);
  });

  it('supports local reveal pass-and-play transitioning to discussion', () => {
    let state = SpyfallPlugin.createInitialState({
      modeId: '3p_imposter',
      rules: SpyfallPlugin.getDefaultRules(),
      players: makePlayers(3),
      seed: 7,
    });

    expect(state.phase).toBe('reveal');
    state = SpyfallPlugin.applyAction(state, 'p1', { type: 'next_local_reveal' }).state;
    expect(state.phase).toBe('reveal');
    state = SpyfallPlugin.applyAction(state, 'p2', { type: 'next_local_reveal' }).state;
    expect(state.phase).toBe('reveal');
    state = SpyfallPlugin.applyAction(state, 'p3', { type: 'next_local_reveal' }).state;
    expect(state.phase).toBe('discussion');
    expect(state.discussionEndsAt).not.toBeNull();
  });

  it('imposter wins immediately if an innocent player is voted out', () => {
    let state = SpyfallPlugin.createInitialState({
      modeId: '4p_imposter',
      rules: SpyfallPlugin.getDefaultRules(),
      players: makePlayers(4),
      seed: 123,
    });
    state = SpyfallPlugin.applyAction(state, 'p1', { type: 'start_discussion' }).state;
    state = SpyfallPlugin.applyAction(state, 'p1', { type: 'start_voting' }).state;
    expect(state.phase).toBe('voting');

    const imposterId = state.imposterIds[0];
    const innocents = state.players.filter((p) => p.id !== imposterId).map((p) => p.id);
    const innocentTarget = innocents[0];

    for (const p of state.players) {
      const target = p.id === innocentTarget ? innocents[1] : innocentTarget;
      state = SpyfallPlugin.applyAction(state, p.id, { type: 'cast_vote', targetId: target }).state;
    }

    expect(state.phase).toBe('finished');
    expect(state.winnerRole).toBe('imposter');
    expect(state.winReason).toBe('innocent_voted_out');
  });

  it('grants caught imposter a last-chance guess and resolves win/loss properly', () => {
    const base = SpyfallPlugin.createInitialState({
      modeId: '4p_imposter',
      rules: SpyfallPlugin.getDefaultRules(),
      players: makePlayers(4),
      seed: 99,
    });
    let state = SpyfallPlugin.applyAction(base, 'p1', { type: 'start_discussion' }).state;
    state = SpyfallPlugin.applyAction(state, 'p1', { type: 'start_voting' }).state;

    const imposterId = state.imposterIds[0];
    const innocentId = state.players.find((p) => p.id !== imposterId)!.id;

    // Everyone votes for imposter (imposter votes for an innocent)
    for (const p of state.players) {
      const target = p.id === imposterId ? innocentId : imposterId;
      state = SpyfallPlugin.applyAction(state, p.id, { type: 'cast_vote', targetId: target }).state;
    }

    expect(state.phase).toBe('imposter_guess');
    expect(state.guessingImposterId).toBe(imposterId);

    // Wrong guess -> Civilians win
    const wrongChoice = state.guessChoices.find((c) => c.ar !== state.secretWord.ar)!;
    const lostRes = SpyfallPlugin.applyAction(state, imposterId, {
      type: 'submit_imposter_guess',
      guess: wrongChoice.ar,
    }).state;
    expect(lostRes.phase).toBe('finished');
    expect(lostRes.winnerRole).toBe('civilians');
    expect(lostRes.winReason).toBe('imposter_caught');

    // Correct guess -> Imposter wins
    const wonRes = SpyfallPlugin.applyAction(state, imposterId, {
      type: 'submit_imposter_guess',
      guess: state.secretWord.ar,
    }).state;
    expect(wonRes.phase).toBe('finished');
    expect(wonRes.winnerRole).toBe('imposter');
    expect(wonRes.winReason).toBe('imposter_guessed_word');
  });

  it('handles tie-breaker revote and 2-imposter continuation', () => {
    let state = SpyfallPlugin.createInitialState({
      modeId: '6p_imposter',
      rules: { ...SpyfallPlugin.getDefaultRules(), imposterCount: '2' },
      players: makePlayers(6),
      seed: 55,
    });
    expect(state.imposterIds).toHaveLength(2);

    state = SpyfallPlugin.applyAction(state, 'p1', { type: 'start_discussion' }).state;
    state = SpyfallPlugin.applyAction(state, 'p1', { type: 'start_voting' }).state;

    // Create a 3-3 tie on round 1
    state = SpyfallPlugin.applyAction(state, 'p1', { type: 'cast_vote', targetId: 'p2' }).state;
    state = SpyfallPlugin.applyAction(state, 'p3', { type: 'cast_vote', targetId: 'p2' }).state;
    state = SpyfallPlugin.applyAction(state, 'p4', { type: 'cast_vote', targetId: 'p2' }).state;
    state = SpyfallPlugin.applyAction(state, 'p2', { type: 'cast_vote', targetId: 'p1' }).state;
    state = SpyfallPlugin.applyAction(state, 'p5', { type: 'cast_vote', targetId: 'p1' }).state;
    state = SpyfallPlugin.applyAction(state, 'p6', { type: 'cast_vote', targetId: 'p1' }).state;

    expect(state.phase).toBe('voting');
    expect(state.voteRound).toBe(2);
    expect(state.lastVoteSummary?.wasTie).toBe(true);

    // On revote, catch first imposter and make them guess wrong -> game continues in discussion
    const imp1 = state.imposterIds[0];
    const innocent = state.players.find((p) => !state.imposterIds.includes(p.id))!.id;
    for (const p of state.players) {
      state = SpyfallPlugin.applyAction(state, p.id, {
        type: 'cast_vote',
        targetId: p.id === imp1 ? innocent : imp1,
      }).state;
    }
    expect(state.phase).toBe('imposter_guess');
    const wrong = state.guessChoices.find((c) => c.ar !== state.secretWord.ar)!;
    state = SpyfallPlugin.applyAction(state, imp1, {
      type: 'submit_imposter_guess',
      guess: wrong.ar,
    }).state;

    expect(state.phase).toBe('discussion');
    expect(state.eliminatedImposterIds).toEqual([imp1]);
  });

  it('matches normalized Arabic/English free-text guesses and supports custom words', () => {
    expect(isSpyfallGuessMatch('مستشفى', { ar: 'المستشفى', en: 'Hospital' })).toBe(true);
    expect(isSpyfallGuessMatch('hospital', { ar: 'المستشفى', en: 'Hospital' })).toBe(true);

    const state = SpyfallPlugin.createInitialState({
      modeId: '4p_imposter',
      rules: SpyfallPlugin.getDefaultRules(),
      players: makePlayers(4),
      seed: 10,
    });
    const next = SpyfallPlugin.applyAction(state, 'p1', {
      type: 'set_custom_words',
      words: ['تلسكوب', 'مختبر', 'غواصة'],
      startImmediately: true,
    }).state;

    expect(next.categoryId).toBe('custom');
    expect(['تلسكوب', 'مختبر', 'غواصة']).toContain(next.secretWord.ar);
  });
});
