import type {
  GameModeOption,
  GamePlugin,
  RuleFieldSchema,
  RulePreset,
} from '../../types/game-plugin.js';
import {
  applySpyfallAction,
  createInitialSpyfallState,
  DEFAULT_SPYFALL_RULES,
  getSpyfallCurrentTurnPlayerId,
  getSpyfallMatchSummary,
  normalizeSpyfallRules,
  sanitizeSpyfallState,
} from './engine.js';
import type { SpyfallAction, SpyfallRules, SpyfallState } from './types.js';

export * from './types.js';
export * from './words.js';
export * from './engine.js';

export const SPYFALL_MODES: GameModeOption[] = [3, 4, 5, 6, 7, 8, 9, 10].map((count) => ({
  id: `${count}p_imposter`,
  label: {
    ar: `${count} لاعبين`,
    en: `${count} Players`,
  },
  description: {
    ar:
      count >= 6
        ? `${count} لاعبين — يدعم جاسوساً واحداً أو جاسوسين`
        : `${count} لاعبين — جلسة استنتاج وأسئلة سريعة`,
    en:
      count >= 6
        ? `${count} players — supports 1 or 2 imposters`
        : `${count} players — fast social deduction`,
  },
  playerCount: count,
  teamCount: 0,
  seatTeams: Array.from({ length: count }, (_, i) => i),
}));

export const SPYFALL_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'category',
    type: 'select',
    label: { ar: 'الفئة المختارة', en: 'Category' },
    description: {
      ar: 'اختر فئة الكلمات أو الأماكن السرية (أو كل الفئات عشوائياً)',
      en: 'Choose the secret word/location category',
    },
    category: { ar: 'إعدادات الجولة', en: 'Round Settings' },
    defaultValue: 'all',
    options: [
      { value: 'all', label: { ar: 'كل الفئات (عشوائي)', en: 'All Categories (Random)' } },
      { value: 'places', label: { ar: 'أماكن', en: 'Places' } },
      { value: 'jobs', label: { ar: 'مهن ووظائف', en: 'Professions' } },
      { value: 'food', label: { ar: 'أطعمة ومشروبات', en: 'Food & Drinks' } },
      { value: 'movies', label: { ar: 'أفلام ومسلسلات', en: 'Movies & Series' } },
      { value: 'animals', label: { ar: 'حيوانات', en: 'Animals' } },
      { value: 'countries', label: { ar: 'دول ومدن', en: 'Countries & Cities' } },
      { value: 'sports', label: { ar: 'رياضة', en: 'Sports' } },
      { value: 'general', label: { ar: 'كلمات عامة', en: 'General Words' } },
    ],
  },
  {
    key: 'imposterCount',
    type: 'select',
    label: { ar: 'عدد الجواسيس', en: 'Number of Imposters' },
    description: {
      ar: 'تلقائي (1 لـ 3–5 لاعبين، 2 لـ 6–10 لاعبين) أو حدد يدوياً',
      en: 'Auto (1 for 3–5 players, 2 for 6–10) or fixed count',
    },
    category: { ar: 'إعدادات الجولة', en: 'Round Settings' },
    defaultValue: 'auto',
    options: [
      { value: 'auto', label: { ar: 'تلقائي حسب العدد', en: 'Auto by Player Count' } },
      { value: '1', label: { ar: 'جاسوس واحد (1)', en: '1 Imposter' } },
      { value: '2', label: { ar: 'جاسوسان (2)', en: '2 Imposters' } },
    ],
  },
  {
    key: 'roundMinutes',
    type: 'select',
    label: { ar: 'مدة النقاش', en: 'Discussion Timer' },
    description: {
      ar: 'المدة الزمنية لمرحلة الأسئلة والنقاش قبل التصويت',
      en: 'Duration of the Q&A discussion phase',
    },
    category: { ar: 'إعدادات الجولة', en: 'Round Settings' },
    defaultValue: '5',
    options: [
      { value: '3', label: { ar: '3 دقائق (سريع)', en: '3 Minutes (Fast)' } },
      { value: '5', label: { ar: '5 دقائق (متوازن)', en: '5 Minutes (Standard)' } },
      { value: '8', label: { ar: '8 دقائق (موسّع)', en: '8 Minutes (Extended)' } },
      { value: '10', label: { ar: '10 دقائق (مطوّل)', en: '10 Minutes (Long)' } },
    ],
  },
  {
    key: 'guessMode',
    type: 'select',
    label: { ar: 'طريقة تخمين الجاسوس', en: 'Imposter Last-Chance Guess' },
    description: {
      ar: 'عند كشف الجاسوس: يختار من قائمة 8 كلمات من نفس الفئة أو يكتبها يدوياً',
      en: 'When caught, imposter picks from 8 choices or types manually',
    },
    category: { ar: 'قواعد اللعب', en: 'Gameplay Rules' },
    defaultValue: 'choices',
    options: [
      { value: 'choices', label: { ar: 'قائمة خيارات ذكية (8 كلمات)', en: 'Smart 8-Word Choices' } },
      { value: 'text', label: { ar: 'كتابة حرة يدوياً', en: 'Free-Text Input' } },
    ],
  },
  {
    key: 'showCategoryToImposter',
    type: 'boolean',
    label: { ar: 'إظهار اسم الفئة للجاسوس', en: 'Show Category to Imposter' },
    description: {
      ar: 'يرى الجاسوس اسم الفئة فقط دون الكلمة السرية (أطفئها لزيادة التحدي)',
      en: 'Imposter sees the category name only (disable for hard mode)',
    },
    category: { ar: 'قواعد اللعب', en: 'Gameplay Rules' },
    defaultValue: true,
  },
  {
    key: 'questionTurnTracker',
    type: 'boolean',
    label: { ar: 'مؤشر دور الأسئلة', en: 'Question Turn Tracker' },
    description: {
      ar: 'اقتراح من يسأل من أثناء النقاش لتنظيم الجلسة',
      en: 'Shows a helpful who-asks-whom indicator during discussion',
    },
    category: { ar: 'قواعد اللعب', en: 'Gameplay Rules' },
    defaultValue: true,
  },
  {
    key: 'onTimerExpire',
    type: 'select',
    label: { ar: 'عند انتهاء المؤقّت', en: 'When Timer Expires' },
    description: {
      ar: 'بدء التصويت الحاسم تلقائياً أو فوز الجاسوس مباشرة بانتهاء الوقت',
      en: 'Start final vote automatically or imposter wins immediately',
    },
    category: { ar: 'قواعد اللعب', en: 'Gameplay Rules' },
    defaultValue: 'start_voting',
    options: [
      { value: 'start_voting', label: { ar: 'بدء التصويت الحاسم', en: 'Start Final Vote' } },
      { value: 'imposter_wins', label: { ar: 'يفوز الجاسوس مباشرة', en: 'Imposter Wins Immediately' } },
    ],
  },
];

export const SPYFALL_PRESETS: RulePreset[] = [
  {
    id: 'classic',
    label: { ar: 'الجاسوس الكلاسيكية', en: 'Classic Imposter' },
    description: {
      ar: '5 دقائق، كل الفئات، قائمة خيارات للتخمين، وتصويت عند انتهاء الوقت',
      en: '5 min, all categories, 8-word choices, vote on timeout',
    },
    values: { ...DEFAULT_SPYFALL_RULES },
  },
  {
    id: 'quick',
    label: { ar: 'جولة سريعة', en: 'Quick Round' },
    description: {
      ar: '3 دقائق نقاش سريع مع جاسوس واحد وخيارات ذكية',
      en: '3 min fast discussion with 1 imposter',
    },
    values: {
      ...DEFAULT_SPYFALL_RULES,
      roundMinutes: '3',
      imposterCount: '1',
    },
  },
  {
    id: 'hardcore',
    label: { ar: 'تحدي المحترفين', en: 'Hardcore Mode' },
    description: {
      ar: 'إخفاء الفئة عن الجاسوس، كتابة حرة، وفوز الجاسوس إذا انتهى الوقت',
      en: 'Hide category from imposter, free-text guess, imposter wins on timeout',
    },
    values: {
      ...DEFAULT_SPYFALL_RULES,
      showCategoryToImposter: false,
      guessMode: 'text',
      onTimerExpire: 'imposter_wins',
      roundMinutes: '8',
    },
  },
];

export const SpyfallPlugin: GamePlugin<SpyfallState, SpyfallAction, SpyfallRules> = {
  meta: {
    id: 'spyfall',
    status: 'playable',
    title: { ar: 'الجاسوس', en: 'The Imposter' },
    subtitle: {
      ar: 'أسئلة ذكية وتصويت لكشف اللاعب المخفي',
      en: 'Social deduction, clever questions & voting',
    },
    description: {
      ar: 'الكل يعرف الكلمة أو المكان السري إلا الجاسوس! اسألوا بعض بذكاء دون كشف الكلمة، وصوّتوا لكشفه قبل أن يخمنها أو ينتهي الوقت.',
      en: 'Everyone knows the secret word or location except the Imposter! Ask clever indirect questions, vote to expose them, and watch out for their last-chance guess.',
    },
    minPlayers: 3,
    maxPlayers: 10,
    estimatedMinutes: '5–10',
    accentToken: 'clay',
    iconKey: 'spyfall',
    tags: [
      { ar: '3 – 10 لاعبين', en: '3–10 Players' },
      { ar: 'ذكاء واستنتاج', en: 'Social Deduction' },
      { ar: 'محلي وأونلاين', en: 'Local & Online' },
    ],
  },
  modes: SPYFALL_MODES,
  defaultModeId: '4p_imposter',
  rulesSchema: SPYFALL_RULES_SCHEMA,
  presets: SPYFALL_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_SPYFALL_RULES }),
  normalizeRules: normalizeSpyfallRules,
  createInitialState: createInitialSpyfallState,
  applyAction: applySpyfallAction,
  sanitizeStateForPlayer: sanitizeSpyfallState,
  getCurrentTurnPlayerId: getSpyfallCurrentTurnPlayerId,
  getTurnTimerSeconds: () => 0, // Managed by round discussionEndsAt timer
  getMatchSummary: getSpyfallMatchSummary,
};
