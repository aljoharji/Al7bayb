import type { GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyThirtySecondsAction,
  createInitialThirtySecondsState,
  DEFAULT_THIRTY_SECONDS_RULES,
  getThirtySecondsMatchSummary,
  getThirtySecondsTurnTimerSeconds,
  normalizeThirtySecondsRules,
  resolveThirtySecondsTimeout,
  sanitizeThirtySecondsState,
  THIRTY_SECONDS_MODES,
} from './engine.js';
import type { ThirtySecondsAction, ThirtySecondsRules, ThirtySecondsState } from './types.js';

export * from './types.js';
export * from './questions.js';
export * from './engine.js';

export const THIRTY_SECONDS_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'roundCount',
    type: 'select',
    label: { ar: 'عدد الجولات', en: 'Number of Rounds' },
    description: {
      ar: 'إجمالي جولات التحدي في المباراة',
      en: 'Total challenge rounds in the match',
    },
    category: { ar: 'إعدادات المباراة', en: 'Match Settings' },
    defaultValue: 7,
    options: [
      { value: 5, label: { ar: '5 جولات (سريعة)', en: '5 Rounds (Quick)' } },
      { value: 7, label: { ar: '7 جولات (قياسية)', en: '7 Rounds (Standard)' } },
      { value: 10, label: { ar: '10 جولات (حماسية)', en: '10 Rounds (Extended)' } },
      { value: 15, label: { ar: '15 جولة (ماراثون)', en: '15 Rounds (Marathon)' } },
    ],
  },
  {
    key: 'challengeSeconds',
    type: 'select',
    label: { ar: 'مدة التحدي', en: 'Challenge Timer' },
    description: {
      ar: 'الوقت المتاح للمُنفِّذ لتعداد الإجابات',
      en: 'Seconds allowed for the bidder to name items',
    },
    category: { ar: 'إعدادات المباراة', en: 'Match Settings' },
    defaultValue: 30,
    options: [
      { value: 20, label: { ar: '20 ثانية (نار)', en: '20s (Blitz)' } },
      { value: 30, label: { ar: '30 ثانية (قياسي)', en: '30s (Classic)' } },
      { value: 45, label: { ar: '45 ثانية (مريح)', en: '45s (Relaxed)' } },
    ],
  },
  {
    key: 'biddingSeconds',
    type: 'select',
    label: { ar: 'مؤقت المزايدة', en: 'Bidding Timer' },
    description: {
      ar: 'المدة الاختيارية للمزايدة قبل التثبيت أو تخطي السؤال',
      en: 'Optional timer for the bidding phase before starting or skipping',
    },
    category: { ar: 'إعدادات المباراة', en: 'Match Settings' },
    defaultValue: 15,
    options: [
      { value: 10, label: { ar: '10 ثوانٍ (سريع)', en: '10s (Fast)' } },
      { value: 15, label: { ar: '15 ثانية (قياسي)', en: '15s (Standard)' } },
      { value: 20, label: { ar: '20 ثانية', en: '20s' } },
      { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
    ],
  },
  {
    key: 'ffaFailRule',
    type: 'select',
    label: { ar: 'نقاط الإخفاق (في اللعب الفردي +3)', en: 'Fail Scoring (3+ Players FFA)' },
    description: {
      ar: 'كيف تُحتسب النقاط عند فشل المُنفِّذ في اللعب الفردي (في 1 ضد 1 أو فريقين تذهب للخصم تلقائياً)',
      en: 'How points are awarded if the bidder fails in 3+ FFA',
    },
    category: { ar: 'إعدادات المباراة', en: 'Match Settings' },
    defaultValue: 'host_picks_challenger',
    options: [
      {
        value: 'host_picks_challenger',
        label: { ar: 'القائد يختار المُتحدّي ليأخذ النقاط', en: 'Host picks Challenger to earn points' },
      },
      {
        value: 'others_get_one',
        label: { ar: 'كل اللاعبين الآخرين يأخذون نقطة', en: 'All other players get 1 point' },
      },
      {
        value: 'no_points',
        label: { ar: 'لا أحد يأخذ نقاطاً عند الإخفاق', en: 'Nobody scores on failure' },
      },
    ],
  },
  {
    key: 'cat_geography',
    type: 'boolean',
    label: { ar: 'الجغرافيا والدول', en: 'Geography' },
    description: { ar: 'دول، عواصم، مدن ومعالم', en: 'Countries, capitals, cities & landmarks' },
    category: { ar: 'تصنيفات الأسئلة', en: 'Question Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_sports',
    type: 'boolean',
    label: { ar: 'الرياضة وكرة القدم', en: 'Sports & Football' },
    description: { ar: 'لاعبون، أندية، بطولات ورياضات', en: 'Players, clubs, tournaments & sports' },
    category: { ar: 'تصنيفات الأسئلة', en: 'Question Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_food',
    type: 'boolean',
    label: { ar: 'الطعام والمشروبات', en: 'Food & Drink' },
    description: { ar: 'أكلات شعبية، فواكه، حلويات ومشروبات', en: 'Dishes, fruits, desserts & drinks' },
    category: { ar: 'تصنيفات الأسئلة', en: 'Question Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_history',
    type: 'boolean',
    label: { ar: 'التاريخ والحضارات', en: 'History' },
    description: { ar: 'شخصيات تاريخية، معارك وحضارات', en: 'Historical figures, battles & empires' },
    category: { ar: 'تصنيفات الأسئلة', en: 'Question Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_culture',
    type: 'boolean',
    label: { ar: 'الثقافة العامة والأدب', en: 'General Culture' },
    description: { ar: 'شعر، لغات، عملات ومعلومات عامة', en: 'Literature, languages, currencies & trivia' },
    category: { ar: 'تصنيفات الأسئلة', en: 'Question Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_science',
    type: 'boolean',
    label: { ar: 'العلوم والطبيعة', en: 'Science & Nature' },
    description: { ar: 'حيوانات، فضاء، جسم الإنسان وعناصر', en: 'Animals, space, human body & elements' },
    category: { ar: 'تصنيفات الأسئلة', en: 'Question Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_daily',
    type: 'boolean',
    label: { ar: 'الحياة اليومية', en: 'Everyday Life' },
    description: { ar: 'أغراض المنزل، سيارات، تطبيقات ومهن', en: 'Household items, cars, apps & daily objects' },
    category: { ar: 'تصنيفات الأسئلة', en: 'Question Categories' },
    defaultValue: true,
  },
  {
    key: 'cat_entertainment',
    type: 'boolean',
    label: { ar: 'الترفيه والفنون', en: 'Entertainment' },
    description: { ar: 'أفلام، مسلسلات، أنمي وألعاب فيديو', en: 'Movies, series, anime & video games' },
    category: { ar: 'تصنيفات الأسئلة', en: 'Question Categories' },
    defaultValue: true,
  },
];

export const THIRTY_SECONDS_PRESETS: RulePreset[] = [
  {
    id: 'classic_30s',
    label: { ar: 'الوضع القياسي (30 ثانية)', en: 'Classic 30s' },
    description: {
      ar: '7 جولات، مؤقت تحدي 30 ثانية، ومؤقت مزايدة 15 ثانية',
      en: '7 rounds, 30s challenge timer, 15s bidding timer',
    },
    values: {
      roundCount: 7,
      challengeSeconds: 30,
      biddingSeconds: 15,
      ffaFailRule: 'host_picks_challenger',
    },
  },
  {
    id: 'blitz_20s',
    label: { ar: 'تحدي سريع (20 ثانية)', en: 'Blitz 20s' },
    description: {
      ar: '5 جولات سريعة مع مؤقت 20 ثانية للتحدي و10 ثوانٍ للمزايدة',
      en: '5 fast rounds with 20s challenge and 10s bidding',
    },
    values: {
      roundCount: 5,
      challengeSeconds: 20,
      biddingSeconds: 10,
      ffaFailRule: 'others_get_one',
    },
  },
  {
    id: 'majlis_relaxed',
    label: { ar: 'جلسة حبايب مفتوحة', en: 'Relaxed Majlis' },
    description: {
      ar: '10 جولات، مزايدة بدون مؤقت، وتحدي 30 ثانية',
      en: '10 rounds, untimed bidding, 30s challenge',
    },
    values: {
      roundCount: 10,
      challengeSeconds: 30,
      biddingSeconds: 0,
      ffaFailRule: 'host_picks_challenger',
    },
  },
];

export const ThirtySecondsPlugin: GamePlugin<
  ThirtySecondsState,
  ThirtySecondsAction,
  ThirtySecondsRules
> = {
  meta: {
    id: 'thirty-seconds',
    status: 'playable',
    title: { ar: '30 ثانية', en: '30 Seconds' },
    subtitle: {
      ar: 'زايد على الرقم.. وأثبت كلامك قبل انتهاء الـ 30 ثانية!',
      en: 'Bid how many you can name — then prove it in 30 seconds!',
    },
    description: {
      ar: 'لعبة تحدي ومزايدة سريعة: يتزايد اللاعبون أو الفريقان على عدد الإجابات الممكن تعدادها في 30 ثانية، ثم يُجبر صاحب أعلى رقم على إثبات كلامه قبل أن يصفر العداد!',
      en: 'Fast-paced bidding & naming challenge: bid how many items you can list in 30 seconds, then beat the clock!',
    },
    minPlayers: 2,
    maxPlayers: 8,
    estimatedMinutes: '10–15',
    accentToken: 'cobalt',
    iconKey: 'thirty-seconds',
    tags: [
      { ar: '2 – 8 لاعبين', en: '2–8 Players' },
      { ar: 'مزايدة وتحدي', en: 'Bidding & Speed' },
      { ar: '240 سؤال عربي', en: '240 Arabic Prompts' },
    ],
  },
  modes: THIRTY_SECONDS_MODES,
  defaultModeId: '2p_ffa',
  rulesSchema: THIRTY_SECONDS_RULES_SCHEMA,
  presets: THIRTY_SECONDS_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_THIRTY_SECONDS_RULES }),
  normalizeRules: normalizeThirtySecondsRules,
  createInitialState: createInitialThirtySecondsState,
  applyAction: applyThirtySecondsAction,
  sanitizeStateForPlayer: sanitizeThirtySecondsState,
  getCurrentTurnPlayerId: (state) => {
    if (state.phase === 'challenge' && state.executorId) return state.executorId;
    return state.players[0]?.id ?? null;
  },
  getTurnTimerSeconds: getThirtySecondsTurnTimerSeconds,
  onTurnTimeout: resolveThirtySecondsTimeout,
  getMatchSummary: getThirtySecondsMatchSummary,
};
