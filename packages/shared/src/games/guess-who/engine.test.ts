import { describe, expect, it } from 'vitest';
import {
  applyGuessWhoAction,
  createInitialGuessWhoState,
  DEFAULT_GUESS_WHO_RULES,
  getGuessWhoMatchSummary,
  GuessWhoPlugin,
  sanitizeGuessWhoState,
} from './index.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, idx) => ({
    id: `p${idx + 1}`,
    name: `Player ${idx + 1}`,
    avatar: '😀',
    seatIndex: idx,
    teamIndex: idx,
  }));
}

describe('GuessWho engine', () => {
  it('initializes closed guessing ring for 4 players with 24 characters and distinct colors', () => {
    const state = createInitialGuessWhoState({
      modeId: '4p_ring',
      rules: DEFAULT_GUESS_WHO_RULES,
      players: makePlayers(4),
    });

    expect(state.phase).toBe('selecting');
    expect(state.characterIds).toHaveLength(24);
    expect(state.players.map((p) => p.targetSeatIndex)).toEqual([1, 2, 3, 0]);
    expect(new Set(state.players.map((p) => p.colorHex)).size).toBe(4);
  });

  it('supports 20-character board size rule', () => {
    const state = createInitialGuessWhoState({
      modeId: '2p_1v1',
      rules: { ...DEFAULT_GUESS_WHO_RULES, boardSize: '20' },
      players: makePlayers(2),
    });

    expect(state.characterIds).toHaveLength(20);
    expect(state.players.map((p) => p.targetSeatIndex)).toEqual([1, 0]);
  });

  it('sanitizes secret characters and eliminated cards until game finishes', () => {
    let state = createInitialGuessWhoState({
      modeId: '2p_1v1',
      rules: DEFAULT_GUESS_WHO_RULES,
      players: makePlayers(2),
    });

    state = applyGuessWhoAction(state, 'p1', { type: 'select_character', characterId: 'samir' }).state;
    state = applyGuessWhoAction(state, 'p2', { type: 'select_character', characterId: 'layla' }).state;
    expect(state.phase).toBe('playing');

    state = applyGuessWhoAction(state, 'p1', { type: 'toggle_card', characterId: 'omar' }).state;

    const p1View = sanitizeGuessWhoState(state, 'p1');
    expect(p1View.players[0].secretCharacterId).toBe('samir');
    expect(p1View.players[0].eliminatedCardIds).toEqual(['omar']);
    expect(p1View.players[1].secretCharacterId).toBeNull();
    expect(p1View.players[1].hasSelectedSecret).toBe(true);
    expect(p1View.players[1].remainingCardCount).toBe(24);
  });

  it('advances turns on ask_question and tracks questionsAsked', () => {
    let state = createInitialGuessWhoState({
      modeId: '3p_ring',
      rules: DEFAULT_GUESS_WHO_RULES,
      players: makePlayers(3),
    });

    state = applyGuessWhoAction(state, 'p1', { type: 'select_character', characterId: 'samir' }).state;
    state = applyGuessWhoAction(state, 'p2', { type: 'select_character', characterId: 'layla' }).state;
    state = applyGuessWhoAction(state, 'p3', { type: 'select_character', characterId: 'omar' }).state;

    // Wrong player cannot ask
    const errRes = applyGuessWhoAction(state, 'p2', { type: 'ask_question' });
    expect(errRes.error).toBeDefined();

    state = applyGuessWhoAction(state, 'p1', { type: 'ask_question' }).state;
    expect(state.players[0].questionsAsked).toBe(1);
    expect(state.currentTurnSeat).toBe(1);

    state = applyGuessWhoAction(state, 'p2', { type: 'ask_question' }).state;
    expect(state.players[1].questionsAsked).toBe(1);
    expect(state.currentTurnSeat).toBe(2);
  });

  it('finishes immediately in 1v1 on correct guess or wrong guess', () => {
    let state = createInitialGuessWhoState({
      modeId: '2p_1v1',
      rules: DEFAULT_GUESS_WHO_RULES,
      players: makePlayers(2),
    });
    state = applyGuessWhoAction(state, 'p1', { type: 'select_character', characterId: 'samir' }).state;
    state = applyGuessWhoAction(state, 'p2', { type: 'select_character', characterId: 'layla' }).state;

    const winRes = applyGuessWhoAction(state, 'p1', { type: 'guess_character', characterId: 'layla' });
    expect(winRes.state.phase).toBe('finished');
    expect(winRes.state.players[0].rank).toBe(1);
    expect(winRes.state.players[1].rank).toBe(2);
    expect(getGuessWhoMatchSummary(winRes.state)?.winnerPlayerIds).toEqual(['p1']);

    const wrongRes = applyGuessWhoAction(state, 'p1', { type: 'guess_character', characterId: 'omar' });
    expect(wrongRes.state.phase).toBe('finished');
    expect(wrongRes.state.players[0].status).toBe('eliminated');
    expect(wrongRes.state.players[1].rank).toBe(1);
    expect(getGuessWhoMatchSummary(wrongRes.state)?.winnerPlayerIds).toEqual(['p2']);
  });

  it('continues 4-player ring after winner and eliminated player while keeping eliminated secret as target', () => {
    let state = createInitialGuessWhoState({
      modeId: '4p_ring',
      rules: DEFAULT_GUESS_WHO_RULES,
      players: makePlayers(4),
    });
    state = applyGuessWhoAction(state, 'p1', { type: 'select_character', characterId: 'samir' }).state;
    state = applyGuessWhoAction(state, 'p2', { type: 'select_character', characterId: 'layla' }).state;
    state = applyGuessWhoAction(state, 'p3', { type: 'select_character', characterId: 'omar' }).state;
    state = applyGuessWhoAction(state, 'p4', { type: 'select_character', characterId: 'noura' }).state;

    // P1 guesses P2 (layla) correctly -> wins #1, game continues with P2, P3, P4 active
    state = applyGuessWhoAction(state, 'p1', { type: 'guess_character', characterId: 'layla' }).state;
    expect(state.phase).toBe('playing');
    expect(state.players[0].status).toBe('won');
    expect(state.players[0].rank).toBe(1);
    expect(state.currentTurnSeat).toBe(1);

    // P2 guesses wrong -> eliminated, game continues with P3 and P4 active
    state = applyGuessWhoAction(state, 'p2', { type: 'guess_character', characterId: 'noura' }).state;
    expect(state.phase).toBe('playing');
    expect(state.players[1].status).toBe('eliminated');
    expect(state.currentTurnSeat).toBe(2);

    // P3 asks a question -> skips eliminated P2 and won P1, goes to P4
    state = applyGuessWhoAction(state, 'p3', { type: 'ask_question' }).state;
    expect(state.currentTurnSeat).toBe(3);

    // P4 guesses P1's secret (samir) correctly -> wins #2, only P3 active left -> game finishes!
    state = applyGuessWhoAction(state, 'p4', { type: 'guess_character', characterId: 'samir' }).state;
    expect(state.phase).toBe('finished');
    expect(state.players[0].rank).toBe(1); // p1
    expect(state.players[3].rank).toBe(2); // p4
    expect(state.players[2].rank).toBe(3); // p3 (last active)
    expect(state.players[1].rank).toBe(4); // p2 (eliminated)

    // Finished state reveals all secrets
    const finalSanitized = sanitizeGuessWhoState(state, 'p3');
    expect(finalSanitized.players.every((p) => p.secretCharacterId !== null)).toBe(true);
    expect(GuessWhoPlugin.getMatchSummary(state)?.winnerPlayerIds).toEqual(['p1']);
  });
});
