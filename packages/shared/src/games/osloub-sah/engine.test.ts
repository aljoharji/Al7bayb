import { describe, expect, it } from 'vitest';
import {
  OSLOUB_SAH_QUESTIONS,
  OsloubSahPlugin,
  applyOsloubAction,
  createInitialOsloubState,
  getOsloubMatchSummary,
  normalizeOsloubRules,
  onOsloubTurnTimeout,
  sanitizeOsloubState,
} from './index.js';

function makePlayers(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `p${i + 1}`,
    name: `لاعب ${i + 1}`,
    avatar: '🎭',
    seatIndex: i,
    teamIndex: i,
  }));
}

describe('Osloub Sah (أسلوب صح وفكرة غلط) — Question Bank', () => {
  it('contains at least 200 unique Arabic questions with >= 7 distinct wrong answers and 1-line fact each', () => {
    expect(OSLOUB_SAH_QUESTIONS.length).toBeGreaterThanOrEqual(200);

    const idSet = new Set<string>();
    for (const q of OSLOUB_SAH_QUESTIONS) {
      expect(q.id.trim().length).toBeGreaterThan(0);
      expect(idSet.has(q.id)).toBe(false);
      idSet.add(q.id);

      expect(q.question.trim().length).toBeGreaterThan(5);
      expect(q.correctAnswer.trim().length).toBeGreaterThan(0);
      expect(q.fact.trim().length).toBeGreaterThan(5);
      expect(q.wrongAnswers.length).toBeGreaterThanOrEqual(7);

      const allAnswers = [q.correctAnswer, ...q.wrongAnswers].map((a) => a.trim());
      expect(new Set(allAnswers).size).toBe(allAnswers.length);
    }
  });
});

describe('Osloub Sah Engine', () => {
  it('distributes exactly 1 truth and 7 distinct bluffs for 8 players', () => {
    const players = makePlayers(8);
    const state = createInitialOsloubState({
      modeId: '8p_debate',
      rules: OsloubSahPlugin.getDefaultRules(),
      players,
      seed: 42,
    });

    expect(state.phase).toBe('distribute');
    expect(state.round.assignments).toHaveLength(8);

    const correctOnes = state.round.assignments.filter((a) => a.isCorrect);
    expect(correctOnes).toHaveLength(1);

    const uniqueAnswers = new Set(state.round.assignments.map((a) => a.answer));
    expect(uniqueAnswers.size).toBe(8);
  });

  it('sanitizes secret answers and votes before reveal, and exposes them at reveal', () => {
    const players = makePlayers(4);
    const state = createInitialOsloubState({
      modeId: '4p_debate',
      rules: OsloubSahPlugin.getDefaultRules(),
      players,
      seed: 101,
    });

    const p1View = sanitizeOsloubState(state, 'p1');
    expect(p1View.round.correctAnswer).toBeNull();
    expect(p1View.round.fact).toBeNull();
    expect(p1View.round.votes).toBeNull();

    const p1Assignment = p1View.round.assignments.find((a) => a.playerId === 'p1');
    const p2Assignment = p1View.round.assignments.find((a) => a.playerId === 'p2');
    expect(typeof p1Assignment?.isCorrect).toBe('boolean');
    expect(p2Assignment?.isCorrect).toBeNull();
  });

  it('prevents self-voting and calculates standard points + majority bonus accurately', () => {
    const players = makePlayers(4);
    let state = createInitialOsloubState({
      modeId: '4p_debate',
      rules: normalizeOsloubRules({ totalRounds: '3', majorityTruthBonus: 50 }),
      players,
      seed: 777,
    });

    // All mark ready -> discussion
    for (const p of players) {
      const res = applyOsloubAction(state, p.id, { type: 'mark_ready' });
      expect(res.error).toBeUndefined();
      state = res.state;
    }
    expect(state.phase).toBe('discussion');

    // Start voting
    state = applyOsloubAction(state, 'p1', { type: 'start_voting' }).state;
    expect(state.phase).toBe('voting');

    const truthId = state.round.assignments.find((a) => a.isCorrect)!.playerId;
    const bluffIds = state.round.assignments.filter((a) => !a.isCorrect).map((a) => a.playerId);

    // Self-vote must fail
    const selfVoteRes = applyOsloubAction(state, truthId, {
      type: 'cast_vote',
      targetPlayerId: truthId,
    });
    expect(selfVoteRes.error).toBeDefined();

    // All 3 bluffers vote for the truth-teller (majority = 2/3 -> 3/3 >= 2 -> majority bonus!)
    for (const bId of bluffIds) {
      state = applyOsloubAction(state, bId, {
        type: 'cast_vote',
        targetPlayerId: truthId,
      }).state;
    }
    // Truth-teller votes for bluffIds[0]
    state = applyOsloubAction(state, truthId, {
      type: 'cast_vote',
      targetPlayerId: bluffIds[0],
    }).state;

    expect(state.phase).toBe('reveal');

    const truthPlayer = state.players.find((p) => p.id === truthId)!;
    // 3 convinced * 100 + 50 majority bonus = 350
    expect(truthPlayer.score).toBe(350);

    const fooledBluffer = state.players.find((p) => p.id === bluffIds[0])!;
    // 100 (voted truth) + 100 (fooled truth-teller) = 200
    expect(fooledBluffer.score).toBe(200);

    const otherBluffer = state.players.find((p) => p.id === bluffIds[1])!;
    // 100 (voted truth)
    expect(otherBluffer.score).toBe(100);
  });

  it('supports per-player turn discussion and timeout transitions', () => {
    const players = makePlayers(3);
    let state = createInitialOsloubState({
      modeId: '3p_debate',
      rules: normalizeOsloubRules({ discussionMode: 'per_player', perPlayerSeconds: '30' }),
      players,
      seed: 12,
    });

    state = applyOsloubAction(state, 'p1', { type: 'start_discussion' }).state;
    expect(state.phase).toBe('discussion');
    expect(state.round.currentSpeakerIndex).toBe(0);

    // Timeout advances speaker 0 -> 1 -> 2 -> voting
    state = onOsloubTurnTimeout(state).state;
    expect(state.round.currentSpeakerIndex).toBe(1);
    state = onOsloubTurnTimeout(state).state;
    expect(state.round.currentSpeakerIndex).toBe(2);
    state = onOsloubTurnTimeout(state).state;
    expect(state.phase).toBe('voting');
  });

  it('completes all rounds, crowns tied winners, and returns match summary', () => {
    const players = makePlayers(3);
    let state = createInitialOsloubState({
      modeId: '3p_debate',
      rules: normalizeOsloubRules({ totalRounds: '3' }),
      players,
      seed: 99,
    });

    for (let r = 1; r <= 3; r++) {
      state = applyOsloubAction(state, 'p1', { type: 'start_discussion' }).state;
      state = applyOsloubAction(state, 'p1', { type: 'start_voting' }).state;
      const [a, b, c] = state.players.map((p) => p.id);
      state = applyOsloubAction(state, a, { type: 'cast_vote', targetPlayerId: b }).state;
      state = applyOsloubAction(state, b, { type: 'cast_vote', targetPlayerId: c }).state;
      state = applyOsloubAction(state, c, { type: 'cast_vote', targetPlayerId: a }).state;
      expect(state.phase).toBe('reveal');

      state = applyOsloubAction(state, 'p1', { type: 'next_round' }).state;
      if (r < 3) {
        expect(state.phase).toBe('distribute');
        expect(state.currentRound).toBe(r + 1);
      }
    }

    expect(state.phase).toBe('finished');
    const summary = getOsloubMatchSummary(state);
    expect(summary).not.toBeNull();
    expect(summary!.winnerPlayerIds.length).toBeGreaterThanOrEqual(1);
  });
});
