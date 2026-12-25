import type React from 'react';
import { JackarooGame, type GameComponentProps } from './jackaroo/JackarooGame';

/**
 * Frontend Modular Game Registry.
 * Register any new playable game UI component here under its matching gameId.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAME_COMPONENTS: Record<string, React.ComponentType<any>> = {
  jackaroo: JackarooGame,
};

export function getGameComponent(gameId: string): React.ComponentType<GameComponentProps> | undefined {
  return GAME_COMPONENTS[gameId];
}
