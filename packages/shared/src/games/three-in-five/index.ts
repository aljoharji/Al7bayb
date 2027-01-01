import type { GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyThreeInFiveAction,
  createInitialThreeInFiveState,
  DEFAULT_THREE_IN_FIVE_RULES,
  getThreeInFiveMatchSummary,
  getThreeInFiveTurnTimerSeconds,
  normalizeThreeInFiveRules,
  sanitizeThreeInFiveState,
  THREE_IN_FIVE_MODES,
} from './engine.js';
import type { ThreeInFiveAction, ThreeInFiveRules, ThreeInFiveState } from './types.js';

export * from './types.js';
export * from './questions.js';
export * from './engine.js';

export const THREE_IN_FIVE_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'customOnly',
    type: 'boolean',
    label: { ar: 'التحديات المخصصة فقط', en: 'Custom Challenges Only' },
    description: {
      ar: 'اللعب فقط بالتحديات التي أضفتها بنفسك (يتطلب وجود تحدٍ مخصص واحد على الأقل)',
      en: 'Play exclusively with your own custom challenges',
    },
    category: { ar: 'التحديات المخصصة', en: 'Custom Challenges' },
    defaultValue: false,
  },
  {
    key: 'cat_animals',
    type: 'boolean',
    label: { ar: 'الحيوانات والطبيعة', en: 'Animals & Nature' },
    description: { ar: 'تحديات عن الحيوانات والطيور والبحار', en: 'Animals, birds & sea life' },
    category: { ar: 'تصنيفات التحديات', en: 'Challenge Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_food',
    type: 'boolean',
    label: { ar: 'الطعام والمشروبات', en: 'Food & Drink' },
    description: { ar: 'أكلات، فواكه، حلويات ومشروبات', en: 'Dishes, fruits, desserts & drinks' },
    category: { ar: 'تصنيفات التحديات', en: 'Challenge Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_places',
    type: 'boolean',
    label: { ar: 'الأماكن والدول', en: 'Places & Countries' },
    description: { ar: 'دول، مدن، معالم وأماكن عامة', en: 'Countries, cities & landmarks' },
    category: { ar: 'تصنيفات التحديات', en: 'Challenge Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_sports',
    type: 'boolean',
    label: { ar: 'الرياضة', en: 'Sports' },
    description: { ar: 'رياضات، أندية، لاعبين وبطولات', en: 'Sports, clubs, players & tournaments' },
    category: { ar: 'تصنيفات التحديات', en: 'Challenge Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_tech',
    type: 'boolean',
    label: { ar: 'التقنية والأجهزة', en: 'Tech & Gadgets' },
    description: { ar: 'تطبيقات، شركات، أجهزة وإنترنت', en: 'Apps, brands, gadgets & internet' },
    category: { ar: 'تصنيفات التحديات', en: 'Challenge Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_jobs',
    type: 'boolean',
    label: { ar: 'المهن والأدوات', en: 'Jobs & Tools' },
    description: { ar: 'وظائف، حرف وأدوات العمل', en: 'Professions, crafts & tools' },
    category: { ar: 'تصنيفات التحديات', en: 'Challenge Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_colors',
    type: 'boolean',
    label: { ar: 'الألوان والأشكال', en: 'Colors & Shapes' },
    description: { ar: 'أشياء بألوان ودرجات محددة', en: 'Items by color & shades' },
    category: { ar: 'تصنيفات التحديات', en: 'Challenge Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_entertainment',
    type: 'boolean',
    label: { ar: 'الترفيه والفنون', en: 'Entertainment' },
    description: { ar: 'أفلام، مسلسلات، أنمي وألعاب', en: 'Movies, series, anime & games' },
    category: { ar: 'تصنيفات التحديات', en: 'Challenge Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_daily',
    type: 'boolean',
    label: { ar: 'الحياة اليومية', en: 'Daily Life' },
    description: { ar: 'أغراض البيت، المدرسة، السفر واليوميات', en: 'Home, school, travel & everyday items' },
    category: { ar: 'تصنيفات التحديات', en: 'Challenge Categories' },
    defaultValue: true,
  },
];

export const THREE_IN_FIVE_PRESETS: RulePreset[] = [
  {
    id: 'all_categories',
    label: { ar: 'كل الفئات (متنوع)', en: 'All Categories' },
    description: {
      ar: 'تفعيل جميع الفئات الـ 9 لتحديات متنوعة ومفاجئة',
      en: 'Enable all 9 categories for maximum variety',
    },
    values: {
      customOnly: false,
      cat_animals: true,
      cat_food: true,
      cat_places: true,
      cat_sports: true,
      cat_tech: true,
      cat_jobs: true,
      cat_colors: true,
      cat_entertainment: true,
      cat_daily: true,
    },
  },
  {
    id: 'light_family',
    label: { ar: 'جلسة عائلية خفيفة', en: 'Family Friendly' },
    description: {
      ar: 'التركيز على الحيوانات والطعام والألوان والحياة اليومية',
      en: 'Focus on animals, food, colors, and daily life',
    },
    values: {
      customOnly: false,
      cat_animals: true,
      cat_food: true,
      cat_places: true,
      cat_sports: false,
      cat_tech: false,
      cat_jobs: false,
      cat_colors: true,
      cat_entertainment: true,
      cat_daily: true,
    },
  },
];

export const ThreeInFivePlugin: GamePlugin<
  ThreeInFiveState,
  ThreeInFiveAction,
  ThreeInFiveRules
> = {
  meta: {
    id: 'three-in-five',
    status: 'playable',
    title: { ar: '3 في 5', en: '3 in 5' },
    subtitle: {
      ar: 'سمّ 3 أشياء خلال 5 ثوانٍ.. أو تخرج من اللعبة!',
      en: 'Name 3 things in 5 seconds — or get eliminated!',
    },
    description: {
      ar: 'لعبة إقصاء جماعية تعتمد على السرعة والبديهة: في كل دور يُطلب من اللاعب تسمية 3 أشياء تنتمي لفئة معينة خلال 5 ثوانٍ فقط. من ينجح ينجو ويستمر، ومن يفشل يخرج حتى يتبقى فائز واحد!',
      en: 'Fast-paced party elimination game: name 3 items in a category within 5 seconds! Succeed to survive, fail and you are out until one winner remains.',
    },
    minPlayers: 2,
    maxPlayers: 8,
    estimatedMinutes: '5–10',
    accentToken: 'gold',
    iconKey: 'three-in-five',
    tags: [
      { ar: '2 – 8 لاعبين', en: '2–8 Players' },
      { ar: 'سرعة وإقصاء', en: 'Speed & Elimination' },
      { ar: '525+ تحدٍ عربي', en: '525+ Arabic Challenges' },
    ],
  },
  modes: THREE_IN_FIVE_MODES,
  defaultModeId: '4p_ffa',
  rulesSchema: THREE_IN_FIVE_RULES_SCHEMA,
  presets: THREE_IN_FIVE_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_THREE_IN_FIVE_RULES }),
  normalizeRules: normalizeThreeInFiveRules,
  createInitialState: createInitialThreeInFiveState,
  applyAction: applyThreeInFiveAction,
  sanitizeStateForPlayer: sanitizeThreeInFiveState,
  getCurrentTurnPlayerId: (state) => state.activePlayerId || state.players[0]?.id || null,
  getTurnTimerSeconds: getThreeInFiveTurnTimerSeconds,
  getMatchSummary: getThreeInFiveMatchSummary,
};
