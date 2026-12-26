import type { GameModeOption, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyTalmeehAction,
  createInitialTalmeehState,
  DEFAULT_TALMEEH_RULES,
  getRequiredCluesPerHelper,
  getTalmeehMatchSummary,
  normalizeTalmeehRules,
  resolveTalmeehTimeout,
  sanitizeTalmeehState,
} from './engine.js';
import type { TalmeehAction, TalmeehRules, TalmeehState } from './types.js';

export * from './types.js';
export * from './words.js';
export * from './similarity.js';
export * from './engine.js';

export const TALMEEH_MODES: GameModeOption[] = [
  {
    id: '3p_coop',
    label: { ar: '3 لاعبين (تعاوني)', en: '3 Players (Co-op)' },
    description: { ar: 'مخمّن واحد ومساعدان', en: '1 Guesser & 2 Helpers' },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_coop',
    label: { ar: '4 لاعبين (تعاوني)', en: '4 Players (Co-op)' },
    description: { ar: 'مخمّن واحد و3 مساعدين', en: '1 Guesser & 3 Helpers' },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '5p_coop',
    label: { ar: '5 لاعبين (تعاوني)', en: '5 Players (Co-op)' },
    description: { ar: 'مخمّن واحد و4 مساعدين', en: '1 Guesser & 4 Helpers' },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_coop',
    label: { ar: '6 لاعبين (تعاوني)', en: '6 Players (Co-op)' },
    description: { ar: 'مخمّن واحد و5 مساعدين', en: '1 Guesser & 5 Helpers' },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
  {
    id: '7p_coop',
    label: { ar: '7 لاعبين (تعاوني)', en: '7 Players (Co-op)' },
    description: { ar: 'مخمّن واحد و6 مساعدين', en: '1 Guesser & 6 Helpers' },
    playerCount: 7,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6],
  },
];

export const TALMEEH_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'roundCount',
    type: 'select',
    label: { ar: 'عدد البطاقات / الجولات', en: 'Cards / Rounds' },
    description: { ar: 'عدد بطاقات المباراة الإجمالي (الافتراضي 13 بطاقة)', en: 'Total cards in the match deck (default 13)' },
    category: { ar: 'إعدادات المباراة', en: 'Match Settings' },
    defaultValue: '13',
    options: [
      { value: '7', label: { ar: '7 بطاقات (سريع)', en: '7 Cards (Quick)' } },
      { value: '10', label: { ar: '10 بطاقات', en: '10 Cards' } },
      { value: '13', label: { ar: '13 بطاقة (كلاسيكي)', en: '13 Cards (Classic)' } },
      { value: '16', label: { ar: '16 بطاقة (مطوّل)', en: '16 Cards (Extended)' } },
    ],
  },
  {
    key: 'language',
    type: 'select',
    label: { ar: 'لغة الكلمات', en: 'Word Language' },
    description: { ar: 'اختر لغة البطاقات السرية', en: 'Choose the language of the secret word cards' },
    category: { ar: 'إعدادات المباراة', en: 'Match Settings' },
    defaultValue: 'ar',
    options: [
      { value: 'ar', label: { ar: 'العربية', en: 'Arabic' } },
      { value: 'en', label: { ar: 'الإنجليزية', en: 'English' } },
      { value: 'mixed', label: { ar: 'مختلط (عربي وإنجليزي)', en: 'Mixed (Arabic & English)' } },
    ],
  },
  {
    key: 'category',
    type: 'select',
    label: { ar: 'فئة الكلمات', en: 'Word Category' },
    description: { ar: 'اختر موضوعاً محدداً أو العب بكل الفئات', en: 'Filter cards by topic or play all categories' },
    category: { ar: 'إعدادات المباراة', en: 'Match Settings' },
    defaultValue: 'all',
    options: [
      { value: 'all', label: { ar: 'كل الفئات', en: 'All Categories' } },
      { value: 'general', label: { ar: 'عام ومتنوع', en: 'General' } },
      { value: 'food', label: { ar: 'أكل ومشروبات', en: 'Food & Drink' } },
      { value: 'places', label: { ar: 'أماكن وسفر', en: 'Places & Travel' } },
      { value: 'objects', label: { ar: 'أشياء وأدوات', en: 'Objects & Tools' } },
      { value: 'nature', label: { ar: 'طبيعة وحيوانات', en: 'Nature & Animals' } },
      { value: 'culture', label: { ar: 'ثقافة وفنون', en: 'Culture & Arts' } },
    ],
  },
  {
    key: 'numberSelection',
    type: 'select',
    label: { ar: 'اختيار رقم الكلمة (1–5)', en: 'Secret Number Pick (1–5)' },
    description: { ar: 'هل يختار المخمّن الرقم أم يُختار عشوائياً؟', en: 'Guesser picks 1–5 blindly or random auto-pick?' },
    category: { ar: 'قواعد اللعب', en: 'Gameplay Rules' },
    defaultValue: 'guesser',
    options: [
      { value: 'guesser', label: { ar: 'المخمّن يختار (1 إلى 5)', en: 'Guesser Picks (1–5)' } },
      { value: 'random', label: { ar: 'اختيار عشوائي تلقائي', en: 'Random Auto-Pick' } },
    ],
  },
  {
    key: 'guessMode',
    type: 'select',
    label: { ar: 'طريقة التخمين', en: 'Guessing Method' },
    description: { ar: 'كتابة التخمين مع مطابقة ذكية أو تخمين شفهي في الجلسة', en: 'Type the guess with smart check or speak aloud in person' },
    category: { ar: 'قواعد اللعب', en: 'Gameplay Rules' },
    defaultValue: 'typed',
    options: [
      { value: 'typed', label: { ar: 'كتابة التخمين (مطابقة ذكية)', en: 'Typed Guess (Smart Match)' } },
      { value: 'verbal', label: { ar: 'تخمين شفهي (تقييم المساعدين)', en: 'Verbal Guess (Helper Verdict)' } },
    ],
  },
  {
    key: 'strictness',
    type: 'select',
    label: { ar: 'صرامة تشابه الكلمات', en: 'Similarity Strictness' },
    description: { ar: 'تحديد مدى دقة كشف التلميحات المتطابقة أو المتشابهة جذرياً', en: 'How strictly duplicate or root-similar clues are cancelled' },
    category: { ar: 'التصفية والقوانين', en: 'Filtering & Rules' },
    defaultValue: 'standard',
    options: [
      { value: 'lenient', label: { ar: 'مرن (المتطابق فقط)', en: 'Lenient (Exact match only)' } },
      { value: 'standard', label: { ar: 'متوازن (الجذر والجمع والـ)', en: 'Standard (Stems & plurals)' } },
      { value: 'strict', label: { ar: 'صارم (تشابه الجذر والإملاء)', en: 'Strict (Roots & fuzzy match)' } },
    ],
  },
  {
    key: 'helperManualReview',
    type: 'boolean',
    label: { ar: 'مراجعة المساعدين للتصفية', en: 'Helper Filter Review' },
    description: { ar: 'السماح للمساعدين بتأكيد أو تبديل إلغاء أي تلميح متشابه قبل كشفه للمخمّن', en: 'Allow helpers to confirm or toggle cancelled clues before reveal' },
    category: { ar: 'التصفية والقوانين', en: 'Filtering & Rules' },
    defaultValue: true,
  },
  {
    key: 'allowNumbersAndNames',
    type: 'boolean',
    label: { ar: 'السماح بالأرقام في التلميحات', en: 'Allow Numbers in Clues' },
    description: { ar: 'عند التعطيل، تُمنع التلميحات التي تحتوي على أرقام فقط', en: 'When off, pure number clues are blocked' },
    category: { ar: 'التصفية والقوانين', en: 'Filtering & Rules' },
    defaultValue: false,
  },
  {
    key: 'threePlayerTwoClues',
    type: 'boolean',
    label: { ar: 'تلميحان لكل مساعد (وضع 3 لاعبين)', en: '2 Clues Each in 3-Player Mode' },
    description: { ar: 'في وضع 3 لاعبين، يكتب كل مساعد تلميحين لزيادة التحدي', en: 'In 3-player mode, each helper writes 2 clues' },
    category: { ar: 'التصفية والقوانين', en: 'Filtering & Rules' },
    defaultValue: true,
  },
  {
    key: 'wrongGuessExtraPenalty',
    type: 'boolean',
    label: { ar: 'خصم بطاقة إضافية عند الخطأ', en: 'Extra Card Penalty on Wrong Guess' },
    description: { ar: 'قاعدة جست ون: التخمين الخاطئ يخصم بطاقة إضافية من الرصيد المتبقي', en: 'Classic Just One: wrong guess discards 1 extra card from remaining deck' },
    category: { ar: 'التصفية والقوانين', en: 'Filtering & Rules' },
    defaultValue: true,
  },
  {
    key: 'clueTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت كتابة التلميحات', en: 'Clue Writing Timer' },
    description: { ar: 'وقت اختياري لكتابة التلميحات في كل جولة', en: 'Optional timer for writing clues' },
    category: { ar: 'المؤقت', en: 'Timers' },
    defaultValue: '0',
    options: [
      { value: '0', label: { ar: 'بدون مؤقت', en: 'No Timer' } },
      { value: '30', label: { ar: '30 ثانية', en: '30 Seconds' } },
      { value: '45', label: { ar: '45 ثانية', en: '45 Seconds' } },
      { value: '60', label: { ar: '60 ثانية', en: '60 Seconds' } },
      { value: '90', label: { ar: '90 ثانية', en: '90 Seconds' } },
    ],
  },
  {
    key: 'guessTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت التخمين', en: 'Guessing Timer' },
    description: { ar: 'وقت اختياري للمخمّن بعد كشف التلميحات', en: 'Optional timer for the guesser' },
    category: { ar: 'المؤقت', en: 'Timers' },
    defaultValue: '0',
    options: [
      { value: '0', label: { ar: 'بدون مؤقت', en: 'No Timer' } },
      { value: '30', label: { ar: '30 ثانية', en: '30 Seconds' } },
      { value: '45', label: { ar: '45 ثانية', en: '45 Seconds' } },
      { value: '60', label: { ar: '60 ثانية', en: '60 Seconds' } },
    ],
  },
];

export const TALMEEH_PRESETS: RulePreset[] = [
  {
    id: 'classic',
    label: { ar: 'جست ون الكلاسيكي (13 بطاقة)', en: 'Classic Just One (13 Cards)' },
    description: { ar: 'القواعد الرسمية: 13 بطاقة، تصفية متوازنة، وخصم بطاقة عند الخطأ', en: 'Official rules: 13 cards, standard filter, extra penalty on wrong guess' },
    values: { ...DEFAULT_TALMEEH_RULES },
  },
  {
    id: 'party_verbal',
    label: { ar: 'جلسة صوتية سريعة (شفهي)', en: 'Verbal Party Mode' },
    description: { ar: 'تخمين شفهي في الجلسة مع 10 بطاقات وبدون خصم إضافي', en: 'Speak guesses aloud, 10 cards, no extra card penalty' },
    values: {
      ...DEFAULT_TALMEEH_RULES,
      roundCount: '10',
      guessMode: 'verbal',
      wrongGuessExtraPenalty: false,
    },
  },
  {
    id: 'timed_challenge',
    label: { ar: 'تحدي المؤقت الصارم', en: 'Timed Strict Challenge' },
    description: { ar: 'تصفية صارمة + 45 ثانية للتلميح و30 ثانية للتخمين', en: 'Strict similarity + 45s clue timer & 30s guess timer' },
    values: {
      ...DEFAULT_TALMEEH_RULES,
      strictness: 'strict',
      clueTimerSeconds: '45',
      guessTimerSeconds: '30',
    },
  },
];

export const AlTalmeehPlugin: GamePlugin<TalmeehState, TalmeehAction, TalmeehRules> = {
  meta: {
    id: 'al-talmeeh',
    status: 'playable',
    title: { ar: 'التلميح', en: 'Al-Talmeeh (Just One)' },
    subtitle: {
      ar: 'تلميحات من كلمة واحدة وتصفية المتشابه تلقائياً',
      en: 'One-word clues with automatic duplicate cancellation',
    },
    description: {
      ar: 'لعبة تخمين كلمات تعاونية لـ 3 إلى 7 لاعبين: اكتب تلميحاً من كلمة واحدة سراً، تُلغى التلميحات المتشابهة تلقائياً، وخمّن الكلمة السرية!',
      en: 'Cooperative word-guessing party game for 3–7 players: write secret one-word clues, duplicate clues cancel out, and help the guesser find the secret word!',
    },
    minPlayers: 3,
    maxPlayers: 7,
    estimatedMinutes: '15–25',
    accentToken: 'ochre',
    iconKey: 'al-talmeeh',
    tags: [
      { ar: '3 – 7 لاعبين', en: '3–7 Players' },
      { ar: 'تعاونية', en: 'Cooperative' },
      { ar: 'كلمات', en: 'Word Party' },
    ],
  },
  modes: TALMEEH_MODES,
  defaultModeId: '4p_coop',
  rulesSchema: TALMEEH_RULES_SCHEMA,
  presets: TALMEEH_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_TALMEEH_RULES }),
  normalizeRules: normalizeTalmeehRules,
  createInitialState: createInitialTalmeehState,
  applyAction: applyTalmeehAction,
  sanitizeStateForPlayer: sanitizeTalmeehState,
  getCurrentTurnPlayerId: (state) => {
    const guesser = state.players[state.guesserSeatIndex];
    if (state.phase === 'picking_number' || state.phase === 'guessing') {
      return guesser?.id ?? null;
    }
    if (state.phase === 'writing_clues') {
      const req = getRequiredCluesPerHelper(state);
      const nextHelper = state.players.find(
        (p) => p.id !== guesser?.id && state.clues.filter((c) => c.playerId === p.id).length < req
      );
      return nextHelper?.id ?? null;
    }
    if (state.phase === 'review_clues') {
      const firstHelper = state.players.find((p) => p.id !== guesser?.id);
      return firstHelper?.id ?? null;
    }
    if (state.phase === 'round_result') {
      return guesser?.id ?? null;
    }
    return null;
  },
  getTurnTimerSeconds: (rules) => {
    const c = Number(rules.clueTimerSeconds ?? 0);
    const g = Number(rules.guessTimerSeconds ?? 0);
    return Math.max(c, g);
  },
  onTurnTimeout: resolveTalmeehTimeout,
  getMatchSummary: getTalmeehMatchSummary,
};
