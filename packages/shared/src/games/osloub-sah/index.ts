import type {
  GameModeOption,
  GamePlugin,
  RuleFieldSchema,
  RulePreset,
} from '../../types/game-plugin.js';
import {
  applyOsloubAction,
  createInitialOsloubState,
  DEFAULT_OSLOUB_RULES,
  getOsloubCurrentTurnPlayerId,
  getOsloubMatchSummary,
  getOsloubTurnTimerSeconds,
  normalizeOsloubRules,
  onOsloubTurnTimeout,
  sanitizeOsloubState,
} from './engine.js';
import type { OsloubSahAction, OsloubSahRules, OsloubSahState } from './types.js';

export * from './types.js';
export * from './questions/index.js';
export * from './engine.js';

export const OSLOUB_SAH_MODES: GameModeOption[] = [3, 4, 5, 6, 7, 8].map((count) => ({
  id: `${count}p_debate`,
  label: {
    ar: `${count} لاعبين`,
    en: `${count} Players`,
  },
  description: {
    ar: `${count} لاعبين — إجابة صحيحة واحدة و${count - 1} إجابات مخادعة في كل جولة`,
    en: `${count} players — 1 true answer and ${count - 1} clever bluffs per round`,
  },
  playerCount: count,
  teamCount: 0,
  seatTeams: Array.from({ length: count }, (_, i) => i),
}));

export const OSLOUB_SAH_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'category',
    type: 'select',
    label: { ar: 'تصنيف الأسئلة', en: 'Question Category' },
    description: {
      ar: 'اختر تصنيف الأسئلة أو اتركها مختلطة من كل المجالات (210 سؤالاً)',
      en: 'Pick a question category or mix all 210 questions',
    },
    category: { ar: 'إعدادات الجولة', en: 'Round Settings' },
    defaultValue: 'all',
    options: [
      { value: 'all', label: { ar: 'الكل مختلط (210 سؤال)', en: 'All Mixed (210 Questions)' } },
      { value: 'weird', label: { ar: 'غرائب وعجائب', en: 'Oddities & Weird Facts' } },
      { value: 'history', label: { ar: 'تاريخ مدهش', en: 'Surprising History' } },
      { value: 'science', label: { ar: 'علوم وطبيعة', en: 'Science & Nature' } },
      { value: 'laws', label: { ar: 'قوانين غريبة', en: 'Bizarre Laws' } },
      { value: 'words', label: { ar: 'معاني كلمات نادرة', en: 'Rare Arabic Words' } },
    ],
  },
  {
    key: 'totalRounds',
    type: 'select',
    label: { ar: 'عدد الجولات', en: 'Number of Rounds' },
    description: {
      ar: 'كم جولة تستمر المناظرة قبل تتويج الفائز؟',
      en: 'How many rounds before crowning the winner?',
    },
    category: { ar: 'إعدادات الجولة', en: 'Round Settings' },
    defaultValue: '5',
    options: [
      { value: '3', label: { ar: '3 جولات (سريع)', en: '3 Rounds (Quick)' } },
      { value: '5', label: { ar: '5 جولات (قياسي)', en: '5 Rounds (Standard)' } },
      { value: '7', label: { ar: '7 جولات (ممتع)', en: '7 Rounds (Extended)' } },
      { value: '10', label: { ar: '10 جولات (ماراثون)', en: '10 Rounds (Marathon)' } },
    ],
  },
  {
    key: 'discussionMode',
    type: 'select',
    label: { ar: 'نظام النقاش والدفاع', en: 'Discussion Mode' },
    description: {
      ar: 'نقاش جماعي مفتوح بمؤقت واحد أو دور فردي لكل متحدث',
      en: 'Open group timer or individual speaking turn per player',
    },
    category: { ar: 'إعدادات النقاش', en: 'Discussion Settings' },
    defaultValue: 'open',
    options: [
      { value: 'open', label: { ar: 'نقاش جماعي مفتوح', en: 'Open Group Discussion' } },
      { value: 'per_player', label: { ar: 'دور لكل لاعب', en: 'Per-Player Turn' } },
    ],
  },
  {
    key: 'openDiscussionSeconds',
    type: 'select',
    label: { ar: 'مدة النقاش المفتوح', en: 'Open Discussion Timer' },
    description: {
      ar: 'الوقت الإجمالي لمرحلة الإقناع الجماعي',
      en: 'Total time for open group persuasion',
    },
    category: { ar: 'إعدادات النقاش', en: 'Discussion Settings' },
    defaultValue: '180',
    visibleWhen: { key: 'discussionMode', value: 'open' },
    options: [
      { value: '120', label: { ar: 'دقيقتان (سريع)', en: '2 Minutes (Fast)' } },
      { value: '180', label: { ar: '3 دقائق (قياسي)', en: '3 Minutes (Standard)' } },
      { value: '240', label: { ar: '4 دقائق (موسّع)', en: '4 Minutes (Extended)' } },
    ],
  },
  {
    key: 'perPlayerSeconds',
    type: 'select',
    label: { ar: 'مدة دفاع كل لاعب', en: 'Per-Player Pitch Timer' },
    description: {
      ar: 'الوقت المخصص لكل لاعب للدفاع عن إجابته',
      en: 'Time allocated to each player to pitch their answer',
    },
    category: { ar: 'إعدادات النقاش', en: 'Discussion Settings' },
    defaultValue: '30',
    visibleWhen: { key: 'discussionMode', value: 'per_player' },
    options: [
      { value: '20', label: { ar: '20 ثانية لكل لاعب', en: '20s per player' } },
      { value: '30', label: { ar: '30 ثانية لكل لاعب', en: '30s per player' } },
      { value: '45', label: { ar: '45 ثانية لكل لاعب', en: '45s per player' } },
      { value: '60', label: { ar: '60 ثانية لكل لاعب', en: '60s per player' } },
    ],
  },
  {
    key: 'scoringPreset',
    type: 'select',
    label: { ar: 'نظام النقاط', en: 'Scoring System' },
    description: {
      ar: 'اختر القالب القياسي (+100) أو المضاعف (+200 للخداع)',
      en: 'Choose Standard (+100) or High-Stakes (+200 bluff)',
    },
    category: { ar: 'نظام النقاط', en: 'Scoring' },
    defaultValue: 'standard',
    options: [
      { value: 'standard', label: { ar: 'قياسي (+100 لكل صوت)', en: 'Standard (+100 per vote)' } },
      { value: 'high_stakes', label: { ar: 'مضاعف (+200 للخداع / +150 للحقيقة)', en: 'High Stakes (+200 Bluff / +150 Truth)' } },
    ],
  },
  {
    key: 'pointsPerFooled',
    type: 'number',
    label: { ar: 'نقاط خداع كل لاعب', en: 'Points per Fooled Voter' },
    description: {
      ar: 'النقاط التي يكسبها صاحب الإجابة الخاطئة عن كل لاعب يصدقه',
      en: 'Points earned by a bluffer for each player they fool',
    },
    category: { ar: 'نظام النقاط', en: 'Scoring' },
    defaultValue: 100,
    min: 50,
    max: 500,
  },
  {
    key: 'pointsPerCorrectVote',
    type: 'number',
    label: { ar: 'نقاط التصويت الصحيح', en: 'Points for Correct Vote' },
    description: {
      ar: 'النقاط التي يكسبها المصوّت عند اكتشافه الإجابة الصحيحة',
      en: 'Points earned by a voter who picks the true answer',
    },
    category: { ar: 'نظام النقاط', en: 'Scoring' },
    defaultValue: 100,
    min: 50,
    max: 500,
  },
  {
    key: 'pointsPerTruthConvinced',
    type: 'number',
    label: { ar: 'نقاط إقناع صاحب الحقيقة', en: 'Points per Convinced Voter' },
    description: {
      ar: 'النقاط التي يكسبها صاحب الإجابة الصحيحة عن كل لاعب أقنعه',
      en: 'Points earned by the truth-teller for each convinced voter',
    },
    category: { ar: 'نظام النقاط', en: 'Scoring' },
    defaultValue: 100,
    min: 50,
    max: 500,
  },
  {
    key: 'majorityTruthBonus',
    type: 'number',
    label: { ar: 'مكافأة إقناع الأغلبية', en: 'Majority Persuasion Bonus' },
    description: {
      ar: 'مكافأة إضافية لصاحب الحقيقة إذا أقنع أكثر من نصف اللاعبين (0 للتعطيل)',
      en: 'Extra bonus for truth-teller if majority votes for truth (0 to disable)',
    },
    category: { ar: 'نظام النقاط', en: 'Scoring' },
    defaultValue: 50,
    min: 0,
    max: 300,
  },
];

export const OSLOUB_SAH_PRESETS: RulePreset[] = [
  {
    id: 'classic',
    label: { ar: 'الجلسة الكلاسيكية', en: 'Classic Debate' },
    description: {
      ar: '5 جولات، نقاش مفتوح 3 دقائق، +100 لكل صوت، +50 مكافأة أغلبية',
      en: '5 rounds, 3-min open discussion, +100 pts, +50 majority bonus',
    },
    values: {
      ...DEFAULT_OSLOUB_RULES,
      openDiscussionSeconds: '180',
      perPlayerSeconds: '30',
    },
  },
  {
    id: 'debate_turns',
    label: { ar: 'قاعة المناظرات (بالدور)', en: 'Debate Hall (Turns)' },
    description: {
      ar: '5 جولات، 30 ثانية دفاع لكل متحدث، نظام نقاط قياسي',
      en: '5 rounds, 30s pitch per player, standard scoring',
    },
    values: {
      ...DEFAULT_OSLOUB_RULES,
      discussionMode: 'per_player',
      discussionSeconds: '30',
      perPlayerSeconds: '30',
    },
  },
  {
    id: 'high_stakes',
    label: { ar: 'الرهان المضاعف', en: 'High Stakes' },
    description: {
      ar: '7 جولات، +200 لكل مخدوع، +150 للحقيقة، +100 مكافأة أغلبية',
      en: '7 rounds, +200 bluff, +150 truth, +100 majority bonus',
    },
    values: {
      ...DEFAULT_OSLOUB_RULES,
      totalRounds: '7',
      scoringPreset: 'high_stakes',
      pointsPerFooled: 200,
      pointsPerCorrectVote: 150,
      pointsPerTruthConvinced: 150,
      majorityTruthBonus: 100,
      openDiscussionSeconds: '180',
    },
  },
];

export const OsloubSahPlugin: GamePlugin<OsloubSahState, OsloubSahAction, OsloubSahRules> = {
  meta: {
    id: 'osloub-sah',
    status: 'playable',
    title: { ar: 'أسلوب صح وفكرة غلط', en: 'Right Style, Wrong Idea' },
    subtitle: {
      ar: 'ليس المهم أن تكون محقاً… أقنعهم أنك كذلك!',
      en: 'Convince everyone your bluff is the real truth!',
    },
    description: {
      ar: 'لعبة خداع وإقناع جماعية (3-8 لاعبين): سؤال غريب أو ثقافي، إجابة صحيحة واحدة وباقي الإجابات مختلقة بذكاء. دافع عن إجابتك وأقنع الجميع!',
      en: 'Social persuasion party game (3–8 players): one true answer, clever bluffs for everyone else. Pitch your answer and win votes!',
    },
    minPlayers: 3,
    maxPlayers: 8,
    estimatedMinutes: '10–20',
    accentToken: 'purple',
    iconKey: 'osloub-sah',
    tags: [
      { ar: 'خداع وإقناع', en: 'Bluff & Persuasion' },
      { ar: 'جماعية 3–8', en: 'Party 3–8' },
      { ar: '210 سؤال', en: '210 Questions' },
    ],
  },
  modes: OSLOUB_SAH_MODES,
  defaultModeId: '4p_debate',
  rulesSchema: OSLOUB_SAH_RULES_SCHEMA,
  presets: OSLOUB_SAH_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_OSLOUB_RULES }),
  normalizeRules: normalizeOsloubRules,
  createInitialState: createInitialOsloubState,
  applyAction: applyOsloubAction,
  sanitizeStateForPlayer: sanitizeOsloubState,
  getCurrentTurnPlayerId: getOsloubCurrentTurnPlayerId,
  getTurnTimerSeconds: getOsloubTurnTimerSeconds,
  onTurnTimeout: onOsloubTurnTimeout,
  getMatchSummary: getOsloubMatchSummary,
};
