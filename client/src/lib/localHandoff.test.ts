import { describe, expect, it } from 'vitest';
import { getGamePlugin } from '@al7bayb/shared';
import {
  doesLocalTurnNeedHandoff,
  getLocalActivePlayerForState,
  getLocalTurnKey,
} from './localHandoff';
import type { LocalGameConfig } from '../pages/HomePage';

function makeConfig(gameId: string, useHandoffPrivacy = true): LocalGameConfig {
  const plugin = getGamePlugin(gameId);
  if (!plugin) throw new Error(`Missing plugin for ${gameId}`);
  return {
    gameId,
    modeId: plugin.defaultModeId,
    rules: plugin.getDefaultRules() as Record<string, unknown>,
    players: [
      { id: 'p1', name: 'Salem', avatar: '😎', seatIndex: 0, teamIndex: 0 },
      { id: 'p2', name: 'Fahad', avatar: '🔥', seatIndex: 1, teamIndex: 1 },
    ],
    useHandoffPrivacy,
  };
}

describe('localHandoff', () => {
  it('requires handoff immediately on initial turn and after an action changes the turn', () => {
    const config = makeConfig('uno', true);
    const plugin = getGamePlugin('uno')!;
    const initialState = plugin.createInitialState({
      modeId: config.modeId,
      rules: config.rules,
      players: config.players,
    });

    expect(doesLocalTurnNeedHandoff(config, initialState, null)).toBe(true);

    const p1 = getLocalActivePlayerForState(config, initialState);
    const p1TurnKey = getLocalTurnKey(config.gameId, initialState, p1.id);
    expect(doesLocalTurnNeedHandoff(config, initialState, p1TurnKey)).toBe(false);

    // Advance the turn to player 2 (draw_card + pass_after_draw if drawn card is playable)
    let nextRes = plugin.applyAction(initialState, p1.id, { type: 'draw_card' });
    expect(nextRes.error).toBeUndefined();
    if (getLocalActivePlayerForState(config, nextRes.state).id === p1.id) {
      nextRes = plugin.applyAction(nextRes.state, p1.id, { type: 'pass_after_draw' });
      expect(nextRes.error).toBeUndefined();
    }
    expect(getLocalActivePlayerForState(config, nextRes.state).id).toBe('p2');

    // Immediately after the action, the next turn must require handoff with no delay
    expect(doesLocalTurnNeedHandoff(config, nextRes.state, p1TurnKey)).toBe(true);
  });

  it('does not require handoff when privacy toggle is disabled', () => {
    const config = makeConfig('uno', false);
    const plugin = getGamePlugin('uno')!;
    const initialState = plugin.createInitialState({
      modeId: config.modeId,
      rules: config.rules,
      players: config.players,
    });

    expect(doesLocalTurnNeedHandoff(config, initialState, null)).toBe(false);
  });

  it('does not require handoff for open-board games', () => {
    const config = makeConfig('lines-and-boxes', true);
    const plugin = getGamePlugin('lines-and-boxes')!;
    const initialState = plugin.createInitialState({
      modeId: config.modeId,
      rules: config.rules,
      players: config.players,
    });

    expect(doesLocalTurnNeedHandoff(config, initialState, null)).toBe(false);
  });
});
