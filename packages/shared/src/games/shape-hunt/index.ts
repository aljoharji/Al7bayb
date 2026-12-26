import type { GamePlugin } from '../../types/game-plugin.js';
import {
  SHAPE_HUNT_MODES,
  applyShapeHuntAction,
  createShapeHuntInitialState,
  getDefaultShapeHuntRules,
  normalizeShapeHuntRules,
} from './engine.js';
import type { ShapeHuntAction, ShapeHuntRules, ShapeHuntState } from './types.js';

export * from './types.js';
export {
  SHAPE_HUNT_MODES,
  SHAPE_TYPES,
  TILE_COLORS,
  WRONG_TAP_FREEZE_MS,
  applyShapeHuntAction,
  createShapeHuntInitialState,
  generateBoard,
  getDefaultShapeHuntRules,
  normalizeShapeHuntRules,
} from './engine.js';

export const ShapeHuntPlugin: GamePlugin<ShapeHuntState, ShapeHuntAction, ShapeHuntRules> = {
  meta: {
    id: 'shape-hunt',
    status: 'playable',
    title: { ar: 'صيد الأشكال', en: 'Shape Hunt' },
    subtitle: {
      ar: 'ارمِ النرد الثلاثي وسابق الجميع لصيد الشكل واللون والرقم!',
      en: 'Roll the triple dice & race to spot the matching shape, color & number!',
    },
    description: {
      ar: 'لعبة لوحية جماعية حماسية لـ 2 إلى 8 لاعبين: شبكة مربعات ملوّنة بأشكال هندسية وأرقام من 1 إلى 6، ونرد ثلاثي للأرقام والأشكال والألوان. أول من يجد المربع المطابق ينقل بيدقه ويكسب عملة ذهبية!',
      en: 'An energetic multiplayer board race for 2–8 players: a colorful grid of geometric shapes & numbers 1–6, plus 3 dice for shape, color, and number. First to spot the match moves their pawn & earns a gold coin!',
    },
    minPlayers: 2,
    maxPlayers: 8,
    estimatedMinutes: '5–15',
    accentToken: 'ochre',
    iconKey: 'shape-hunt',
    tags: [
      { ar: '2 – 8 لاعبين', en: '2–8 Players' },
      { ar: 'سرعة وملاحظة', en: 'Speed & Spot' },
      { ar: 'نرد ثلاثي', en: 'Triple Dice' },
    ],
  },

  modes: SHAPE_HUNT_MODES,
  defaultModeId: '4p_ffa',

  rulesSchema: [
    {
      key: 'boardSize',
      type: 'select',
      label: { ar: 'حجم اللوحة', en: 'Board Size' },
      description: {
        ar: 'اختر عدد مربعات شبكة الأشكال والأرقام',
        en: 'Choose the size of the shape & number grid',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: '8x6',
      options: [
        { value: '6x6', label: { ar: '6 × 6 (36 مربعاً)', en: '6 × 6 (36 tiles)' } },
        { value: '8x6', label: { ar: '8 × 6 (48 مربعاً)', en: '8 × 6 (48 tiles)' } },
        { value: '8x8', label: { ar: '8 × 8 (64 مربعاً)', en: '8 × 8 (64 tiles)' } },
      ],
    },
    {
      key: 'totalRounds',
      type: 'select',
      label: { ar: 'عدد الجولات', en: 'Total Rounds' },
      description: {
        ar: 'تنتهي اللعبة عند إكمال هذا العدد من الجولات',
        en: 'The match ends after completing this many rounds',
      },
      category: { ar: 'قوانين المباراة', en: 'Match Rules' },
      defaultValue: 10,
      options: [
        { value: 5, label: { ar: '5 جولات (سريعة)', en: '5 Rounds (Quick)' } },
        { value: 10, label: { ar: '10 جولات (قياسية)', en: '10 Rounds (Standard)' } },
        { value: 15, label: { ar: '15 جولة', en: '15 Rounds' } },
        { value: 20, label: { ar: '20 جولة (مطوّلة)', en: '20 Rounds (Marathon)' } },
      ],
    },
    {
      key: 'playStyle',
      type: 'select',
      label: { ar: 'أسلوب اللعب', en: 'Play Style' },
      description: {
        ar: 'سباق سرعة جماعي أو لعب بالتناوب بالدور الفردي',
        en: 'Simultaneous group speed race or turn-based',
      },
      category: { ar: 'قوانين المباراة', en: 'Match Rules' },
      defaultValue: 'race',
      options: [
        { value: 'race', label: { ar: 'سباق سرعة جماعي', en: 'Group Speed Race' } },
        { value: 'turn_based', label: { ar: 'بالدور الفردي', en: 'Turn-Based' } },
      ],
    },
    {
      key: 'autoRoll',
      type: 'boolean',
      label: { ar: 'الرمي التلقائي للنرد', en: 'Auto-Roll Dice' },
      description: {
        ar: 'رمي النرد تلقائياً بعد انتهاء كل جولة',
        en: 'Automatically roll the dice for the next round',
      },
      category: { ar: 'التحكم', en: 'Controls' },
      defaultValue: false,
    },
  ],

  presets: [
    {
      id: 'classic_race',
      label: { ar: 'السباق الكلاسيكي (8×6)', en: 'Classic Race (8×6)' },
      description: {
        ar: 'لوحة 48 مربعاً و10 جولات بنظام سباق السرعة الجماعي',
        en: '48-tile board, 10 rounds, simultaneous speed race',
      },
      values: {
        boardSize: '8x6',
        totalRounds: 10,
        playStyle: 'race',
        autoRoll: false,
      },
    },
    {
      id: 'mega_challenge',
      label: { ar: 'التحدي الكبير (8×8)', en: 'Mega Challenge (8×8)' },
      description: {
        ar: 'لوحة 64 مربعاً و15 جولة مع تفعيل الرمي التلقائي',
        en: '64-tile board, 15 rounds with auto-roll enabled',
      },
      values: {
        boardSize: '8x8',
        totalRounds: 15,
        playStyle: 'race',
        autoRoll: true,
      },
    },
  ],

  getDefaultRules: getDefaultShapeHuntRules,
  normalizeRules: normalizeShapeHuntRules,
  createInitialState: createShapeHuntInitialState,
  applyAction: applyShapeHuntAction,

  sanitizeStateForPlayer(state) {
    return state;
  },

  getCurrentTurnPlayerId(state) {
    if (state.phase === 'finished') return null;
    if (state.rules.playStyle === 'turn_based' || state.phase === 'waiting_roll') {
      return state.players[state.currentTurnSeat]?.id ?? null;
    }
    return null;
  },

  getTurnTimerSeconds() {
    return 0;
  },

  getMatchSummary(state) {
    if (state.phase !== 'finished') return null;
    const winnerPlayerIds = state.winnerSeats
      .map((s) => state.players[s]?.id)
      .filter((id): id is string => Boolean(id));
    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = p.coins;
      playerBurns[p.id] = p.wrongTaps;
    }
    return {
      winnerPlayerIds,
      winnerTeamIndex: state.winnerTeamIndex,
      playerKills,
      playerBurns,
    };
  },
};
