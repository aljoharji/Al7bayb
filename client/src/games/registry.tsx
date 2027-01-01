import type React from 'react';
import { JackarooGame } from './jackaroo/JackarooGame';
import { RahtFeihaGame } from './raht_feiha/RahtFeihaGame';
import { LinesAndBoxesGame } from './lines-and-boxes/LinesAndBoxesGame';
import { UnoGame } from './uno/UnoGame';
import { KnightChaseGame } from './knight-chase/KnightChaseGame';
import { QuoridorGame } from './quoridor/QuoridorGame';
import { PaperSoccerGame } from './paper-soccer/PaperSoccerGame';
import { BlackHoleGame } from './black-hole/BlackHoleGame';
import { FastestTapGame } from './fastest-tap/FastestTapGame';
import { NumberRaceGame } from './number-race/NumberRaceGame';
import { BeachTowelsGame } from './beach-towels/BeachTowelsGame';
import { DoubleBingoGame } from './double-bingo/DoubleBingoGame';
import { GuessWhoGame } from './guess-who/GuessWhoGame';
import { PengolooGame } from './pengoloo/PengolooGame';
import { ShapeHuntGame } from './shape-hunt/ShapeHuntGame';
import { AlTalmeehGame } from './al-talmeeh/AlTalmeehGame';
import { SpyfallGame } from './spyfall/SpyfallGame';
import { CockroachPokerGame } from './cockroach-poker/CockroachPokerGame';
import { CoupGame } from './coup/CoupGame';
import { InsanHayawanGame } from './insan-hayawan/InsanHayawanGame';
import { SetGame } from './set/SetGame';
import { SpeedCupsGame } from './speed-cups/SpeedCupsGame';
import { FamilyFeudGame } from './family-feud/FamilyFeudGame';
import { KalimatAlSirGame } from './kalimat-al-sir/KalimatAlSirGame';
import { OsloubSahGame } from './osloub-sah/OsloubSahGame';
import { KhammenAlJawabGame } from './khammen-al-jawab/KhammenAlJawabGame';
import { ThirtySecondsGame } from './thirty-seconds/ThirtySecondsGame';
import { DixitGame } from './dixit/DixitGame';
import { ThreeInFiveGame } from './three-in-five/ThreeInFiveGame';

/**
 * Frontend Modular Game Registry.
 * Register any new playable game UI component here under its matching gameId.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const GAME_COMPONENTS: Record<string, React.ComponentType<any>> = {
  jackaroo: JackarooGame,
  raht_feiha: RahtFeihaGame,
  'lines-and-boxes': LinesAndBoxesGame,
  uno: UnoGame,
  'knight-chase': KnightChaseGame,
  quoridor: QuoridorGame,
  'paper-soccer': PaperSoccerGame,
  'black-hole': BlackHoleGame,
  'fastest-tap': FastestTapGame,
  'number-race': NumberRaceGame,
  'beach-towels': BeachTowelsGame,
  'double-bingo': DoubleBingoGame,
  'guess-who': GuessWhoGame,
  pengoloo: PengolooGame,
  'shape-hunt': ShapeHuntGame,
  'al-talmeeh': AlTalmeehGame,
  spyfall: SpyfallGame,
  'cockroach-poker': CockroachPokerGame,
  coup: CoupGame,
  'insan-hayawan': InsanHayawanGame,
  set: SetGame,
  'speed-cups': SpeedCupsGame,
  'family-feud': FamilyFeudGame,
  'kalimat-al-sir': KalimatAlSirGame,
  'osloub-sah': OsloubSahGame,
  'khammen-al-jawab': KhammenAlJawabGame,
  'thirty-seconds': ThirtySecondsGame,
  dixit: DixitGame,
  'three-in-five': ThreeInFiveGame,
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getGameComponent(gameId: string): React.ComponentType<any> | undefined {
  return GAME_COMPONENTS[gameId];
}
