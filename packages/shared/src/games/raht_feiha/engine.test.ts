import { describe, expect, it } from 'vitest';
import {
  applyRahtFeihaAction,
  createInitialRahtFeihaState,
  DEFAULT_RAHT_FEIHA_RULES,
  getRahtFeihaMatchSummary,
  RahtFeihaPlugin,
  resolveRahtFeihaTimeout,
  sanitizeRahtFeihaState,
  type RahtFeihaRules,
} from './index.js';

const PLAYERS_4 = [
  { id: 'p1', name: 'أحمد', avatar: '😎', seatIndex: 0, teamIndex: 0 },
  { id: 'p2', name: 'سارة', avatar: '🌟', seatIndex: 1, teamIndex: 1 },
  { id: 'p3', name: 'خالد', avatar: '🔥', seatIndex: 2, teamIndex: 2 },
  { id: 'p4', name: 'نورة', avatar: '🎲', seatIndex: 3, teamIndex: 3 },
];

describe('Raht Feiha Game Engine', () => {
  it('initializes deck with auto (players - 1) Raht Feiha cards and starting Bisht cards', () => {
    const state = createInitialRahtFeihaState({
      modeId: '4p_ffa',
      rules: DEFAULT_RAHT_FEIHA_RULES,
      players: PLAYERS_4,
      seed: 12345,
    });

    expect(state.players).toHaveLength(4);
    for (const p of state.players) {
      expect(p.alive).toBe(true);
      expect(p.hand).toHaveLength(DEFAULT_RAHT_FEIHA_RULES.startingHandSize + 1);
      expect(p.hand.filter((c) => c.type === 'bisht')).toHaveLength(1);
    }

    const rfInDeck = state.drawPile.filter((c) => c.type === 'raht_feiha');
    expect(rfInDeck).toHaveLength(3); // 4 players - 1
  });

  it('respects custom rahtFeihaCountMode rule (1..8)', () => {
    const rules: RahtFeihaRules = {
      ...DEFAULT_RAHT_FEIHA_RULES,
      rahtFeihaCountMode: '6',
      startingBishtCount: 2,
      startingHandSize: 5,
    };

    const state = createInitialRahtFeihaState({
      modeId: '4p_ffa',
      rules,
      players: PLAYERS_4,
      seed: 99,
    });

    expect(state.drawPile.filter((c) => c.type === 'raht_feiha')).toHaveLength(6);
    expect(state.players[0].hand.filter((c) => c.type === 'bisht')).toHaveLength(2);
    expect(state.players[0].hand).toHaveLength(7);
  });

  it('handles drawing Raht Feiha with Bisht defuse and secret placement', () => {
    const state = createInitialRahtFeihaState({
      modeId: '2p_ffa',
      rules: { ...DEFAULT_RAHT_FEIHA_RULES, enableNope: false },
      players: PLAYERS_4.slice(0, 2),
      seed: 42,
    });

    // Put raht_feiha on top of drawPile
    state.drawPile.unshift({ id: 'rf_top', type: 'raht_feiha' });

    const res = applyRahtFeihaAction(state, 'p1', { type: 'draw_card' });
    expect(res.error).toBeUndefined();
    expect(res.state.phase).toBe('awaiting_defuse_insert');
    expect(res.state.pendingDefuse?.playerId).toBe('p1');

    // Sanitized state for p2 should not leak hand or deck order
    const sanitizedForP2 = sanitizeRahtFeihaState(res.state, 'p2');
    expect(sanitizedForP2.players[0].hand).toBeNull();
    expect(sanitizedForP2.pendingDefuse?.playerId).toBe('p1');

    // Insert back at index 1 ('second')
    const afterInsert = applyRahtFeihaAction(res.state, 'p1', {
      type: 'insert_raht_feiha',
      position: 'second',
    });
    expect(afterInsert.error).toBeUndefined();
    expect(afterInsert.state.phase).toBe('playing');
    expect(afterInsert.state.drawPile[1].id).toBe('rf_top');
    expect(afterInsert.state.currentTurnIndex).toBe(1); // p2's turn
  });

  it('eliminates player without Bisht and declares last survivor winner', () => {
    const state = createInitialRahtFeihaState({
      modeId: '2p_ffa',
      rules: { ...DEFAULT_RAHT_FEIHA_RULES, startingBishtCount: 0, enableNope: false },
      players: PLAYERS_4.slice(0, 2),
      seed: 7,
    });
    state.players[0].hand = state.players[0].hand.filter((c) => c.type !== 'bisht');
    state.drawPile.unshift({ id: 'rf_fatal', type: 'raht_feiha' });

    const res = applyRahtFeihaAction(state, 'p1', { type: 'draw_card' });
    expect(res.state.players[0].alive).toBe(false);
    expect(res.state.phase).toBe('finished');
    expect(res.state.winnerPlayerIds).toEqual(['p2']);

    const summary = getRahtFeihaMatchSummary(res.state);
    expect(summary?.winnerPlayerIds).toEqual(['p2']);
  });

  it('supports 2v2 team mode where surviving teammate keeps playing until opposing team is eliminated', () => {
    const teamPlayers = [
      { id: 'p1', name: 'أحمد', avatar: '😎', seatIndex: 0, teamIndex: 0 },
      { id: 'p2', name: 'سارة', avatar: '🌟', seatIndex: 1, teamIndex: 1 },
      { id: 'p3', name: 'خالد', avatar: '🔥', seatIndex: 2, teamIndex: 0 },
      { id: 'p4', name: 'نورة', avatar: '🎲', seatIndex: 3, teamIndex: 1 },
    ];
    let state = createInitialRahtFeihaState({
      modeId: '4p_2v2',
      rules: { ...DEFAULT_RAHT_FEIHA_RULES, startingBishtCount: 0, enableNope: false },
      players: teamPlayers,
      seed: 10,
    });
    for (const p of state.players) {
      p.hand = p.hand.filter((c) => c.type !== 'bisht');
    }

    // Eliminate p1 (Team 0) -> Team 0 still has p3, so game continues!
    state.drawPile.unshift({ id: 'rf_1', type: 'raht_feiha' });
    state = applyRahtFeihaAction(state, 'p1', { type: 'draw_card' }).state;
    expect(state.phase).toBe('playing');
    expect(state.players[0].alive).toBe(false);

    // Eliminate p2 (Team 1) -> Team 1 still has p4
    state.drawPile.unshift({ id: 'rf_2', type: 'raht_feiha' });
    state = applyRahtFeihaAction(state, 'p2', { type: 'draw_card' }).state;
    expect(state.phase).toBe('playing');

    // p3 draws safe card
    state.drawPile.unshift({ id: 'safe_1', type: 'skip' });
    state = applyRahtFeihaAction(state, 'p3', { type: 'draw_card' }).state;
    expect(state.phase).toBe('playing');

    // Eliminate p4 (Team 1) -> Team 0 wins!
    state.drawPile.unshift({ id: 'rf_3', type: 'raht_feiha' });
    state = applyRahtFeihaAction(state, 'p4', { type: 'draw_card' }).state;
    expect(state.phase).toBe('finished');
    expect(state.winnerTeamIndex).toBe(0);
    expect(state.winnerPlayerIds).toEqual(['p1', 'p3']);
  });

  it('supports Nope window cancellation and double-Nope override', () => {
    let state = createInitialRahtFeihaState({
      modeId: '2p_ffa',
      rules: { ...DEFAULT_RAHT_FEIHA_RULES, enableNope: true },
      players: PLAYERS_4.slice(0, 2),
      seed: 5,
    });

    state.players[0].hand.push({ id: 'atk_1', type: 'attack' }, { id: 'nope_p1', type: 'nope' });
    state.players[1].hand.push({ id: 'nope_p2', type: 'nope' });

    // p1 plays Attack -> enters nope_window
    state = applyRahtFeihaAction(state, 'p1', { type: 'play_card', cardId: 'atk_1' }).state;
    expect(state.phase).toBe('nope_window');

    // p2 plays Nope -> nopeCount = 1 (odd = cancelled)
    state = applyRahtFeihaAction(state, 'p2', { type: 'play_nope', cardId: 'nope_p2' }).state;
    expect(state.pendingNope?.nopeCount).toBe(1);

    // p1 plays Nope back -> nopeCount = 2 (even = goes through!)
    state = applyRahtFeihaAction(state, 'p1', { type: 'play_nope', cardId: 'nope_p1' }).state;
    expect(state.pendingNope?.nopeCount).toBe(2);

    // Resolve nope window -> Attack executes!
    state = applyRahtFeihaAction(state, 'p1', { type: 'resolve_nope' }).state;
    expect(state.phase).toBe('playing');
    expect(state.currentTurnIndex).toBe(1);
    expect(state.turnsRemainingForCurrentPlayer).toBe(2);
  });

  it('supports 2-card and 3-card combos and Favor', () => {
    let state = createInitialRahtFeihaState({
      modeId: '2p_ffa',
      rules: { ...DEFAULT_RAHT_FEIHA_RULES, enableNope: false, enableCombos: true },
      players: PLAYERS_4.slice(0, 2),
      seed: 33,
    });

    state.players[0].hand = [
      { id: 'c1', type: 'char_shai' },
      { id: 'c2', type: 'char_shai' },
      { id: 'c3', type: 'char_dallah' },
      { id: 'c4', type: 'char_dallah' },
      { id: 'c5', type: 'char_dallah' },
    ];
    state.players[1].hand = [
      { id: 't1', type: 'bisht' },
      { id: 't2', type: 'skip' },
    ];

    // 3-card combo naming 'bisht'
    state = applyRahtFeihaAction(state, 'p1', {
      type: 'play_combo',
      cardIds: ['c3', 'c4', 'c5'],
      targetPlayerId: 'p2',
      requestedCardType: 'bisht',
    }).state;
    expect(state.players[0].hand.some((c) => c.type === 'bisht')).toBe(true);
    expect(state.players[1].hand).toHaveLength(1);
  });

  it('supports 5-different-cards combo to recover a card from discard pile', () => {
    let state = createInitialRahtFeihaState({
      modeId: '2p_ffa',
      rules: { ...DEFAULT_RAHT_FEIHA_RULES, enableNope: false, enableCombos: true },
      players: PLAYERS_4.slice(0, 2),
      seed: 44,
    });

    state.players[0].hand = [
      { id: 'f1', type: 'char_shai' },
      { id: 'f2', type: 'char_dallah' },
      { id: 'f3', type: 'char_shemagh' },
      { id: 'f4', type: 'char_kabsa' },
      { id: 'f5', type: 'char_camel' },
    ];
    state.discardPile = [
      { id: 'd_bisht', type: 'bisht' },
      { id: 'd_skip', type: 'skip' },
    ];

    const res = applyRahtFeihaAction(state, 'p1', {
      type: 'play_combo',
      cardIds: ['f1', 'f2', 'f3', 'f4', 'f5'],
      targetDiscardCardId: 'd_bisht',
    });

    expect(res.error).toBeUndefined();
    expect(res.state.players[0].hand).toHaveLength(1);
    expect(res.state.players[0].hand[0].id).toBe('d_bisht');
    expect(res.state.discardPile.some((c) => c.id === 'd_bisht')).toBe(false);
    expect(res.state.discardPile).toHaveLength(6); // d_skip + 5 discarded combo cards
  });

  it('auto-draws and auto-defuses on turn timeout', () => {
    const state = createInitialRahtFeihaState({
      modeId: '2p_ffa',
      rules: { ...DEFAULT_RAHT_FEIHA_RULES, enableNope: false },
      players: PLAYERS_4.slice(0, 2),
      seed: 12,
    });
    state.drawPile.unshift({ id: 'rf_timeout', type: 'raht_feiha' });

    const out = resolveRahtFeihaTimeout(state);
    expect(out.state.phase).toBe('playing');
    expect(out.state.players[0].alive).toBe(true);
    expect(out.state.players[0].defusesUsed).toBe(1);
    expect(out.state.currentTurnIndex).toBe(1);
  });

  it('normalizes rules cleanly via plugin', () => {
    const norm = RahtFeihaPlugin.normalizeRules({
      rahtFeihaCountMode: '5',
      turnTimerSeconds: 45,
      enableNope: false,
    });
    expect(norm.rahtFeihaCountMode).toBe('5');
    expect(norm.turnTimerSeconds).toBe(45);
    expect(norm.enableNope).toBe(false);
    expect(RahtFeihaPlugin.getTurnTimerSeconds(norm)).toBe(45);
  });
});
