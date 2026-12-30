import type { GameModeOption, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyKhammenAction,
  createInitialKhammenState,
  DEFAULT_KHAMMEN_RULES,
  getKhammenMatchSummary,
  normalizeKhammenRules,
  resolveKhammenTimeout,
  sanitizeKhammenState,
} from './engine.js';
import type { KhammenAction, KhammenRules, KhammenState } from './types.js';

export * from './types.js';
export { normalizeGuessText, stripAlPrefix, matchQuestionAnswer } from './matcher.js';
export type { MatchResult } from './matcher.js';
export * from './questions/index.js';
export * from './engine.js';

const FFA_MODES: GameModeOption[] = [2, 3, 4, 5, 6, 7, 8].map((count) => ({
  id: `${count}p_ffa`,
  label: {
    ar: `${count} لاعبين (فردي)`,
    en: `${count} Players (FFA)`,
  },
  description: {
    ar: `${count} لاعبين — سباق سرعة فردي لكشف الإجابات العشر`,
    en: `${count} players — individual speed race to reveal the 10 answers`,
  },
  playerCount: count,
  teamCount: 0,
  seatTeams: Array.from({ length: count }, (_, i) => i),
}));

const TEAM_MODES: GameModeOption[] = [
  {
    id: '2v2',
    label: { ar: 'فريقان (2 ضد 2)', en: 'Teams (2v2)' },
    description: { ar: '4 لاعبين في فريقين — تُجمع إجابات الفريق', en: '4 players in 2 teams' },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
  {
    id: '3v3',
    label: { ar: 'فريقان (3 ضد 3)', en: 'Teams (3v3)' },
    description: { ar: '6 لاعبين في فريقين — تُجمع إجابات الفريق', en: '6 players in 2 teams' },
    playerCount: 6,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1, 0, 1],
  },
  {
    id: '4v4',
    label: { ar: 'فريقان (4 ضد 4)', en: 'Teams (4v4)' },
    description: { ar: '8 لاعبين في فريقين — تُجمع إجابات الفريق', en: '8 players in 2 teams' },
    playerCount: 8,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1, 0, 1, 0, 1],
  },
];

export const KHAMMEN_MODES: GameModeOption[] = [...FFA_MODES, ...TEAM_MODES];

export const KHAMMEN_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'roundDurationSeconds',
    type: 'select',
    label: { ar: 'مدة الجولة', en: 'Round Duration' },
    description: { ar: 'الوقت المتاح للسباق السريع في كل جولة', en: 'Time limit per speed race round' },
    category: { ar: 'إعدادات الجولة', en: 'Round Settings' },
    defaultValue: '60',
    options: [
      { value: '45', label: { ar: '45 ثانية (حماسي)', en: '45 Seconds (Fast)' } },
      { value: '60', label: { ar: '60 ثانية (قياسي)', en: '60 Seconds (Standard)' } },
      { value: '90', label: { ar: '90 ثانية (موسّع)', en: '90 Seconds (Extended)' } },
    ],
  },
  {
    key: 'tieBreaker',
    type: 'select',
    label: { ar: 'نظام كسر التعادل', en: 'Tie-Breaker Rule' },
    description: { ar: 'كيف تُحسم الجولة عند تساوي أكثر من لاعب في عدد الإجابات', en: 'How ties are resolved at round end' },
    category: { ar: 'النقاط والحسم', en: 'Scoring & Tie-Break' },
    defaultValue: 'sudden_death',
    options: [
      { value: 'sudden_death', label: { ar: 'سؤال كسر تعادل سريع (20 ثانية)', en: '20s Sudden-Death Tie-Breaker' } },
      { value: 'split', label: { ar: 'مشاركة نقاط الجولة للمتعادلين', en: 'Split Points Among Tied Players' } },
    ],
  },
  {
    key: 'category',
    type: 'select',
    label: { ar: 'تصنيف الأسئلة', en: 'Question Category' },
    description: { ar: 'اختر مجال الأسئلة أو العب من جميع التصنيفات', en: 'Choose question category or mix all' },
    category: { ar: 'بنك الأسئلة', en: 'Question Bank' },
    defaultValue: 'all',
    options: [
      { value: 'all', label: { ar: 'الكل (تشكيلة متنوعة - 212 سؤال)', en: 'All Categories (212 Questions)' } },
      { value: 'food', label: { ar: 'أكلات ومشروبات', en: 'Food & Drinks' } },
      { value: 'countries_cities', label: { ar: 'دول ومدن ومعالم', en: 'Countries & Cities' } },
      { value: 'cars_brands', label: { ar: 'سيارات وماركات', en: 'Cars & Brands' } },
      { value: 'sports', label: { ar: 'رياضة وكرة قدم', en: 'Sports' } },
      { value: 'movies_games', label: { ar: 'أفلام وأنمي وألعاب', en: 'Movies, Anime & Games' } },
      { value: 'animals_apps', label: { ar: 'حيوانات وتطبيقات ومعلومات', en: 'Animals, Apps & General' } },
    ],
  },
];

export const KHAMMEN_PRESETS: RulePreset[] = [
  {
    id: 'classic_60',
    label: { ar: 'السباق الكلاسيكي (60 ثانية)', en: 'Classic 60s Race' },
    description: { ar: '60 ثانية لكل جولة مع كسر تعادل 20 ثانية وجميع التصنيفات', en: '60s rounds with 20s tie-breaker and all categories' },
    values: { roundDurationSeconds: '60', tieBreaker: 'sudden_death', category: 'all' },
  },
  {
    id: 'blitz_45',
    label: { ar: 'تحدي البرق (45 ثانية)', en: 'Blitz 45s' },
    description: { ar: 'إيقاع سريع جداً لمدة 45 ثانية', en: 'Ultra-fast 45s rounds' },
    values: { roundDurationSeconds: '45', tieBreaker: 'sudden_death', category: 'all' },
  },
  {
    id: 'chill_90',
    label: { ar: 'جلسة هادئة (90 ثانية)', en: 'Chill 90s' },
    description: { ar: '90 ثانية مع مشاركة النقاط عند التعادل', en: '90s rounds with shared tie points' },
    values: { roundDurationSeconds: '90', tieBreaker: 'split', category: 'all' },
  },
];

export const KhammenAlJawabPlugin: GamePlugin<KhammenState, KhammenAction, KhammenRules> = {
  meta: {
    id: 'khammen-al-jawab',
    status: 'playable',
    onlineOnly: true,
    title: { ar: 'خمّن الجواب', en: 'Guess the 10' },
    subtitle: { ar: 'سباق الـ 10 إجابات بمضاعفة النقاط', en: '10-answer speed race with 1x-2x-4x multipliers' },
    description: {
      ar: 'تحدي التعديد والذاكرة والسرعة في 3 جولات حماسية! اكشف أكبر عدد من الإجابات العشر قبل خصومك، مع مضاعفة النقاط (1x ثم 2x ثم 4x).',
      en: 'Fast 3-round enumeration race! Reveal as many of the 10 hidden answers as you can before opponents, with 1x, 2x, and 4x point multipliers.',
    },
    minPlayers: 2,
    maxPlayers: 8,
    estimatedMinutes: '5-8',
    accentToken: '#3B82F6',
    iconKey: 'khammen-al-jawab',
    tags: [
      { ar: 'سرعة', en: 'Speed' },
      { ar: 'تعديد', en: 'Trivia' },
      { ar: 'جماعية', en: 'Party' },
    ],
  },
  modes: KHAMMEN_MODES,
  defaultModeId: '4p_ffa',
  rulesSchema: KHAMMEN_RULES_SCHEMA,
  presets: KHAMMEN_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_KHAMMEN_RULES }),
  normalizeRules: normalizeKhammenRules,
  createInitialState: createInitialKhammenState,
  applyAction: (state, playerId, action) => applyKhammenAction(state, playerId, action),
  sanitizeStateForPlayer: sanitizeKhammenState,
  getCurrentTurnPlayerId: () => null,
  getTurnTimerSeconds: (_rules, state) => {
    if (!state) return 0;
    if (state.phase === 'playing' || state.phase === 'tiebreaker') {
      return Math.max(1, Math.ceil((state.roundEndsAt - Date.now()) / 1000));
    }
    return 0;
  },
  onTurnTimeout: (state) => resolveKhammenTimeout(state),
  getMatchSummary: getKhammenMatchSummary,
};
