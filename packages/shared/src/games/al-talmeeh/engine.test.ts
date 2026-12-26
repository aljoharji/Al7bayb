import { describe, expect, it } from 'vitest';
import {
  AlTalmeehPlugin,
  areWordsSimilar,
  isGuessCorrect,
  normalizeWord,
} from './index.js';

const PLAYERS_4 = [
  { id: 'p1', name: 'أحمد', avatar: '🦁', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'سارة', avatar: '🌟', seatIndex: 1, teamIndex: 1 },
  { id: 'p3', name: 'خالد', avatar: '🎯', seatIndex: 2, teamIndex: 2 },
  { id: 'p4', name: 'نورة', avatar: '🎨', seatIndex: 3, teamIndex: 3 },
];

const PLAYERS_3 = PLAYERS_4.slice(0, 3);

describe('Al-Talmeeh similarity & normalization', () => {
  it('normalizes Arabic hamza, ta-marbuta, diacritics, and definite article', () => {
    expect(normalizeWord('القَهْوَةُ')).toBe('القهوه');
    expect(normalizeWord('أحمد')).toBe('احمد');
    expect(areWordsSimilar('القهوة', 'قهوه', 'standard').similar).toBe(true);
    expect(areWordsSimilar('شجرة', 'شجره', 'lenient').similar).toBe(true);
  });

  it('detects plural and stem similarity in standard mode', () => {
    expect(areWordsSimilar('سيارة', 'سيارات', 'standard').similar).toBe(true);
    expect(areWordsSimilar('book', 'books', 'standard').similar).toBe(true);
  });

  it('matches guess with minor Arabic/English variations', () => {
    expect(isGuessCorrect('القهوة', 'قهوة')).toBe(true);
    expect(isGuessCorrect('coffee', 'Coffee')).toBe(true);
    expect(isGuessCorrect('شاي', 'قهوة')).toBe(false);
  });
});

describe('Al-Talmeeh game engine', () => {
  it('runs a full 4-player round with duplicate cancellation and sanitization', () => {
    const rules = AlTalmeehPlugin.getDefaultRules();
    let state = AlTalmeehPlugin.createInitialState({
      modeId: '4p_coop',
      rules,
      players: PLAYERS_4,
      seed: 42,
    });

    expect(state.phase).toBe('picking_number');
    expect(AlTalmeehPlugin.getCurrentTurnPlayerId(state)).toBe('p1');

    // Guesser picks #2
    const pickRes = AlTalmeehPlugin.applyAction(state, 'p1', { type: 'pick_number', number: 2 });
    expect(pickRes.error).toBeUndefined();
    state = pickRes.state;
    expect(state.phase).toBe('writing_clues');

    // Guesser cannot see secret word or cardWords
    const guesserView = AlTalmeehPlugin.sanitizeStateForPlayer(state, 'p1') as ReturnType<
      typeof AlTalmeehPlugin.sanitizeStateForPlayer
    > & { secretWord: string | null; cardWords: string[] | null };
    expect(guesserView.secretWord).toBeNull();
    expect(guesserView.cardWords).toBeNull();

    // Helpers submit clues: p2 & p3 submit duplicates, p4 submits unique
    state = AlTalmeehPlugin.applyAction(state, 'p2', { type: 'submit_clue', text: 'سماء' }).state;
    // Before all submit, p3 cannot see p2's clue
    const p3Early = AlTalmeehPlugin.sanitizeStateForPlayer(state, 'p3') as { clues: Array<{ text: string; revealed: boolean }> };
    expect(p3Early.clues[0].revealed).toBe(false);
    expect(p3Early.clues[0].text).toBe('•••');

    state = AlTalmeehPlugin.applyAction(state, 'p3', { type: 'submit_clue', text: 'السماء' }).state;
    state = AlTalmeehPlugin.applyAction(state, 'p4', { type: 'submit_clue', text: 'غيم' }).state;

    expect(state.phase).toBe('review_clues');
    const cancelled = state.clues.filter((c) => c.isCancelled);
    expect(cancelled).toHaveLength(2);

    // Reveal to guesser
    state = AlTalmeehPlugin.applyAction(state, 'p2', { type: 'reveal_to_guesser' }).state;
    expect(state.phase).toBe('guessing');

    const guesserGuessView = AlTalmeehPlugin.sanitizeStateForPlayer(state, 'p1') as {
      clues: Array<{ text: string; isCancelled: boolean }>;
    };
    // Cancelled clues are hidden from guesser
    expect(guesserGuessView.clues.filter((c) => c.isCancelled).every((c) => c.text === '•••')).toBe(true);
    expect(guesserGuessView.clues.some((c) => !c.isCancelled && c.text === 'غيم')).toBe(true);

    // Guesser guesses the secret word correctly
    const secret = state.currentCard!.wordsAr[1];
    const guessRes = AlTalmeehPlugin.applyAction(state, 'p1', { type: 'submit_guess', text: secret });
    state = guessRes.state;
    expect(state.phase).toBe('round_result');
    expect(state.score).toBe(1);
    expect(state.cardsRemaining).toBe(12);
  });

  it('blocks multi-word clues and secret word clues', () => {
    const rules = AlTalmeehPlugin.getDefaultRules();
    let state = AlTalmeehPlugin.createInitialState({
      modeId: '4p_coop',
      rules,
      players: PLAYERS_4,
      seed: 100,
    });
    state = AlTalmeehPlugin.applyAction(state, 'p1', { type: 'pick_number', number: 1 }).state;
    const secret = state.currentCard!.wordsAr[0];

    const multi = AlTalmeehPlugin.applyAction(state, 'p2', { type: 'submit_clue', text: 'كلمتين هنا' });
    expect(multi.error).toBeDefined();

    const sameAsSecret = AlTalmeehPlugin.applyAction(state, 'p2', { type: 'submit_clue', text: secret });
    expect(sameAsSecret.error).toBeDefined();
  });

  it('supports 3-player 2-clue mode and extra card penalty on wrong guess', () => {
    const rules = { ...AlTalmeehPlugin.getDefaultRules(), roundCount: '7', threePlayerTwoClues: true };
    let state = AlTalmeehPlugin.createInitialState({
      modeId: '3p_coop',
      rules,
      players: PLAYERS_3,
      seed: 77,
    });
    state = AlTalmeehPlugin.applyAction(state, 'p1', { type: 'pick_number', number: 3 }).state;
    state = AlTalmeehPlugin.applyAction(state, 'p2', { type: 'submit_clue', slotIndex: 0, text: 'أول' }).state;
    state = AlTalmeehPlugin.applyAction(state, 'p2', { type: 'submit_clue', slotIndex: 1, text: 'ثاني' }).state;
    state = AlTalmeehPlugin.applyAction(state, 'p3', { type: 'submit_clue', slotIndex: 0, text: 'ثالث' }).state;
    state = AlTalmeehPlugin.applyAction(state, 'p3', { type: 'submit_clue', slotIndex: 1, text: 'رابع' }).state;
    expect(state.phase).toBe('review_clues');

    state = AlTalmeehPlugin.applyAction(state, 'p2', { type: 'reveal_to_guesser' }).state;
    state = AlTalmeehPlugin.applyAction(state, 'p1', { type: 'submit_guess', text: 'كلمة_خاطئة_تماما' }).state;
    expect(state.lastOutcome).toBe('wrong');
    // 7 - 1 (current) - 1 (extra penalty) = 5
    expect(state.cardsRemaining).toBe(5);
  });
});
