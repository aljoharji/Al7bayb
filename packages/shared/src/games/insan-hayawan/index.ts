import type { GameModeOption, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyInsanHayawanAction,
  createInitialInsanHayawanState,
  DEFAULT_INSAN_HAYAWAN_RULES,
  getInsanHayawanMatchSummary,
  normalizeInsanHayawanRules,
  resolveInsanHayawanTimeout,
  sanitizeInsanHayawanState,
} from './engine.js';
import type { InsanHayawanAction, InsanHayawanRules, InsanHayawanState } from './types.js';

export * from './types.js';
export * from './arabic.js';
export * from './engine.js';

export const INSAN_HAYAWAN_MODES: GameModeOption[] = [2, 3, 4, 5, 6, 7, 8, 9, 10].map((count) => ({
  id: `${count}p_ffa`,
  label: {
    ar: `${count} لاعبين`,
    en: `${count} Players`,
  },
  description: {
    ar: `${count} لاعبين — سباق سرعة ومعلومات باللغة العربية`,
    en: `${count} players — fast Arabic word & knowledge race`,
  },
  playerCount: count,
  teamCount: 0,
  seatTeams: Array.from({ length: count }, (_, i) => i),
}));

export const INSAN_HAYAWAN_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'roundCount',
    type: 'select',
    label: { ar: 'عدد الجولات', en: 'Number of Rounds' },
    description: { ar: 'إجمالي الجولات في المباراة', en: 'Total rounds in the match' },
    category: { ar: 'إعدادات الجولة', en: 'Match Settings' },
    defaultValue: '5',
    options: [
      { value: '5', label: { ar: '5 جولات (سريع)', en: '5 Rounds (Quick)' } },
      { value: '7', label: { ar: '7 جولات', en: '7 Rounds' } },
      { value: '10', label: { ar: '10 جولات (كلاسيكي)', en: '10 Rounds (Classic)' } },
      { value: '12', label: { ar: '12 جولة (مطوّل)', en: '12 Rounds (Extended)' } },
    ],
  },
  {
    key: 'roundDurationSeconds',
    type: 'select',
    label: { ar: 'مدة الجولة', en: 'Round Duration' },
    description: { ar: 'الوقت المتاح لكتابة الكلمات في كل جولة', en: 'Time limit per round' },
    category: { ar: 'إعدادات الجولة', en: 'Match Settings' },
    defaultValue: '60',
    options: [
      { value: '45', label: { ar: '45 ثانية', en: '45 Seconds' } },
      { value: '60', label: { ar: '60 ثانية', en: '60 Seconds' } },
      { value: '90', label: { ar: '90 ثانية', en: '90 Seconds' } },
      { value: '120', label: { ar: '120 ثانية', en: '120 Seconds' } },
    ],
  },
  {
    key: 'reviewMode',
    type: 'select',
    label: { ar: 'نظام المراجعة', en: 'Review Mode' },
    description: { ar: 'تصويت جماعي بين اللاعبين أو تحكيم المضيف فقط', en: 'Group voting or host-only judging' },
    category: { ar: 'المراجعة والنقاط', en: 'Review & Scoring' },
    defaultValue: 'vote',
    options: [
      { value: 'vote', label: { ar: 'تصويت جماعي (مع حسم المضيف)', en: 'Group Vote (+ Host Override)' } },
      { value: 'host', label: { ar: 'تحكيم المضيف فقط', en: 'Host Judging Only' } },
    ],
  },
  {
    key: 'excludeRareLetters',
    type: 'boolean',
    label: { ar: 'استبعاد الحروف الصعبة (ذ، ض، ظ، غ)', en: 'Exclude Rare Letters (ذ، ض، ظ، غ)' },
    description: { ar: 'استبعاد الحروف قليلة الكلمات لتسريع اللعب', en: 'Exclude rare Arabic letters for smoother rounds' },
    category: { ar: 'الحروف والتساهل', en: 'Letters & Leniency' },
    defaultValue: true,
  },
  {
    key: 'excludeUsedLetters',
    type: 'boolean',
    label: { ar: 'عدم تكرار الحروف المستخدمة', en: 'Avoid Repeating Used Letters' },
    description: { ar: 'استبعاد الحروف التي تم لعبها مسبقاً في نفس المباراة', en: 'Exclude letters already played in this match' },
    category: { ar: 'الحروف والتساهل', en: 'Letters & Leniency' },
    defaultValue: true,
  },
  {
    key: 'lenientHamza',
    type: 'boolean',
    label: { ar: 'تساهل الهمزات (أ/إ/آ = ا، ى = ي، ة = هـ)', en: 'Lenient Hamza & Alef (أ/إ/آ)' },
    description: { ar: 'اعتبار أشكال الألف والياء والتاء المربوطة متكافئة', en: 'Treat Hamza variants and ى/ي, ة/ه as equivalent' },
    category: { ar: 'الحروف والتساهل', en: 'Letters & Leniency' },
    defaultValue: true,
  },
  {
    key: 'ignoreAlPrefix',
    type: 'boolean',
    label: { ar: 'تجاهل (الـ) التعريف', en: 'Ignore "Al-" Prefix' },
    description: { ar: 'التحقق من الحرف الأول والتكرار بعد إزالة (الـ) التعريف', en: 'Strip leading الـ when checking starting letter and duplicates' },
    category: { ar: 'الحروف والتساهل', en: 'Letters & Leniency' },
    defaultValue: true,
  },
  {
    key: 'includeProfession',
    type: 'boolean',
    label: { ar: 'فئة إضافية: مهنة', en: 'Extra Category: Profession' },
    description: { ar: 'إضافة خانة (مهنة) بجانب الفئات الأساسية الخمس', en: 'Add Profession alongside the 5 core categories' },
    category: { ar: 'الفئات الإضافية', en: 'Extra Categories' },
    defaultValue: false,
  },
  {
    key: 'includeFood',
    type: 'boolean',
    label: { ar: 'فئة إضافية: أكلة', en: 'Extra Category: Food' },
    description: { ar: 'إضافة خانة (أكلة) بجانب الفئات الأساسية الخمس', en: 'Add Food alongside the 5 core categories' },
    category: { ar: 'الفئات الإضافية', en: 'Extra Categories' },
    defaultValue: false,
  },
  {
    key: 'includeBrand',
    type: 'boolean',
    label: { ar: 'فئة إضافية: ماركة', en: 'Extra Category: Brand' },
    description: { ar: 'إضافة خانة (ماركة) بجانب الفئات الأساسية الخمس', en: 'Add Brand alongside the 5 core categories' },
    category: { ar: 'الفئات الإضافية', en: 'Extra Categories' },
    defaultValue: false,
  },
  {
    key: 'includeColor',
    type: 'boolean',
    label: { ar: 'فئة إضافية: لون', en: 'Extra Category: Color' },
    description: { ar: 'إضافة خانة (لون) بجانب الفئات الأساسية الخمس', en: 'Add Color alongside the 5 core categories' },
    category: { ar: 'الفئات الإضافية', en: 'Extra Categories' },
    defaultValue: false,
  },
  {
    key: 'includeMedia',
    type: 'boolean',
    label: { ar: 'فئة إضافية: فيلم / مسلسل', en: 'Extra Category: Movie / Show' },
    description: { ar: 'إضافة خانة (فيلم / مسلسل) بجانب الفئات الأساسية الخمس', en: 'Add Movie / Show alongside the 5 core categories' },
    category: { ar: 'الفئات الإضافية', en: 'Extra Categories' },
    defaultValue: false,
  },
];

export const INSAN_HAYAWAN_PRESETS: RulePreset[] = [
  {
    id: 'classic',
    label: { ar: 'كلاسيكي (5 جولات · 60 ثانية)', en: 'Classic (5 Rounds · 60s)' },
    description: { ar: 'الفئات الخمس الأساسية، 60 ثانية، وتصويت جماعي', en: '5 core categories, 60s, group voting' },
    values: { ...DEFAULT_INSAN_HAYAWAN_RULES },
  },
  {
    id: 'extended_categories',
    label: { ar: 'شامل (مهنة وأكلة ولون · 90 ثانية)', en: 'Extended (+Profession, Food, Color · 90s)' },
    description: { ar: '8 فئات مع وقت إضافي 90 ثانية و7 جولات', en: '8 categories, 90s timer, and 7 rounds' },
    values: {
      ...DEFAULT_INSAN_HAYAWAN_RULES,
      roundCount: '7',
      roundDurationSeconds: '90',
      includeProfession: true,
      includeFood: true,
      includeColor: true,
    },
  },
  {
    id: 'speed_blitz',
    label: { ar: 'تحدي السرعة (45 ثانية · 10 جولات)', en: 'Speed Blitz (45s · 10 Rounds)' },
    description: { ar: 'جولات سريعة بـ 45 ثانية فقط وحسم المضيف', en: 'Fast 45s rounds with host judging' },
    values: {
      ...DEFAULT_INSAN_HAYAWAN_RULES,
      roundCount: '10',
      roundDurationSeconds: '45',
      reviewMode: 'host',
    },
  },
];

export const InsanHayawanPlugin: GamePlugin<
  InsanHayawanState,
  InsanHayawanAction,
  InsanHayawanRules
> = {
  meta: {
    id: 'insan-hayawan',
    status: 'playable',
    onlineOnly: true,
    title: { ar: 'إنسان حيوان نبات جماد بلاد', en: 'Human Animal Plant (Categories)' },
    subtitle: {
      ar: 'سباق السرعة والمعلومات بالحروف العربية',
      en: 'Fast-paced Arabic word & category race',
    },
    description: {
      ar: 'لعبة المعلومات والسرعة الكلاسيكية لـ 2 إلى 10 لاعبين: أدر العجلة لاختيار الحرف، املأ الفئات قبل انتهاء الوقت، وراجعوا الإجابات لحساب النقاط!',
      en: 'Classic word-category race for 2–10 players: spin the Arabic letter wheel, fill all categories before time runs out, and review answers together!',
    },
    minPlayers: 2,
    maxPlayers: 10,
    estimatedMinutes: '10–20',
    accentToken: 'sage',
    iconKey: 'insan-hayawan',
    tags: [
      { ar: '2 – 10 لاعبين', en: '2–10 Players' },
      { ar: 'أونلاين فقط', en: 'Online Only' },
      { ar: 'سرعة ومعلومات', en: 'Word Race' },
    ],
  },
  modes: INSAN_HAYAWAN_MODES,
  defaultModeId: '4p_ffa',
  rulesSchema: INSAN_HAYAWAN_RULES_SCHEMA,
  presets: INSAN_HAYAWAN_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_INSAN_HAYAWAN_RULES }),
  normalizeRules: normalizeInsanHayawanRules,
  createInitialState: createInitialInsanHayawanState,
  applyAction: applyInsanHayawanAction,
  sanitizeStateForPlayer: sanitizeInsanHayawanState,
  getCurrentTurnPlayerId: () => null,
  getTurnTimerSeconds: (rules, state) => {
    if (!state || state.phase !== 'writing' || state.isPaused) return 0;
    if (state.remainingMsWhenPaused !== null) {
      return Math.ceil(state.remainingMsWhenPaused / 1000);
    }
    return Number(rules.roundDurationSeconds) || 60;
  },
  onTurnTimeout: resolveInsanHayawanTimeout,
  getMatchSummary: getInsanHayawanMatchSummary,
};
