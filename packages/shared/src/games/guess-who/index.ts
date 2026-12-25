import type { GameModeOption, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyGuessWhoAction,
  createInitialGuessWhoState,
  DEFAULT_GUESS_WHO_RULES,
  getGuessWhoMatchSummary,
  normalizeGuessWhoRules,
  resolveGuessWhoTimeout,
  sanitizeGuessWhoState,
} from './engine.js';
import type { GuessWhoAction, GuessWhoRules, GuessWhoState } from './types.js';

export * from './characters.js';
export * from './types.js';
export * from './engine.js';

export const GUESS_WHO_MODES: GameModeOption[] = [
  {
    id: '2p_1v1',
    label: { ar: 'لاعبين (1 ضد 1)', en: '2 Players (1v1 Duel)' },
    description: {
      ar: 'مواجهة مباشرة: كل لاعب يخمن شخصية الآخر',
      en: 'Head-to-head: each player guesses the other’s secret character',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ring',
    label: { ar: '3 لاعبين (دائرة التخمين)', en: '3 Players (Guessing Ring)' },
    description: {
      ar: '1 ➔ 2 ➔ 3 ➔ 1 في دائرة مغلقة',
      en: '1 ➔ 2 ➔ 3 ➔ 1 closed guessing ring',
    },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ring',
    label: { ar: '4 لاعبين (دائرة التخمين)', en: '4 Players (Guessing Ring)' },
    description: {
      ar: '1 ➔ 2 ➔ 3 ➔ 4 ➔ 1 بألوان مستقلة ومخطط دائري',
      en: '1 ➔ 2 ➔ 3 ➔ 4 ➔ 1 with color-coded boards & ring diagram',
    },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '5p_ring',
    label: { ar: '5 لاعبين (دائرة التخمين)', en: '5 Players (Guessing Ring)' },
    description: {
      ar: 'دائرة تخمين مغلقة لـ 5 لاعبين',
      en: '5-player closed guessing ring',
    },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_ring',
    label: { ar: '6 لاعبين (دائرة التخمين)', en: '6 Players (Guessing Ring)' },
    description: {
      ar: 'سهرة كاملة بـ 6 لاعبين في دائرة التخمين',
      en: 'Full 6-player party guessing ring',
    },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
];

export const GUESS_WHO_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'boardSize',
    type: 'select',
    label: { ar: 'عدد الشخصيات في اللوحة', en: 'Characters on Board' },
    description: {
      ar: 'اختر بين لوحة كلاسيكية بـ 24 شخصية أو لوحة أسرع بـ 20 شخصية',
      en: 'Choose between a classic 24-character board or a faster 20-character board',
    },
    category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
    defaultValue: '24',
    options: [
      { value: '24', label: { ar: '24 شخصية (كلاسيكي 6×4)', en: '24 Characters (Classic 6×4)' } },
      { value: '20', label: { ar: '20 شخصية (سريع 5×4)', en: '20 Characters (Quick 5×4)' } },
    ],
  },
  {
    key: 'turnTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
    description: {
      ar: 'تحديد وقت لكل سؤال أو تركه مفتوحاً للجلسة',
      en: 'Set a time limit per question or leave it untimed',
    },
    category: { ar: 'إعدادات الجلسة', en: 'Session Settings' },
    defaultValue: '0',
    options: [
      { value: '0', label: { ar: 'بدون مؤقت', en: 'No Timer' } },
      { value: '30', label: { ar: '30 ثانية', en: '30 Seconds' } },
      { value: '60', label: { ar: '60 ثانية', en: '60 Seconds' } },
      { value: '90', label: { ar: '90 ثانية', en: '90 Seconds' } },
    ],
  },
  {
    key: 'allowUndo',
    type: 'boolean',
    label: { ar: 'السماح بالتراجع', en: 'Allow Undo' },
    description: {
      ar: 'السماح بالتراجع عن آخر خطوة في اللعب المحلي',
      en: 'Allow undoing the last action in local play',
    },
    category: { ar: 'إعدادات الجلسة', en: 'Session Settings' },
    defaultValue: true,
  },
];

export const GUESS_WHO_PRESETS: RulePreset[] = [
  {
    id: 'classic',
    label: { ar: 'كلاسيكي (24 شخصية)', en: 'Classic (24 Characters)' },
    description: {
      ar: 'اللوحة الكاملة بدون مؤقت للأسئلة المريحة',
      en: 'Full 24-character board with relaxed untimed questions',
    },
    values: { boardSize: '24', turnTimerSeconds: '0', allowUndo: true },
  },
  {
    id: 'speed',
    label: { ar: 'جولة سريعة (20 شخصية + 30ث)', en: 'Speed Round (20 + 30s)' },
    description: {
      ar: 'لوحة أصغر ومؤقت 30 ثانية للتحدي السريع',
      en: 'Smaller 20-character board with 30-second turns',
    },
    values: { boardSize: '20', turnTimerSeconds: '30', allowUndo: false },
  },
];

export const GuessWhoPlugin: GamePlugin<GuessWhoState, GuessWhoAction, GuessWhoRules> = {
  meta: {
    id: 'guess-who',
    status: 'playable',
    title: { ar: 'خمّن الشخصية', en: 'Guess the Character' },
    subtitle: {
      ar: 'دائرة تخمين جماعية 1 ضد 1 أو 3–6 لاعبين',
      en: '1v1 & 3–6 Player Closed-Ring Deduction',
    },
    description: {
      ar: 'اختر شخصيتك السرية، اسأل أسئلة نعم/لا، صفِّ اللوحة، وخمّن شخصية خصمك قبل أن يسبقك!',
      en: 'Pick your secret character, ask yes/no questions, flip down cards, and guess your target before anyone else!',
    },
    minPlayers: 2,
    maxPlayers: 6,
    estimatedMinutes: '10–20',
    accentToken: 'ochre',
    iconKey: 'guess-who',
    tags: [
      { ar: '2 – 6 لاعبين', en: '2–6 Players' },
      { ar: 'دائرة تخمين', en: 'Guessing Ring' },
      { ar: 'شخصيات كرتونية', en: 'Cartoon Cards' },
    ],
  },
  modes: GUESS_WHO_MODES,
  defaultModeId: '4p_ring',
  rulesSchema: GUESS_WHO_RULES_SCHEMA,
  presets: GUESS_WHO_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_GUESS_WHO_RULES }),
  normalizeRules: normalizeGuessWhoRules,
  createInitialState: createInitialGuessWhoState,
  applyAction: applyGuessWhoAction,
  sanitizeStateForPlayer: sanitizeGuessWhoState,
  getCurrentTurnPlayerId: (state) => {
    if (state.phase === 'selecting') {
      return state.players.find((p) => p.secretCharacterId === null)?.id ?? null;
    }
    if (state.phase === 'playing') {
      return state.players[state.currentTurnSeat]?.id ?? null;
    }
    return null;
  },
  getTurnTimerSeconds: (rules) => Number(rules.turnTimerSeconds ?? 0),
  onTurnTimeout: resolveGuessWhoTimeout,
  getMatchSummary: getGuessWhoMatchSummary,
};
