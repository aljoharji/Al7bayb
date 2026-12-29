import { describe, expect, it } from 'vitest';
import {
  ALL_FAMILY_FEUD_QUESTIONS,
  FamilyFeudPlugin,
  findMatchingAnswerIndex,
  normalizeFeudArabicText,
} from './index.js';

const PLAYERS_4 = [
  { id: 'p1', name: 'سالم', avatar: '☕', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'فهد', avatar: '🦁', seatIndex: 1, teamIndex: 1 },
  { id: 'p3', name: 'خالد', avatar: '🎯', seatIndex: 2, teamIndex: 0 },
  { id: 'p4', name: 'نواف', avatar: '🔥', seatIndex: 3, teamIndex: 1 },
];

describe('FamilyFeud Question Bank & Smart Matcher', () => {
  it('contains at least 1000 unique Arabic survey questions with 4-8 answers', () => {
    expect(ALL_FAMILY_FEUD_QUESTIONS.length).toBeGreaterThanOrEqual(1000);
    const uniqueTexts = new Set(ALL_FAMILY_FEUD_QUESTIONS.map((q) => q.question));
    expect(uniqueTexts.size).toBe(ALL_FAMILY_FEUD_QUESTIONS.length);
    for (const q of ALL_FAMILY_FEUD_QUESTIONS) {
      expect(q.answers.length).toBeGreaterThanOrEqual(4);
      expect(q.answers.length).toBeLessThanOrEqual(8);
    }
  });

  it('normalizes Arabic text (alef, taa marbuta, diacritics, ال التعريف)', () => {
    expect(normalizeFeudArabicText('الْقَهْوَةُ')).toBe('قهوه');
    expect(normalizeFeudArabicText('أحمد')).toBe('احمد');
    expect(normalizeFeudArabicText('الشاي')).toBe('شاي');
  });

  it('matches answers with typos, definite articles, and synonyms', () => {
    const answers = [
      { text: 'القهوة', synonyms: ['نسكافيه', 'اسبريسو'], revealed: false },
      { text: 'المفاتيح', synonyms: ['مفتاح'], revealed: false },
    ];
    expect(findMatchingAnswerIndex('قهوة', answers)).toBe(0);
    expect(findMatchingAnswerIndex('القهوه', answers)).toBe(0);
    expect(findMatchingAnswerIndex('نسكافيه', answers)).toBe(0);
    expect(findMatchingAnswerIndex('مفاتيح', answers)).toBe(1);
    expect(findMatchingAnswerIndex('المفاتيخ', answers)).toBe(1); // 1 typo
    expect(findMatchingAnswerIndex('طيارة', answers)).toBe(-1);
  });
});

describe('FamilyFeud Engine', () => {
  it('handles Face-Off #1 answer instant win, Play/Pass, and round clear', () => {
    const rules = FamilyFeudPlugin.getDefaultRules();
    let state = FamilyFeudPlugin.createInitialState({
      modeId: '4p_teams',
      rules,
      players: PLAYERS_4,
      seed: 42,
    });

    expect(state.phase).toBe('face_off_buzz');
    expect(state.multiplier).toBe(1);

    // Team A buzzes first
    let res = FamilyFeudPlugin.applyAction(state, 'p1', { type: 'buzz' });
    expect(res.error).toBeUndefined();
    state = res.state;
    expect(state.phase).toBe('face_off_answer');
    expect(state.activeTeam).toBe(0);

    // Submit top #1 answer directly
    const topAnswer = state.answers[0].text;
    res = FamilyFeudPlugin.applyAction(state, 'p1', { type: 'submit_answer', text: topAnswer });
    state = res.state;
    expect(state.phase).toBe('play_or_pass');
    expect(state.faceOffWinnerTeam).toBe(0);
    expect(state.roundBank).toBe(state.answers[0].points);

    // Choose Play
    res = FamilyFeudPlugin.applyAction(state, 'p1', { type: 'choose_play_or_pass', choice: 'play' });
    state = res.state;
    expect(state.phase).toBe('main_round');
    expect(state.controllingTeam).toBe(0);

    // Reveal all remaining answers
    for (let i = 1; i < state.answers.length; i++) {
      const nextText = state.answers[i].text;
      res = FamilyFeudPlugin.applyAction(state, state.activePlayerId!, {
        type: 'submit_answer',
        text: nextText,
      });
      state = res.state;
    }

    expect(state.phase).toBe('round_end');
    expect(state.roundWinnerTeam).toBe(0);
    expect(state.teamScores[0]).toBeGreaterThan(0);
  });

  it('transitions to Steal on 3 strikes and awards bank on successful steal', () => {
    const rules = FamilyFeudPlugin.getDefaultRules();
    let state = FamilyFeudPlugin.createInitialState({
      modeId: '4p_teams',
      rules,
      players: PLAYERS_4,
      seed: 101,
    });

    // Team A buzzes & hits #2 answer
    state = FamilyFeudPlugin.applyAction(state, 'p1', { type: 'buzz' }).state;
    state = FamilyFeudPlugin.applyAction(state, 'p1', {
      type: 'submit_answer',
      text: state.answers[1].text,
    }).state;
    expect(state.phase).toBe('face_off_rebuttal');

    // Team B misses rebuttal -> Team A wins face-off
    state = FamilyFeudPlugin.applyAction(state, 'p2', {
      type: 'submit_answer',
      text: 'إجابة غير موجودة تماما',
    }).state;
    expect(state.phase).toBe('play_or_pass');
    expect(state.faceOffWinnerTeam).toBe(0);

    state = FamilyFeudPlugin.applyAction(state, 'p1', {
      type: 'choose_play_or_pass',
      choice: 'play',
    }).state;

    // Team A gets 3 strikes
    for (let s = 0; s < 3; s++) {
      state = FamilyFeudPlugin.applyAction(state, state.activePlayerId!, {
        type: 'submit_answer',
        text: 'كلمة خاطئة جدا',
      }).state;
    }

    expect(state.phase).toBe('steal');
    expect(state.strikes).toBe(3);
    expect(state.activeTeam).toBe(1);

    // Team B steals with #1 answer!
    state = FamilyFeudPlugin.applyAction(state, 'p2', {
      type: 'submit_answer',
      text: state.answers[0].text,
    }).state;

    expect(state.phase).toBe('round_end');
    expect(state.roundWinnerTeam).toBe(1);
    expect(state.teamScores[1]).toBe(state.roundBank);
    expect(state.answers.every((a) => a.revealed)).toBe(true);
  });

  it('applies round multipliers (1x, 1x, 2x, 3x) and finishes match after 4 rounds', () => {
    const rules = FamilyFeudPlugin.getDefaultRules();
    let state = FamilyFeudPlugin.createInitialState({
      modeId: '4p_teams',
      rules,
      players: PLAYERS_4,
      seed: 7,
    });

    const expectedMultipliers = [1, 1, 2, 3];
    for (let r = 0; r < 4; r++) {
      expect(state.roundIndex).toBe(r);
      expect(state.multiplier).toBe(expectedMultipliers[r]);

      state = FamilyFeudPlugin.applyAction(state, 'p1', { type: 'buzz' }).state;
      state = FamilyFeudPlugin.applyAction(state, 'p1', {
        type: 'submit_answer',
        text: state.answers[0].text,
      }).state;
      state = FamilyFeudPlugin.applyAction(state, 'p1', {
        type: 'choose_play_or_pass',
        choice: 'play',
      }).state;
      for (let i = 1; i < state.answers.length; i++) {
        state = FamilyFeudPlugin.applyAction(state, state.activePlayerId!, {
          type: 'submit_answer',
          text: state.answers[i].text,
        }).state;
      }
      expect(state.phase).toBe('round_end');
      state = FamilyFeudPlugin.applyAction(state, 'p1', { type: 'next_round' }).state;
    }

    expect(state.phase).toBe('finished');
    const summary = FamilyFeudPlugin.getMatchSummary(state);
    expect(summary).not.toBeNull();
    expect(summary?.winnerTeamIndex).toBe(0);
  });

  it('sanitizes hidden answers for players but exposes them to Human Host', () => {
    const rules = FamilyFeudPlugin.normalizeRules({ hostMode: 'human' });
    let state = FamilyFeudPlugin.createInitialState({
      modeId: '4p_teams',
      rules,
      players: PLAYERS_4,
      seed: 55,
    });
    state = FamilyFeudPlugin.applyAction(state, 'host_spec', { type: 'set_human_host' }).state;

    const hostView = FamilyFeudPlugin.sanitizeStateForPlayer(state, 'host_spec') as typeof state;
    const playerView = FamilyFeudPlugin.sanitizeStateForPlayer(state, 'p2') as typeof state;

    expect(hostView.answers[0].text.length).toBeGreaterThan(0);
    expect(playerView.answers[0].text).toBe('');
    expect(playerView.answers[0].points).toBe(0);
  });
});
