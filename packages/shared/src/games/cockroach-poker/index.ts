import type { GameModeOption, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyCockroachPokerAction,
  createInitialCockroachPokerState,
  DEFAULT_COCKROACH_POKER_RULES,
  getCockroachPokerCurrentTurnPlayerId,
  getCockroachPokerMatchSummary,
  normalizeCockroachPokerRules,
  resolveCockroachPokerTimeout,
  sanitizeCockroachPokerState,
} from './engine.js';
import type { CockroachPokerAction, CockroachPokerRules, CockroachPokerState } from './types.js';

export * from './types.js';
export {
  CRITTER_META,
  CRITTER_TYPES,
  applyCockroachPokerAction,
  createCockroachPokerDeck,
  createInitialCockroachPokerState,
  DEFAULT_COCKROACH_POKER_RULES,
  getCockroachPokerCurrentTurnPlayerId,
  getCockroachPokerMatchSummary,
  getEligiblePassTargets,
  normalizeCockroachPokerRules,
  resolveCockroachPokerTimeout,
  sanitizeCockroachPokerState,
} from './engine.js';

export const COCKROACH_POKER_MODES: GameModeOption[] = [
  {
    id: '2p_ffa',
    label: { ar: 'لاعبَين (1 ضد 1)', en: '2 Players (1v1)' },
    description: {
      ar: 'مواجهة خداع مباشرة بين لاعبين',
      en: 'Direct head-to-head bluffing duel',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين', en: '3 Players' },
    description: {
      ar: 'جولة سريعة لـ 3 لاعبين مع التمرير والخداع',
      en: 'Fast 3-player passing & bluffing',
    },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (مثالي)', en: '4 Players (Classic)' },
    description: {
      ar: 'الوضع الكلاسيكي لـ 4 لاعبين — 16 بطاقة لكل لاعب',
      en: 'Classic 4-player table — 16 cards per player',
    },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '5p_ffa',
    label: { ar: '5 لاعبين', en: '5 Players' },
    description: {
      ar: 'طاولة حماسية لـ 5 لاعبين — 12 بطاقة لكل لاعب',
      en: '5-player table — 12 cards each',
    },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_ffa',
    label: { ar: '6 لاعبين', en: '6 Players' },
    description: {
      ar: 'أكبر جلسة خداع لـ 6 لاعبين — 10 بطاقات لكل لاعب',
      en: 'Full 6-player party bluffing — 10 cards each',
    },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
];

export const COCKROACH_POKER_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'lossThreshold',
    type: 'select',
    label: { ar: 'حد الخسارة من نفس النوع', en: 'Same-Critter Loss Limit' },
    description: {
      ar: 'عدد البطاقات المكشوفة المتشابهة التي يخسر عندها اللاعب فوراً',
      en: 'Number of matching face-up critters that triggers an immediate loss',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: 4,
    options: [
      { value: 3, label: { ar: '3 بطاقات (جولة سريعة)', en: '3 Cards (Fast)' } },
      { value: 4, label: { ar: '4 بطاقات (الرسمي)', en: '4 Cards (Official)' } },
      { value: 5, label: { ar: '5 بطاقات (جولة طويلة)', en: '5 Cards (Long)' } },
    ],
  },
  {
    key: 'twoPlayerDeckMode',
    type: 'select',
    label: { ar: 'توزيع وضع اللاعبَين (1 ضد 1)', en: '2-Player Deck Rule' },
    description: {
      ar: 'في وضع لاعبين: استبعاد 10 بطاقات سرية لزيادة الغموض أو اللعب بالـ 64 بطاقة كاملة',
      en: 'In 2-player mode: remove 10 random cards face-down or deal all 64 cards',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: 'remove_10',
    options: [
      { value: 'remove_10', label: { ar: 'استبعاد 10 بطاقات سرية (رسمي)', en: 'Remove 10 Secret Cards (Official)' } },
      { value: 'full_64', label: { ar: '64 بطاقة كاملة (32 لكل لاعب)', en: 'Full 64 Cards (32 each)' } },
    ],
  },
  {
    key: 'winScoringMode',
    type: 'select',
    label: { ar: 'احتساب الفوز (3–6 لاعبين)', en: 'Winner Scoring (3–6 Players)' },
    description: {
      ar: 'القواعد الرسمية: خاسر واحد فقط والبقية فائزون، أو الترتيب حسب الأقل بطاقات مكشوفة',
      en: 'Official: 1 loser and all others win, or rank by fewest exposed cards',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: 'official_survivors',
    options: [
      { value: 'official_survivors', label: { ar: 'الكل يفوز ما عدا الخاسر (رسمي)', en: 'All Survivors Win (Official)' } },
      { value: 'fewest_cards', label: { ar: 'الأقل بطاقات مكشوفة (سهرة اليوم)', en: 'Fewest Exposed Cards' } },
    ],
  },
  {
    key: 'turnTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
    description: {
      ar: 'مدة التفكير المسموحة قبل التحويل التلقائي (أو بدون مؤقت)',
      en: 'Time allowed per turn before auto-action',
    },
    category: { ar: 'التجربة والخصوصية', en: 'Experience & Privacy' },
    defaultValue: 0,
    options: [
      { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
      { value: 30, label: { ar: '30 ثانية', en: '30 Seconds' } },
      { value: 45, label: { ar: '45 ثانية', en: '45 Seconds' } },
      { value: 60, label: { ar: '60 ثانية', en: '60 Seconds' } },
    ],
  },
];

export const COCKROACH_POKER_PRESETS: RulePreset[] = [
  {
    id: 'official',
    label: { ar: 'الرسمية الكلاسيكية', en: 'Official Classic' },
    description: {
      ar: '4 بطاقات متشابهة للخسارة، استبعاد 10 في الثنائي، وفوز البقية',
      en: '4-of-a-kind loses, 10 removed in 2p, all survivors win',
    },
    values: {
      lossThreshold: 4,
      twoPlayerDeckMode: 'remove_10',
      winScoringMode: 'official_survivors',
      turnTimerSeconds: 0,
    },
  },
  {
    id: 'turbo',
    label: { ar: 'جلسة سريعة ومشتعلة', en: 'Fast & Intense' },
    description: {
      ar: '3 بطاقات متشابهة للخسارة ومؤقت 30 ثانية',
      en: '3-of-a-kind loses with a 30s timer',
    },
    values: {
      lossThreshold: 3,
      twoPlayerDeckMode: 'remove_10',
      winScoringMode: 'fewest_cards',
      turnTimerSeconds: 30,
    },
  },
];

export const CockroachPokerPlugin: GamePlugin<
  CockroachPokerState,
  CockroachPokerAction,
  CockroachPokerRules
> = {
  meta: {
    id: 'cockroach-poker',
    status: 'playable',
    title: { ar: 'بوكر الصراصير', en: 'Cockroach Poker' },
    subtitle: {
      ar: 'خداع، تمرير، وتجنّب 4 حشرات متشابهة',
      en: 'Bluff, pass, and avoid 4 matching critters',
    },
    description: {
      ar: 'مرّر بطاقة مقلوبة وادّعِ نوعها — صدّق أو كذّب أو انظر ومرّرها لغيرك! من يجمع 4 متشابهة أو تنفد أوراقه يخسر.',
      en: 'Pass a face-down critter with a claim — Believe, Doubt, or Peek & Pass! Collect 4 of a kind or run out of cards and you lose.',
    },
    minPlayers: 2,
    maxPlayers: 6,
    estimatedMinutes: '10–20',
    accentToken: 'ochre',
    iconKey: 'cockroach-poker',
    tags: [
      { ar: '2 – 6 لاعبين', en: '2–6 Players' },
      { ar: 'خداع وتمرير', en: 'Bluffing' },
      { ar: '64 بطاقة', en: '64 Cards' },
    ],
  },
  modes: COCKROACH_POKER_MODES,
  defaultModeId: '4p_ffa',
  rulesSchema: COCKROACH_POKER_RULES_SCHEMA,
  presets: COCKROACH_POKER_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_COCKROACH_POKER_RULES }),
  normalizeRules: normalizeCockroachPokerRules,
  createInitialState: createInitialCockroachPokerState,
  applyAction: applyCockroachPokerAction,
  sanitizeStateForPlayer: sanitizeCockroachPokerState,
  getCurrentTurnPlayerId: getCockroachPokerCurrentTurnPlayerId,
  getTurnTimerSeconds: (rules) => rules.turnTimerSeconds,
  onTurnTimeout: resolveCockroachPokerTimeout,
  getMatchSummary: getCockroachPokerMatchSummary,
};
