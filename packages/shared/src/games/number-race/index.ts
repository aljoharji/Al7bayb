import type { GamePlugin } from '../../types/game-plugin.js';
import {
  NUMBER_RACE_MODES,
  applyNumberRaceAction,
  createNumberRaceInitialState,
  getDefaultNumberRaceRules,
  normalizeNumberRaceRules,
} from './engine.js';
import type { NumberRaceAction, NumberRaceRules, NumberRaceState } from './types.js';

export * from './types.js';
export {
  NUMBER_RACE_COUNTDOWN_MS,
  NUMBER_RACE_FREEZE_MS,
  NUMBER_RACE_GRID_COLS,
  NUMBER_RACE_GRID_ROWS,
  NUMBER_RACE_INK_COLORS,
  NUMBER_RACE_MODES,
  NUMBER_RACE_TOTAL_CELLS,
  applyNumberRaceAction,
  buildNumberBoard,
  createNumberRaceInitialState,
  getDefaultNumberRaceRules,
  normalizeNumberRaceRules,
  resolveMaxNumber,
} from './engine.js';

export const NumberRacePlugin: GamePlugin<NumberRaceState, NumberRaceAction, NumberRaceRules> = {
  meta: {
    id: 'number-race',
    status: 'playable',
    title: { ar: 'سباق الملاحظة', en: 'Number Race' },
    subtitle: {
      ar: 'ابحث عن الرقم قبل أن يملأ خصمك شبكة الـ X!',
      en: 'Find the number before your opponent fills their X-grid!',
    },
    description: {
      ar: 'لعبة الورق والقلم الحماسية لشخصين: يختار المنافس رقماً من اللوحة المبعثرة، ثم ينطلق السباق المتزامن! الباحث يفتش عن الرقم بينما المنافس يملأ شبكته (10×6) بعلامات X صفاً بصف، وتتبادلان الأدوار فور إيجاد الرقم.',
      en: 'Classic pen-and-paper 2-player speed duel: the opponent picks a number on the scattered board, then both race simultaneously! One searches for the number while the other fills a 10×6 X-grid row by row — roles swap the instant the number is found.',
    },
    minPlayers: 2,
    maxPlayers: 2,
    estimatedMinutes: '2–5',
    accentToken: 'ochre',
    iconKey: 'number-race',
    tags: [
      { ar: 'لاعبان', en: '2 Players' },
      { ar: 'ورق وقلم', en: 'Pen & Paper' },
      { ar: 'سرعة وتركيز', en: 'Speed & Focus' },
    ],
  },

  modes: NUMBER_RACE_MODES,
  defaultModeId: '1v1',

  rulesSchema: [
    {
      key: 'maxNumberPreset',
      type: 'select',
      label: { ar: 'نطاق الأرقام', en: 'Number Range' },
      description: {
        ar: 'اختر نطاق الأرقام المبعثرة (1–25 افتراضي، أو 1–50، 1–100، أو رقم مخصص)',
        en: 'Choose the scattered numbers range (1–25 default, 1–50, 1–100, or custom)',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: '25',
      options: [
        { value: '25', label: { ar: '1 إلى 25 (افتراضي)', en: '1 to 25 (Default)' } },
        { value: '50', label: { ar: '1 إلى 50', en: '1 to 50' } },
        { value: '100', label: { ar: '1 إلى 100', en: '1 to 100' } },
        { value: 'custom', label: { ar: 'رقم مخصص', en: 'Custom Max Number' } },
      ],
    },
    {
      key: 'customMaxNumber',
      type: 'number',
      label: { ar: 'الحد الأقصى المخصص', en: 'Custom Max Number' },
      description: {
        ar: 'يُستخدم عند اختيار "رقم مخصص" (من 10 إلى 150)',
        en: 'Used when "Custom Max Number" is selected (10 to 150)',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: 25,
      min: 10,
      max: 150,
      visibleWhen: { key: 'maxNumberPreset', value: 'custom' },
    },
    {
      key: 'rotateNumbers',
      type: 'boolean',
      label: { ar: 'تدوير الأرقام عشوائياً', en: 'Random Number Rotation' },
      description: {
        ar: 'تدوير بعض الأرقام بزاوية 90°/180° مثل لعبة الورق والقلم الحقيقية',
        en: 'Rotate some numbers 90°/180° like the real pen-and-paper game',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: true,
    },
    {
      key: 'reshuffleEachTurn',
      type: 'boolean',
      label: { ar: 'إعادة خلط اللوحة كل دور', en: 'Reshuffle Every Turn' },
      description: {
        ar: 'إعادة توزيع أماكن الأرقام عشوائياً عند كل تبديل دور',
        en: 'Randomize number positions on every role swap',
      },
      category: { ar: 'قوانين السباق', en: 'Race Rules' },
      defaultValue: false,
    },
    {
      key: 'wrongTapFreeze',
      type: 'boolean',
      label: { ar: 'تجميد عند الخطأ (0.8 ثانية)', en: 'Wrong Tap Freeze (0.8s)' },
      description: {
        ar: 'تجميد مؤقت للباحث عند الضغط على رقم خاطئ لمنع الضغط العشوائي',
        en: 'Briefly freeze the seeker on a wrong tap to prevent random spamming',
      },
      category: { ar: 'قوانين السباق', en: 'Race Rules' },
      defaultValue: true,
    },
  ],

  presets: [
    {
      id: 'classic_25',
      label: { ar: 'كلاسيكي 1–25', en: 'Classic 1–25' },
      description: {
        ar: 'الأرقام من 1 إلى 25 مع تدوير ورقي وعقوبة خطأ',
        en: 'Numbers 1–25 with paper rotation and wrong-tap freeze',
      },
      values: {
        maxNumberPreset: '25',
        customMaxNumber: 25,
        rotateNumbers: true,
        reshuffleEachTurn: false,
        wrongTapFreeze: true,
      },
    },
    {
      id: 'pro_100',
      label: { ar: 'تحدي 1–100', en: 'Challenge 1–100' },
      description: {
        ar: 'نطاق واسع من 1 إلى 100 مثل نسخة الورقة الكبيرة',
        en: 'Full 1–100 board like the viral pen-and-paper challenge',
      },
      values: {
        maxNumberPreset: '100',
        customMaxNumber: 100,
        rotateNumbers: true,
        reshuffleEachTurn: false,
        wrongTapFreeze: true,
      },
    },
    {
      id: 'chaos_shuffle',
      label: { ar: 'خلط مستمر', en: 'Chaos Reshuffle' },
      description: {
        ar: 'الأرقام من 1 إلى 50 مع إعادة خلط اللوحة كل تبديل دور',
        en: 'Numbers 1–50 with a fresh board shuffle after every swap',
      },
      values: {
        maxNumberPreset: '50',
        customMaxNumber: 50,
        rotateNumbers: true,
        reshuffleEachTurn: true,
        wrongTapFreeze: true,
      },
    },
  ],

  getDefaultRules: getDefaultNumberRaceRules,
  normalizeRules: normalizeNumberRaceRules,
  createInitialState: createNumberRaceInitialState,
  applyAction: applyNumberRaceAction,

  sanitizeStateForPlayer(state) {
    return state;
  },

  // Simultaneous real-time game: any player can act depending on their role
  getCurrentTurnPlayerId() {
    return null;
  },

  getTurnTimerSeconds() {
    return 0;
  },

  getMatchSummary(state) {
    if (state.phase !== 'finished') return null;
    const winnerPlayerIds = state.winnerSeats
      .map((seat) => state.players.find((p) => p.seatIndex === seat)?.id)
      .filter((id): id is string => Boolean(id));

    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = p.xCount;
      playerBurns[p.id] = p.numbersFound;
    }

    return {
      winnerPlayerIds,
      winnerTeamIndex: state.winnerTeamIndex,
      playerKills,
      playerBurns,
    };
  },
};
