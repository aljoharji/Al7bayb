import { describe, expect, it } from 'vitest';
import {
  SPEED_CUPS_CARDS,
  SPEED_CUPS_COLORS,
  SpeedCupsPlugin,
  applySpeedCupsAction,
  createSpeedCupsInitialState,
  getDefaultSpeedCupsRules,
  getSpeedCupsMatchSummary,
  normalizeSpeedCupsRules,
  onSpeedCupsTurnTimeout,
  sanitizeSpeedCupsStateForPlayer,
} from './index.js';

const PLAYERS_3 = [
  { id: 'p1', name: 'أحمد', avatar: '🦁', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'سارة', avatar: '🦊', seatIndex: 1, teamIndex: 1 },
  { id: 'p3', name: 'خالد', avatar: '🐼', seatIndex: 2, teamIndex: 2 },
];

describe('Speed Cups Engine', () => {
  it('validates all 40 pattern cards have 5 unique colors and 5 slot coordinates', () => {
    expect(SPEED_CUPS_CARDS.length).toBeGreaterThanOrEqual(40);
    for (const card of SPEED_CUPS_CARDS) {
      expect(card.slots).toHaveLength(5);
      expect(card.solution).toHaveLength(5);
      const uniqueColors = new Set(card.solution);
      expect(uniqueColors.size).toBe(5);
      for (const c of SPEED_CUPS_COLORS) {
        expect(uniqueColors.has(c)).toBe(true);
      }
    }
  });

  it('enforces onlineOnly meta and supports 2 to 8 players', () => {
    expect(SpeedCupsPlugin.meta.onlineOnly).toBe(true);
    expect(SpeedCupsPlugin.meta.minPlayers).toBe(2);
    expect(SpeedCupsPlugin.meta.maxPlayers).toBe(8);
  });

  it('awards +1 point on First-Valid-Bell and blocks subsequent buzzes in round_reveal', () => {
    let state = createSpeedCupsInitialState({
      modeId: '3p_ffa',
      rules: getDefaultSpeedCupsRules(),
      players: PLAYERS_3,
      seed: 42,
      now: 1000,
    });

    const solution = state.currentCard.solution;
    const res1 = applySpeedCupsAction(state, 'p1', { type: 'buzz', tray: solution }, 1500);
    expect(res1.error).toBeUndefined();
    state = res1.state;

    expect(state.phase).toBe('round_reveal');
    expect(state.roundWinnerId).toBe('p1');
    expect(state.players.find((p) => p.id === 'p1')?.score).toBe(1);

    // Second player buzzing right after fails cleanly
    const res2 = applySpeedCupsAction(state, 'p2', { type: 'buzz', tray: solution }, 1510);
    expect(res2.error).toBeDefined();
    expect(state.players.find((p) => p.id === 'p2')?.score).toBe(0);
  });

  it('excludes wrong buzzers and returns card to bottom of deck when all miss', () => {
    let state = createSpeedCupsInitialState({
      modeId: '3p_ffa',
      rules: getDefaultSpeedCupsRules(),
      players: PLAYERS_3,
      seed: 99,
      now: 1000,
    });

    const cardId = state.currentCard.id;
    const wrongTray = [...state.currentCard.solution].reverse();

    state = applySpeedCupsAction(state, 'p1', { type: 'buzz', tray: wrongTray }, 1100).state;
    expect(state.players.find((p) => p.id === 'p1')?.excludedThisRound).toBe(true);
    expect(state.phase).toBe('playing');

    // Excluded player cannot buzz again this round
    const retry = applySpeedCupsAction(
      state,
      'p1',
      { type: 'buzz', tray: state.currentCard.solution },
      1200
    );
    expect(retry.error).toBeDefined();

    state = applySpeedCupsAction(state, 'p2', { type: 'buzz', tray: wrongTray }, 1300).state;
    expect(state.phase).toBe('playing');

    state = applySpeedCupsAction(state, 'p3', { type: 'buzz', tray: wrongTray }, 1400).state;
    expect(state.phase).toBe('round_reveal');
    expect(state.revealReason).toBe('all_excluded');
    expect(state.deck[state.deck.length - 1].id).toBe(cardId);
  });

  it('supports freeze penalty on wrong buzz and unfreezes after cooldown', () => {
    const rules = normalizeSpeedCupsRules({
      wrongBellPenalty: 'freeze',
      freezeSeconds: 4,
    });
    let state = createSpeedCupsInitialState({
      modeId: '3p_ffa',
      rules,
      players: PLAYERS_3,
      seed: 77,
      now: 10_000,
    });

    const wrongTray = [...state.currentCard.solution].reverse();
    state = applySpeedCupsAction(state, 'p1', { type: 'buzz', tray: wrongTray }, 11_000).state;
    expect(state.players.find((p) => p.id === 'p1')?.frozenUntil).toBe(15_000);

    // Frozen at 12_000
    const blocked = applySpeedCupsAction(
      state,
      'p1',
      { type: 'buzz', tray: state.currentCard.solution },
      12_000
    );
    expect(blocked.error).toBeDefined();

    // Unfrozen at 15_001
    const ok = applySpeedCupsAction(
      state,
      'p1',
      { type: 'buzz', tray: state.currentCard.solution },
      15_001
    );
    expect(ok.error).toBeUndefined();
    expect(ok.state.phase).toBe('round_reveal');
    expect(ok.state.players.find((p) => p.id === 'p1')?.score).toBe(1);
  });

  it('hides opponent trays during playing and reveals them during round_reveal', () => {
    let state = createSpeedCupsInitialState({
      modeId: '3p_ffa',
      rules: getDefaultSpeedCupsRules(),
      players: PLAYERS_3,
      seed: 55,
      now: 1000,
    });

    state = applySpeedCupsAction(
      state,
      'p2',
      { type: 'sync_tray', tray: ['red', 'blue', null, null, null] },
      1100
    ).state;

    const viewForP1Playing = sanitizeSpeedCupsStateForPlayer(state, 'p1');
    expect(viewForP1Playing.deck).toHaveLength(0);
    expect(viewForP1Playing.players.find((p) => p.id === 'p2')?.currentTray).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);

    // P1 wins round -> round_reveal exposes P2's partial tray
    state = applySpeedCupsAction(
      state,
      'p1',
      { type: 'buzz', tray: state.currentCard.solution },
      1200
    ).state;

    const viewForP1Reveal = sanitizeSpeedCupsStateForPlayer(state, 'p1');
    expect(viewForP1Reveal.players.find((p) => p.id === 'p2')?.currentTray).toEqual([
      'red',
      'blue',
      null,
      null,
      null,
    ]);
  });

  it('advances rounds and ends match on target_score', () => {
    const rules = normalizeSpeedCupsRules({
      winCondition: 'target_score',
      targetScore: 5,
    });
    let state = createSpeedCupsInitialState({
      modeId: '3p_ffa',
      rules,
      players: PLAYERS_3,
      seed: 123,
      now: 1000,
    });

    for (let i = 0; i < 5; i++) {
      state = applySpeedCupsAction(
        state,
        'p1',
        { type: 'buzz', tray: state.currentCard.solution },
        2000 + i * 5000
      ).state;
      expect(state.phase).toBe('round_reveal');
      state = onSpeedCupsTurnTimeout(state, 5000 + i * 5000).state;
    }

    expect(state.phase).toBe('finished');
    expect(state.winnerPlayerIds).toEqual(['p1']);
    const summary = getSpeedCupsMatchSummary(state);
    expect(summary?.winnerPlayerIds).toEqual(['p1']);
    expect(summary?.playerKills['p1']).toBe(5);
  });
});
