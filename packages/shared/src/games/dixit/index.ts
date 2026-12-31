import type { GameModeOption, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyDixitAction,
  createInitialDixitState,
  DEFAULT_DIXIT_RULES,
  getDixitMatchSummary,
  normalizeDixitRules,
  resolveDixitTimeout,
  sanitizeDixitState,
} from './engine.js';
import type { DixitAction, DixitRules, DixitState } from './types.js';

export * from './types.js';
export * from './cards.js';

export const DIXIT_MODES: GameModeOption[] = [
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين (7 بطاقات)', en: '3 Players (7 Cards)' },
    description: {
      ar: 'يملك كل لاعب 7 بطاقات ويقدّم كل لاعب غير راوي بطاقتين سراً',
      en: '7 cards per player; non-storytellers submit 2 cards each',
    },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (كلاسيك)', en: '4 Players (Classic)' },
    description: {
      ar: 'الوضع الكلاسيكي لـ 4 لاعبين — 6 بطاقات لكل لاعب',
      en: 'Classic 4-player Dixit — 6 cards per player',
    },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '5p_ffa',
    label: { ar: '5 لاعبين', en: '5 Players' },
    description: {
      ar: 'طاولة حالمة لـ 5 لاعبين و6 بطاقات لكل لاعب',
      en: 'Dreamy 5-player table with 6 cards each',
    },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_ffa',
    label: { ar: '6 لاعبين (سهرة كاملة)', en: '6 Players (Full Table)' },
    description: {
      ar: 'أقصى عدد لاعبين — 6 خيالات متنافسة في كل جولة',
      en: 'Maximum 6 players — 6 imaginations per round',
    },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
];

export const DIXIT_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'targetScore',
    type: 'select',
    label: { ar: 'نقاط الفوز', en: 'Target Score' },
    description: {
      ar: 'الهدف الذي يصل إليه اللاعب أولاً على مسار النقاط',
      en: 'First player to reach this score on the track wins',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: 30,
    options: [
      { value: 20, label: { ar: '20 نقطة (سهرة سريعة)', en: '20 points (Quick)' } },
      { value: 30, label: { ar: '30 نقطة (قياسي)', en: '30 points (Classic)' } },
      { value: 40, label: { ar: '40 نقطة (مطوّلة)', en: '40 points (Extended)' } },
    ],
  },
  {
    key: 'packSelection',
    type: 'select',
    label: { ar: 'حزمة البطاقات الفنية', en: 'Art Card Pack' },
    description: {
      ar: 'اختر الحزمة الموضوعية للبطاقات (يمكن إضافة بطاقات مخصصة داخل الغرفة)',
      en: 'Choose which artistic card pack to play with (custom packs can be added in-game)',
    },
    category: { ar: 'المحتوى والبطاقات', en: 'Cards & Packs' },
    defaultValue: 'all',
    options: [
      { value: 'all', label: { ar: 'جميع الحزم (72 بطاقة)', en: 'All Packs (72 Cards)' } },
      { value: 'dreams_eastern', label: { ar: 'أحلام السريالية + أساطير الشرق (36)', en: 'Surreal Dreams + Eastern Fables (36)' } },
      { value: 'forest_time', label: { ar: 'غابة الحكايات + مرآة الزمن (36)', en: 'Enchanted Forest + Mirror of Time (36)' } },
      { value: 'dreams', label: { ar: 'أحلام السريالية فقط (18)', en: 'Surreal Dreams Only (18)' } },
      { value: 'eastern', label: { ar: 'أساطير الشرق فقط (18)', en: 'Eastern Fables Only (18)' } },
      { value: 'forest', label: { ar: 'غابة الحكايات فقط (18)', en: 'Enchanted Forest Only (18)' } },
      { value: 'time', label: { ar: 'مرآة الزمن فقط (18)', en: 'Mirror of Time Only (18)' } },
    ],
  },
  {
    key: 'turnTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت المرحلة', en: 'Phase Timer' },
    description: {
      ar: 'الوقت المتاح للتلميح أو اختيار البطاقة أو التصويت في كل مرحلة',
      en: 'Time allowed per phase (clue, card pick, voting)',
    },
    category: { ar: 'المؤقت والتفاعل', en: 'Timers & Pacing' },
    defaultValue: 60,
    options: [
      { value: 0, label: { ar: 'بدون مؤقت (لعب حر)', en: 'No timer (Free play)' } },
      { value: 45, label: { ar: '45 ثانية (سريع)', en: '45 seconds (Fast)' } },
      { value: 60, label: { ar: '60 ثانية (افتراضي)', en: '60 seconds (Default)' } },
      { value: 90, label: { ar: '90 ثانية (مريح)', en: '90 seconds (Relaxed)' } },
      { value: 120, label: { ar: '120 ثانية (تأملي)', en: '120 seconds (Contemplative)' } },
    ],
  },
  {
    key: 'allowVoiceClue',
    type: 'boolean',
    label: { ar: 'تفعيل التلميح الصوتي', en: 'Allow Voice / Audio Clues' },
    description: {
      ar: 'السماح للراوي بتسجيل مقطع صوتي قصير أو استخدام التلميح الصوتي المباشر',
      en: 'Allow storyteller to record a short voice clip or use live voice clue',
    },
    category: { ar: 'المؤقت والتفاعل', en: 'Timers & Pacing' },
    defaultValue: true,
  },
];

export const DIXIT_PRESETS: RulePreset[] = [
  {
    id: 'classic',
    label: { ar: 'ديكسيت القياسي (30 نقطة)', en: 'Classic Dixit (30 pts)' },
    description: {
      ar: '72 بطاقة فنية، هدف 30 نقطة، ومؤقت 60 ثانية لكل مرحلة',
      en: '72 art cards, 30-point target, 60s phase timer',
    },
    values: {
      targetScore: 30,
      packSelection: 'all',
      turnTimerSeconds: 60,
      allowVoiceClue: true,
    },
  },
  {
    id: 'chill',
    label: { ar: 'سهرة هادئة بدون مؤقت', en: 'Chill Session (No Timer)' },
    description: {
      ar: 'استمتعوا بالتخيل والحديث بدون أي ضغط وقت',
      en: 'Relaxed storytelling with no turn timer',
    },
    values: {
      targetScore: 30,
      packSelection: 'all',
      turnTimerSeconds: 0,
      allowVoiceClue: true,
    },
  },
  {
    id: 'quick',
    label: { ar: 'جولة سريعة (20 نقطة)', en: 'Quick Match (20 pts)' },
    description: {
      ar: 'هدف 20 نقطة ومؤقت 45 ثانية',
      en: '20-point target and 45s phase timer',
    },
    values: {
      targetScore: 20,
      packSelection: 'all',
      turnTimerSeconds: 45,
      allowVoiceClue: true,
    },
  },
];

export const DixitPlugin: GamePlugin<DixitState, DixitAction, DixitRules> = {
  meta: {
    id: 'dixit',
    status: 'playable',
    onlineOnly: true,
    title: { ar: 'ديكسيت', en: 'Dixit' },
    subtitle: { ar: 'حكاية في لوحة، وتلميح بين الخيال والحقيقة', en: 'Dreamlike storytelling & visual imagination' },
    description: {
      ar: 'لعبة التخيل والإبداع الشهيرة: يعطي الراوي تلميحاً لبطاقته السريالية، ويخدع البقية الأصدقاء ببطاقاتهم للوصول إلى 30 نقطة.',
      en: 'The beloved surrealist storytelling game: give a poetic clue for your card, bluff friends with yours, and race your bunny to 30 points.',
    },
    minPlayers: 3,
    maxPlayers: 6,
    estimatedMinutes: '20-35',
    accentToken: 'amber',
    iconKey: 'dixit',
    tags: [
      { ar: 'بطاقات فنية', en: 'Art Cards' },
      { ar: 'تخيل وإبداع', en: 'Imagination' },
      { ar: 'أونلاين', en: 'Online' },
    ],
  },
  modes: DIXIT_MODES,
  defaultModeId: '4p_ffa',
  rulesSchema: DIXIT_RULES_SCHEMA,
  presets: DIXIT_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_DIXIT_RULES }),
  normalizeRules: normalizeDixitRules,
  createInitialState: createInitialDixitState,
  applyAction: applyDixitAction,
  sanitizeStateForPlayer: sanitizeDixitState,
  getCurrentTurnPlayerId: (state) => {
    if (state.phase === 'clue') {
      return state.players[state.storytellerIndex]?.id ?? null;
    }
    return null;
  },
  getTurnTimerSeconds: (rules, state) => {
    if (!state || state.phase === 'reveal' || state.phase === 'finished') return 0;
    return rules.turnTimerSeconds;
  },
  onTurnTimeout: resolveDixitTimeout,
  getMatchSummary: getDixitMatchSummary,
};
