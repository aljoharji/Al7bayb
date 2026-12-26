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
};

/**
 * Upcoming games showcased gently on the Al7bayb hub so friends see the growing tabletop collection.
 */
export const COMING_SOON_GAMES: GameCardMeta[] = [
  {
    id: 'baloot',
    status: 'coming_soon',
    title: { ar: 'بلوت', en: 'Baloot' },
    subtitle: { ar: 'صن وحكم ومشاريع الجلسة', en: 'Sun, Hokom & classic Saudi trick-taking' },
    description: {
      ar: 'لعبة البلوت السعودية الأصيلة بمشاريعها وحسبة القيد والدبل.',
      en: 'Authentic Saudi Baloot with projects, doubling, and classic scoring.',
    },
    minPlayers: 4,
    maxPlayers: 4,
    estimatedMinutes: '15–30',
    accentToken: 'ochre',
    iconKey: 'baloot',
    tags: [
      { ar: '4 لاعبين', en: '4 Players' },
      { ar: 'فرق 2 ضد 2', en: '2v2 Teams' },
    ],
  },
  {
    id: 'ludo',
    status: 'coming_soon',
    title: { ar: 'لودو', en: 'Ludo' },
    subtitle: { ar: 'نرد وسباق للبيت بدون تعقيد', en: 'Classic dice race to home' },
    description: {
      ar: 'لعبة اللودو الكلاسيكية بمربعات الأمان واللعب الفردي أو الفرق.',
      en: 'Relaxed classic Ludo with safe squares and team or solo modes.',
    },
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '15–25',
    accentToken: 'slate',
    iconKey: 'ludo',
    tags: [
      { ar: '2 – 4 لاعبين', en: '2–4 Players' },
      { ar: 'كلاسيكية', en: 'Classic' },
    ],
  },
  {
    id: 'spyfall',
    status: 'coming_soon',
    title: { ar: 'برا السالفة', en: 'Out of the Loop' },
    subtitle: { ar: 'أسئلة وضحك واكتشف مين برا السالفة', en: 'Social deduction, questions & laughs' },
    description: {
      ar: 'الكل يعرف الكلمة السرية إلا واحد... اسألوا بعض واكشفوه قبل يصيد السالفة!',
      en: 'Everyone knows the secret word except one player — ask sharp questions and spot them!',
    },
    minPlayers: 3,
    maxPlayers: 10,
    estimatedMinutes: '10–15',
    accentToken: 'clay',
    iconKey: 'spyfall',
    tags: [
      { ar: '3 – 10 لاعبين', en: '3–10 Players' },
      { ar: 'اجتماعية', en: 'Social' },
    ],
  },
];

export const ALL_GAME_CARDS: GameCardMeta[] = [
  ...Object.values(PLAYABLE_GAMES).map((g) => g.meta),
  ...COMING_SOON_GAMES,
];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getGamePlugin(gameId: string): GamePlugin<any, any, any> | undefined {
  return PLAYABLE_GAMES[gameId];
}
