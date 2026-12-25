import type { GamePlugin } from '../../types/game-plugin.js';
import {
  LINES_AND_BOXES_MODES,
  applyLinesAndBoxesAction,
  createLinesAndBoxesInitialState,
  getDefaultLinesAndBoxesRules,
  handleLinesAndBoxesTimeout,
  normalizeLinesAndBoxesRules,
} from './engine.js';
import type { LinesAndBoxesAction, LinesAndBoxesRules, LinesAndBoxesState } from './types.js';

export * from './types.js';
export {
  LINES_AND_BOXES_MODES,
  applyLinesAndBoxesAction,
  createLinesAndBoxesInitialState,
  getAvailableEdges,
  getDefaultLinesAndBoxesRules,
  handleLinesAndBoxesTimeout,
  normalizeLinesAndBoxesRules,
} from './engine.js';

export const LinesAndBoxesPlugin: GamePlugin<
  LinesAndBoxesState,
  LinesAndBoxesAction,
  LinesAndBoxesRules
> = {
  meta: {
    id: 'lines-and-boxes',
    status: 'playable',
    title: { ar: 'الخطوط والمربعات', en: 'Lines & Boxes' },
    subtitle: {
      ar: 'وصّل النقاط وسكّر المربعات — الأكثر مربعات يفوز',
      en: 'Connect dots, close squares — most boxes wins',
    },
    description: {
      ar: 'لعبة الورقة والقلم الشهيرة: ارسم خطاً بين نقطتين في دورك، وإذا سكّرت الضلع الرابع لمربع تحصل على نقطته ودور إضافي.',
      en: 'The classic pen-and-paper challenge: draw a line between two dots on your turn, claim any square you complete, and earn a bonus turn.',
    },
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '5–15',
    accentToken: 'slate',
    iconKey: 'lines-and-boxes',
    tags: [
      { ar: '2 – 4 لاعبين', en: '2–4 Players' },
      { ar: 'كلاسيكية', en: 'Classic' },
      { ar: 'قوانين مرنة', en: 'Custom Rules' },
    ],
  },

  modes: LINES_AND_BOXES_MODES,
  defaultModeId: '2p_1v1',

  rulesSchema: [
    {
      key: 'gridSize',
      type: 'select',
      label: { ar: 'حجم اللوحة (المربعات)', en: 'Board Size (Squares)' },
      description: {
        ar: 'عدد المربعات في الشبكة (3×3 يعني 4×4 نقاط مثل الصورة الكلاسيكية)',
        en: 'Number of squares in the grid (3×3 = 4×4 dots)',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: 3,
      options: [
        { value: 3, label: { ar: '3×3 مربعات (4×4 نقاط)', en: '3×3 Boxes (4×4 Dots)' } },
        { value: 4, label: { ar: '4×4 مربعات (5×5 نقاط)', en: '4×4 Boxes (5×5 Dots)' } },
        { value: 5, label: { ar: '5×5 مربعات (6×6 نقاط)', en: '5×5 Boxes (6×6 Dots)' } },
        { value: 6, label: { ar: '6×6 مربعات (7×7 نقاط)', en: '6×6 Boxes (7×7 Dots)' } },
      ],
    },
    {
      key: 'extraTurnOnBox',
      type: 'boolean',
      label: { ar: 'دور إضافي عند تسكير مربع', en: 'Extra turn on closing a box' },
      description: {
        ar: 'اللاعب الذي يكمل الضلع الرابع لمربع يحصل على دور آخر مباشرة',
        en: 'Player who completes the 4th side of a square gets another turn immediately',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: true,
    },
    {
      key: 'confirmLineTap',
      type: 'boolean',
      label: { ar: 'تأكيد قبل رسم الخط', en: 'Confirm before drawing line' },
      description: {
        ar: 'معاينة الخط ثم الضغط للتأكيد (مفيد لشاشات الجوال)',
        en: 'Preview a line first and tap to confirm (helpful on mobile)',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: false,
    },
    {
      key: 'turnTimerSeconds',
      type: 'select',
      label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
      description: {
        ar: 'عند انتهاء الوقت يُرسم خط عشوائي تلقائياً حتى يستمر اللعب',
        en: 'When time runs out, a random available line is drawn automatically',
      },
      category: { ar: 'الجلسة والمؤقت', en: 'Session & Timer' },
      defaultValue: 30,
      options: [
        { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
        { value: 15, label: { ar: '15 ثانية', en: '15s' } },
        { value: 30, label: { ar: '30 ثانية', en: '30s' } },
        { value: 45, label: { ar: '45 ثانية', en: '45s' } },
        { value: 60, label: { ar: '60 ثانية', en: '60s' } },
      ],
    },
    {
      key: 'allowUndo',
      type: 'boolean',
      label: { ar: 'السماح بالتراجع (Undo)', en: 'Allow Undo' },
      description: {
        ar: 'إمكانية طلب التراجع عن آخر حركة بموافقة اللاعبين',
        en: 'Allow requesting an undo of the last move with player approval',
      },
      category: { ar: 'الجلسة والمؤقت', en: 'Session & Timer' },
      defaultValue: true,
    },
  ],

  presets: [
    {
      id: 'classic_3x3',
      label: { ar: 'كلاسيك 3×3', en: 'Classic 3×3' },
      description: {
        ar: 'نفس اللوحة الكلاسيكية (3×3 مربعات) مع دور إضافي ومؤقت 30 ثانية',
        en: 'Classic 3×3 squares with bonus turn and 30s timer',
      },
      values: {
        gridSize: 3,
        extraTurnOnBox: true,
        turnTimerSeconds: 30,
        allowUndo: true,
        confirmLineTap: false,
      },
    },
    {
      id: 'medium_4x4',
      label: { ar: 'جلسة متوسطة 4×4', en: 'Medium 4×4' },
      description: {
        ar: '16 مربعاً — جولة متوازنة للثنائي أو الفرق',
        en: '16 squares — balanced round for duels or teams',
      },
      values: {
        gridSize: 4,
        extraTurnOnBox: true,
        turnTimerSeconds: 30,
        allowUndo: true,
        confirmLineTap: false,
      },
    },
    {
      id: 'big_6x6',
      label: { ar: 'تحدي كبير 6×6', en: 'Big Challenge 6×6' },
      description: {
        ar: '36 مربعاً — تخطيط وسلاسل طويلة لـ 3 أو 4 لاعبين',
        en: '36 squares — deep chains for 3–4 players',
      },
      values: {
        gridSize: 6,
        extraTurnOnBox: true,
        turnTimerSeconds: 45,
        allowUndo: true,
        confirmLineTap: false,
      },
    },
  ],

  getDefaultRules: getDefaultLinesAndBoxesRules,
  normalizeRules: normalizeLinesAndBoxesRules,
  createInitialState: createLinesAndBoxesInitialState,
  applyAction: applyLinesAndBoxesAction,

  sanitizeStateForPlayer(state) {
    // Public board: no hidden information
    return state;
  },

  getCurrentTurnPlayerId(state) {
    if (state.phase === 'finished') return null;
    return state.players[state.currentTurnSeat]?.id ?? null;
  },

  getTurnTimerSeconds(rules) {
    return rules.turnTimerSeconds ?? 0;
  },

  onTurnTimeout: handleLinesAndBoxesTimeout,

  getMatchSummary(state) {
    if (state.phase !== 'finished') return null;
    const winnerPlayerIds = state.winnerSeats
      .map((s) => state.players[s]?.id)
      .filter((id): id is string => Boolean(id));
    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = p.score;
      playerBurns[p.id] = 0;
    }
    return {
      winnerPlayerIds,
      winnerTeamIndex: state.winnerTeamIndex,
      playerKills,
      playerBurns,
    };
  },
};
