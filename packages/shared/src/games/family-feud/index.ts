import type { GameMatchSummary, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyFamilyFeudAction,
  createInitialFamilyFeudState,
  DEFAULT_FAMILY_FEUD_RULES,
  FAMILY_FEUD_MODES,
  normalizeFamilyFeudRules,
  resolveFamilyFeudTimeout,
  sanitizeFamilyFeudState,
} from './engine.js';
import type { FamilyFeudAction, FamilyFeudRules, FamilyFeudState } from './types.js';

export * from './types.js';
export * from './matcher.js';
export * from './questions/index.js';
export * from './engine.js';

export const FAMILY_FEUD_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'hostMode',
    type: 'select',
    label: { ar: 'نظام التقديم', en: 'Host Mode' },
    description: {
      ar: 'مقدم آلي (يكتب اللاعبون الإجابات) أو مقدم بشري (يتحكم في كشف الإجابات والأخطاء)',
      en: 'Auto Host (players type answers) or Human Host (reveals answers & strikes manually)',
    },
    category: { ar: 'نظام اللعب', en: 'Game Mode' },
    defaultValue: 'auto',
    options: [
      { value: 'auto', label: { ar: 'مقدم آلي (تخمين وتصحيح ذكي)', en: 'Auto Host (Smart Matching)' } },
      { value: 'human', label: { ar: 'مقدم بشري (تحكم يدوي)', en: 'Human Host (Manual Control)' } },
    ],
  },
  {
    key: 'roundCount',
    type: 'select',
    label: { ar: 'عدد الجولات', en: 'Rounds' },
    description: {
      ar: '4 جولات قياسية (1x، 1x، 2x، 3x) أو 3 أو 5 جولات',
      en: '4 classic rounds (1x, 1x, 2x, 3x) or 3 / 5 rounds',
    },
    category: { ar: 'إعدادات المباراة', en: 'Match Settings' },
    defaultValue: 4,
    options: [
      { value: 3, label: { ar: '3 جولات (سريعة)', en: '3 Rounds (Quick)' } },
      { value: 4, label: { ar: '4 جولات (قياسية)', en: '4 Rounds (Classic)' } },
      { value: 5, label: { ar: '5 جولات (مطوّلة)', en: '5 Rounds (Extended)' } },
    ],
  },
  {
    key: 'turnTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت الإجابة', en: 'Answer Timer' },
    description: {
      ar: 'الوقت المتاح لكل لاعب للإجابة قبل احتساب خطأ',
      en: 'Seconds allowed per answer before a strike',
    },
    category: { ar: 'إعدادات المباراة', en: 'Match Settings' },
    defaultValue: 20,
    options: [
      { value: 15, label: { ar: '15 ثانية (سريع)', en: '15s (Fast)' } },
      { value: 20, label: { ar: '20 ثانية (قياسي)', en: '20s (Standard)' } },
      { value: 30, label: { ar: '30 ثانية (مريح)', en: '30s (Relaxed)' } },
      { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
    ],
  },
  {
    key: 'category',
    type: 'select',
    label: { ar: 'فئة الأسئلة', en: 'Question Category' },
    description: {
      ar: 'اختر موضوع الأسئلة الاستطلاعية أو العب بكل الفئات (+1200 سؤال)',
      en: 'Pick a survey topic or play all categories (1200+ questions)',
    },
    category: { ar: 'المحتوى', en: 'Content' },
    defaultValue: 'all',
    options: [
      { value: 'all', label: { ar: 'كل الفئات (متنوع)', en: 'All Categories' } },
      { value: 'daily', label: { ar: 'حياة يومية وعادات', en: 'Daily Life' } },
      { value: 'food', label: { ar: 'أكل ومشروبات', en: 'Food & Drink' } },
      { value: 'family', label: { ar: 'عائلة ومجالس', en: 'Family & Gatherings' } },
      { value: 'travel', label: { ar: 'سفر وأماكن', en: 'Travel & Places' } },
      { value: 'tech', label: { ar: 'تقنية وجوال', en: 'Tech & Mobile' } },
      { value: 'occasions', label: { ar: 'مناسبات ورمضان', en: 'Occasions & Ramadan' } },
      { value: 'work', label: { ar: 'عمل ودراسة', en: 'Work & Study' } },
      { value: 'culture', label: { ar: 'ثقافة وترفيه', en: 'Culture & Entertainment' } },
    ],
  },
  {
    key: 'teamAName',
    type: 'text',
    label: { ar: 'اسم الفريق أ', en: 'Team A Name' },
    description: { ar: 'اسم الفريق الأول الظاهر على اللوحة', en: 'Display name for Team A' },
    category: { ar: 'أسماء الفرق', en: 'Team Names' },
    defaultValue: 'الفريق أ',
  },
  {
    key: 'teamBName',
    type: 'text',
    label: { ar: 'اسم الفريق ب', en: 'Team B Name' },
    description: { ar: 'اسم الفريق الثاني الظاهر على اللوحة', en: 'Display name for Team B' },
    category: { ar: 'أسماء الفرق', en: 'Team Names' },
    defaultValue: 'الفريق ب',
  },
];

export const FAMILY_FEUD_PRESETS: RulePreset[] = [
  {
    id: 'classic_tv',
    label: { ar: 'البرنامج الكلاسيكي', en: 'Classic TV Show' },
    description: {
      ar: '4 جولات بمضاعفة النقاط، مؤقت 20 ثانية، ومقدم آلي',
      en: '4 rounds with multipliers, 20s timer, Auto Host',
    },
    values: {
      hostMode: 'auto',
      roundCount: 4,
      turnTimerSeconds: 20,
      category: 'all',
    },
  },
  {
    id: 'majlis_host',
    label: { ar: 'جلسة بمقدم بشري', en: 'Live Host Session' },
    description: {
      ar: 'يتحكم المقدم في إظهار الإجابات والأخطاء بدون كتابة',
      en: 'Human host controls board reveals and strikes manually',
    },
    values: {
      hostMode: 'human',
      roundCount: 4,
      turnTimerSeconds: 0,
      category: 'all',
    },
  },
  {
    id: 'blitz',
    label: { ar: 'تحدي سريع', en: 'Quick Blitz' },
    description: {
      ar: '3 جولات ومؤقت 15 ثانية لحماس مضاعف',
      en: '3 rounds with a fast 15s timer',
    },
    values: {
      hostMode: 'auto',
      roundCount: 3,
      turnTimerSeconds: 15,
      category: 'all',
    },
  },
];

export const FamilyFeudPlugin: GamePlugin<FamilyFeudState, FamilyFeudAction, FamilyFeudRules> = {
  meta: {
    id: 'family-feud',
    status: 'playable',
    title: { ar: 'تحدي العائلات', en: 'Family Feud' },
    subtitle: {
      ar: 'خمّن أكثر الإجابات شيوعاً لدى 100 شخص!',
      en: 'Guess the top survey answers from 100 people!',
    },
    description: {
      ar: 'لعبة المسابقات التلفزيونية الشهيرة: فريقان يتنافسان على الجرس في المواجهة، ثم كشف اللوحة ومضاعفة النقاط وفرصة السرقة عند 3 أخطاء — أونلاين أو على جهاز واحد بمقدم آلي أو بشري!',
      en: 'Classic TV game show: two teams race to buzz in Face-Off, reveal top survey answers, multiply points, and steal on 3 strikes — online or local with Auto or Human Host!',
    },
    minPlayers: 2,
    maxPlayers: 8,
    estimatedMinutes: '10–20',
    accentToken: 'ochre',
    iconKey: 'family-feud',
    tags: [
      { ar: '2 – 8 لاعبين', en: '2–8 Players' },
      { ar: 'فريقان', en: '2 Teams' },
      { ar: 'مسابقات وجرس', en: 'Trivia & Buzzer' },
    ],
  },
  modes: FAMILY_FEUD_MODES,
  defaultModeId: '4p_teams',
  rulesSchema: FAMILY_FEUD_RULES_SCHEMA,
  presets: FAMILY_FEUD_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_FAMILY_FEUD_RULES }),
  normalizeRules: normalizeFamilyFeudRules,
  createInitialState: createInitialFamilyFeudState,
  applyAction: applyFamilyFeudAction,
  sanitizeStateForPlayer: sanitizeFamilyFeudState,
  getCurrentTurnPlayerId: (state) => {
    if (
      state.phase === 'face_off_answer' ||
      state.phase === 'face_off_rebuttal' ||
      state.phase === 'play_or_pass' ||
      state.phase === 'main_round' ||
      state.phase === 'steal'
    ) {
      return state.activePlayerId;
    }
    return null;
  },
  getTurnTimerSeconds: (rules, state) => {
    if (!state) return 0;
    if (
      state.phase === 'face_off_answer' ||
      state.phase === 'face_off_rebuttal' ||
      state.phase === 'main_round' ||
      state.phase === 'steal'
    ) {
      return rules.turnTimerSeconds;
    }
    return 0;
  },
  onTurnTimeout: resolveFamilyFeudTimeout,
  getMatchSummary: (state): GameMatchSummary | null => {
    if (state.phase !== 'finished') return null;
    const winnerPlayerIds =
      state.winnerTeamIndex === null
        ? []
        : state.players.filter((p) => p.teamIndex === state.winnerTeamIndex).map((p) => p.id);
    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = 0;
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
