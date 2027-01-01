import { getGamePlugin, type JackarooState } from '@al7bayb/shared';
import type { LocalGameConfig } from '../pages/HomePage';

const OPEN_BOARD_OR_SELF_MANAGED_LOCAL_GAMES = new Set([
  'lines-and-boxes',
  'knight-chase',
  'quoridor',
  'paper-soccer',
  'beach-towels',
  'pengoloo',
  'spyfall',
  'family-feud',
  'kalimat-al-sir',
  'osloub-sah',
  'thirty-seconds',
  'three-in-five',
]);

/**
 * Determine the active local viewer player for a game state using the game plugin,
 * with Jackaroo exchange/forced_burn fallback support.
 */
export function getLocalActivePlayerForState(config: LocalGameConfig, rawState: unknown) {
  const plugin = getGamePlugin(config.gameId);
  const activeId = plugin?.getCurrentTurnPlayerId(rawState);
  if (activeId) {
    const found = config.players.find((p) => p.id === activeId);
    if (found) return found;
  }
  if (config.gameId === 'jackaroo') {
    const st = rawState as JackarooState;
    if (st.phase === 'exchange') {
      return st.players.find((p) => p.exchangeCardId === null) ?? st.players[0];
    }
    const seat = st.phase === 'forced_burn' ? (st.forcedBurnTargetSeat ?? st.currentTurnSeat) : st.currentTurnSeat;
    return st.players[seat] ?? st.players[0];
  }
  return config.players[0];
}

/**
 * Build a stable turn key for local pass-and-play privacy tracking.
 */
export function getLocalTurnKey(gameId: string, rawState: unknown, activePlayerId: string): string {
  if (gameId === 'jackaroo') {
    const jState = rawState as JackarooState;
    return `${jState.phase}_${activePlayerId}_${jState.discardPile.length}_${jState.players.filter((p) => p.exchangeCardId !== null).length}`;
  }
  const rawObj = rawState as {
    phase?: string;
    discardPile?: unknown[];
    turnCount?: number;
    roundNumber?: number;
    turnNumber?: number;
  };
  return `${rawObj.phase ?? ''}_${activePlayerId}_${rawObj.discardPile?.length ?? 0}_${rawObj.turnCount ?? rawObj.turnNumber ?? rawObj.roundNumber ?? 0}`;
}

/**
 * Return true immediately whenever a local turn requires the privacy handoff curtain
 * before revealing the active player's screen.
 */
export function doesLocalTurnNeedHandoff(
  config: LocalGameConfig,
  rawState: unknown,
  revealedForTurnKey: string | null,
): boolean {
  const plugin = getGamePlugin(config.gameId);
  const isFinished = plugin ? plugin.getMatchSummary(rawState) !== null : false;
  if (isFinished || !config.useHandoffPrivacy) return false;
  if (OPEN_BOARD_OR_SELF_MANAGED_LOCAL_GAMES.has(config.gameId)) {
    return false;
  }
  const activePlayer = getLocalActivePlayerForState(config, rawState);
  const turnKey = getLocalTurnKey(config.gameId, rawState, activePlayer.id);
  return revealedForTurnKey !== turnKey;
}
