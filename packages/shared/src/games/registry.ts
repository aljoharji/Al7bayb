import type { GameCardMeta, GamePlugin } from '../types/game-plugin.js';
import { JackarooPlugin } from './jackaroo/index.js';
import { RahtFeihaPlugin } from './raht_feiha/index.js';
import { LinesAndBoxesPlugin } from './lines-and-boxes/index.js';
import { UnoPlugin } from './uno/index.js';
import { KnightChasePlugin } from './knight-chase/index.js';
import { QuoridorPlugin } from './quoridor/index.js';
import { PaperSoccerPlugin } from './paper-soccer/index.js';
import { BlackHolePlugin } from './black-hole/index.js';
import { FastestTapPlugin } from './fastest-tap/index.js';
import { NumberRacePlugin } from './number-race/index.js';
import { BeachTowelsPlugin } from './beach-towels/index.js';
import { DoubleBingoPlugin } from './double-bingo/index.js';
import { GuessWhoPlugin } from './guess-who/index.js';
import { PengolooPlugin } from './pengoloo/index.js';
import { ShapeHuntPlugin } from './shape-hunt/index.js';
import { AlTalmeehPlugin } from './al-talmeeh/index.js';
import { SpyfallPlugin } from './spyfall/index.js';
import { CockroachPokerPlugin } from './cockroach-poker/index.js';
import { CoupPlugin } from './coup/index.js';
import { InsanHayawanPlugin } from './insan-hayawan/index.js';
import { SetPlugin } from './set/index.js';
import { SpeedCupsPlugin } from './speed-cups/index.js';
import { FamilyFeudPlugin } from './family-feud/index.js';
import { KalimatAlSirPlugin } from './kalimat-al-sir/index.js';
import { OsloubSahPlugin } from './osloub-sah/index.js';
import { KhammenAlJawabPlugin } from './khammen-al-jawab/index.js';
import { ThirtySecondsPlugin } from './thirty-seconds/index.js';
import { DixitPlugin } from './dixit/index.js';
import { ThreeInFivePlugin } from './three-in-five/index.js';

/**
 * Playable Game Plugins Registry.
 * To add a new playable game, implement GamePlugin and register it in PLAYABLE_GAMES below.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const PLAYABLE_GAMES: Record<string, GamePlugin<any, any, any>> = {
  jackaroo: JackarooPlugin,
  raht_feiha: RahtFeihaPlugin,
  'lines-and-boxes': LinesAndBoxesPlugin,
  uno: UnoPlugin,
  'knight-chase': KnightChasePlugin,
  quoridor: QuoridorPlugin,
  'paper-soccer': PaperSoccerPlugin,
  'black-hole': BlackHolePlugin,
  'fastest-tap': FastestTapPlugin,
  'number-race': NumberRacePlugin,
  'beach-towels': BeachTowelsPlugin,
  'double-bingo': DoubleBingoPlugin,
  'guess-who': GuessWhoPlugin,
  pengoloo: PengolooPlugin,
  'shape-hunt': ShapeHuntPlugin,
  'al-talmeeh': AlTalmeehPlugin,
  spyfall: SpyfallPlugin,
  'cockroach-poker': CockroachPokerPlugin,
  coup: CoupPlugin,
  'insan-hayawan': InsanHayawanPlugin,
  set: SetPlugin,
  'speed-cups': SpeedCupsPlugin,
  'family-feud': FamilyFeudPlugin,
  'kalimat-al-sir': KalimatAlSirPlugin,
  'osloub-sah': OsloubSahPlugin,
  'khammen-al-jawab': KhammenAlJawabPlugin,
  'thirty-seconds': ThirtySecondsPlugin,
  dixit: DixitPlugin,
  'three-in-five': ThreeInFivePlugin,
};

/**
 * Upcoming games showcased gently on the Al7bayb hub so friends see the growing tabletop collection.
 */
export const COMING_SOON_GAMES: GameCardMeta[] = [];

export const ALL_GAME_CARDS: GameCardMeta[] = [
  ...Object.values(PLAYABLE_GAMES).map((g) => g.meta),
  ...COMING_SOON_GAMES,
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getGamePlugin(gameId: string): GamePlugin<any, any, any> | undefined {
  return PLAYABLE_GAMES[gameId];
}
