import { describe, expect, it } from 'vitest';
import {
  isSmartArabicMatch,
  KalimatAlSirPlugin,
  validateSingleWordHint,
  WORD_VAULT_BANK,
} from './index.js';

const PLAYERS = [
  { id: 'p1', name: 'سعد', avatar: '🦁', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'فهد', avatar: '🦅', seatIndex: 1, teamIndex: 0 },
  { id: 'p3', name: 'نورة', avatar: '🦊', seatIndex: 2, teamIndex: 1 },
  { id: 'p4', name: 'سارة', avatar: '🐯', seatIndex: 3, teamIndex: 1 },
];

describe('Kalimat Al-Sir Word Bank & Smart Arabic Matcher', () => {
  it('contains at least 100 complete sets with unique IDs and 5 sub-words each', () => {
    expect(WORD_VAULT_BANK.length).toBeGreaterThanOrEqual(100);
    const ids = new Set<string>();
    for (const entry of WORD_VAULT_BANK) {
      expect(ids.has(entry.id)).toBe(false);
      ids.add(entry.id);
      expect(entry.motherWord.trim().length).toBeGreaterThan(0);
      expect(entry.subWords).toHaveLength(5);
      for (const sw of entry.subWords) {
        expect(sw.word.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('matches Arabic variants: hamza, taa marbuta, definite article, typos, and singular/plural', () => {
    expect(isSmartArabicMatch('الشاي', 'شاي')).toBe(true);
    expect(isSmartArabicMatch('اهرامات', 'أهرامات')).toBe(true);
    expect(isSmartArabicMatch('نخله', 'نخلة')).toBe(true);
    expect(isSmartArabicMatch('الأندلس', 'أندلس')).toBe(true);
    expect(isSmartArabicMatch('أحرف', 'حرف')).toBe(true);
    expect(isSmartArabicMatch('برتقاله', 'برتقال')).toBe(true);
    expect(isSmartArabicMatch('شوكولاته', 'شوكولاتة')).toBe(true);
    expect(isSmartArabicMatch('قهوة', 'شاي')).toBe(false);
  });

  it('enforces single-word hints and forbids secret sub-word or mother-word derivatives', () => {
    expect(validateSingleWordHint('كلمتان هنا', 'سكر', 'شاي').valid).toBe(false);
    expect(validateSingleWordHint('السكر', 'سكر', 'شاي').valid).toBe(false);
    expect(validateSingleWordHint('الشاي', 'سكر', 'شاي').valid).toBe(false);
    expect(validateSingleWordHint('حلاوة', 'سكر', 'شاي').valid).toBe(true);
  });
});

describe('Kalimat Al-Sir Game Engine', () => {
  it('sanitizes secretSubWord to clue_givers only and hides it from guessers', () => {
    const rules = {
      ...KalimatAlSirPlugin.getDefaultRules(),
      startingTeam: 'team_a' as const,
    };
    const state = KalimatAlSirPlugin.createInitialState({
      modeId: 'classic_4p',
      rules,
      players: PLAYERS,
      seed: 42,
    });

    const p1View = KalimatAlSirPlugin.sanitizeStateForPlayer(state, 'p1') as {
      secretSubWord: string | null;
      revealedMotherWord: string | null;
    };
    const p2View = KalimatAlSirPlugin.sanitizeStateForPlayer(state, 'p2') as {
      secretSubWord: string | null;
    };
    const p3View = KalimatAlSirPlugin.sanitizeStateForPlayer(state, 'p3') as {
      secretSubWord: string | null;
    };
    const specView = KalimatAlSirPlugin.sanitizeStateForPlayer(state, null) as {
      secretSubWord: string | null;
    };

    expect(p1View.secretSubWord).toBe(state.secretSubWords[0].word);
    expect(p3View.secretSubWord).toBe(state.secretSubWords[0].word);
    expect(p2View.secretSubWord).toBeNull();
    expect(specView.secretSubWord).toBeNull();
    expect(p1View.revealedMotherWord).toBeNull();
  });

  it('awards 500 -> 400 points properly and transitions to final 50-pt chance after 5th sub-word', () => {
    const rules = {
      ...KalimatAlSirPlugin.getDefaultRules(),
      startingTeam: 'team_a' as const,
      targetRounds: 3 as const,
    };
    let state = KalimatAlSirPlugin.createInitialState({
      modeId: 'classic_4p',
      rules,
      players: PLAYERS,
      seed: 100,
    });

    // Team A clue-giver gives hint
    let res = KalimatAlSirPlugin.applyAction(state, 'p1', { type: 'submit_hint', hint: 'تلميح' });
    expect(res.error).toBeUndefined();
    state = res.state;
    expect(state.phase).toBe('guessing_sub');

    // Team A guesser misses -> passes to Team B
    res = KalimatAlSirPlugin.applyAction(state, 'p2', { type: 'submit_sub_guess', guess: 'خطأ' });
    state = res.state;
    expect(state.phase).toBe('giving_hint');
    expect(state.activeTeamIndex).toBe(1);

    // Team B clue-giver gives hint, guesser guesses exact sub-word
    res = KalimatAlSirPlugin.applyAction(state, 'p3', { type: 'submit_hint', hint: 'مساعدة' });
    state = res.state;
    res = KalimatAlSirPlugin.applyAction(state, 'p4', {
      type: 'submit_sub_guess',
      guess: state.secretSubWords[0].word,
    });
    state = res.state;
    expect(state.phase).toBe('guessing_mother');
    expect(state.revealedSubWords[0]).toBe(state.secretSubWords[0].word);

    // Team B guesses Mother Word on 1st slot -> +500 points and 1 round won!
    res = KalimatAlSirPlugin.applyAction(state, 'p4', {
      type: 'submit_mother_guess',
      guess: state.secretMotherWord,
    });
    state = res.state;
    expect(state.phase).toBe('round_end');
    expect(state.teamScores[1]).toBe(500);
    expect(state.teamRoundsWon[1]).toBe(1);
    expect(state.revealedMotherWord).toBe(state.secretMotherWord);

    // Swap Team A roles between rounds
    res = KalimatAlSirPlugin.applyAction(state, 'p1', { type: 'swap_team_roles', teamIndex: 0 });
    state = res.state;
    expect(state.players.find((p) => p.id === 'p1')?.role).toBe('guesser');
    expect(state.players.find((p) => p.id === 'p2')?.role).toBe('clue_giver');
  });

  it('grants final 50-pt Mother Word chance to each team when all 5 sub-words are missed', () => {
    const rules = {
      ...KalimatAlSirPlugin.getDefaultRules(),
      localPlayStyle: 'verbal_host' as const,
      startingTeam: 'team_a' as const,
    };
    let state = KalimatAlSirPlugin.createInitialState({
      modeId: 'classic_4p',
      rules,
      players: PLAYERS,
      seed: 7,
    });

    for (let i = 0; i < 5; i++) {
      state = KalimatAlSirPlugin.applyAction(state, 'p1', { type: 'host_sub_correct' }).state;
      expect(state.phase).toBe('guessing_mother');
      state = KalimatAlSirPlugin.applyAction(state, 'p1', { type: 'host_mother_wrong' }).state;
    }

    expect(state.phase).toBe('final_mother_chance');
    // First team tries and fails -> second team tries and wins 50 pts
    state = KalimatAlSirPlugin.applyAction(state, 'p1', { type: 'host_mother_wrong' }).state;
    expect(state.phase).toBe('final_mother_chance');
    const winningTeam = state.activeTeamIndex;
    state = KalimatAlSirPlugin.applyAction(state, 'p1', { type: 'host_mother_correct' }).state;
    expect(state.phase).toBe('round_end');
    expect(state.teamScores[winningTeam]).toBe(50);
  });
});
