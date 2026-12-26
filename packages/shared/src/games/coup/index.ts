import type { GameModeOption, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyCoupAction,
  createInitialCoupState,
  DEFAULT_COUP_RULES,
  getCoupMatchSummary,
  normalizeCoupRules,
  resolveCoupTimeout,
  sanitizeCoupState,
} from './engine.js';
import type { CoupClientAction, CoupRules, CoupState } from './types.js';

export * from './types.js';
export { ALL_COUP_ROLES, ROLE_LABELS } from './engine.js';

export const COUP_MODES: GameModeOption[] = [
  {
    id: '2p_ffa',
    label: { ar: 'لاعبين (1 ضد 1)', en: '2 Players (Duel)' },
    description: {
      ar: 'مواجهة مباشرة سريعة بين لاعبين',
      en: 'Fast head-to-head bluffing duel',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين', en: '3 Players' },
    description: {
      ar: 'طاولة 3 لاعبين — خداع واستنتاج سريع',
      en: '3-player table — quick bluffing and deduction',
    },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (كلاسيك)', en: '4 Players (Classic)' },
    description: {
      ar: 'الوضع الكلاسيكي لـ 4 لاعبين حول الطاولة',
      en: 'Classic 4-player Coup table',
    },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '5p_ffa',
    label: { ar: '5 لاعبين', en: '5 Players' },
    description: {
      ar: 'طاولة حماسية لـ 5 لاعبين و18 بطاقة',
      en: 'Lively 5-player table with 18 cards',
    },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_ffa',
    label: { ar: '6 لاعبين (سهرة كاملة)', en: '6 Players (Full Table)' },
    description: {
      ar: 'أقصى عدد لاعبين — قمة الخداع والتحدي',
      en: 'Maximum 6-player table — ultimate deception',
    },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
];

export const COUP_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'reactionTimerSeconds',
    type: 'select',
    label: { ar: 'مهلة الاعتراض ("كذاب!") والمنع', en: 'Challenge & Block Window' },
    description: {
      ar: 'الوقت المتاح للاعبين للاعتراض أو المنع قبل قبول الإجراء تلقائياً',
      en: 'Time allowed for players to challenge or block before auto-accepting',
    },
    category: { ar: 'المؤقت والتفاعل', en: 'Timers & Pacing' },
    defaultValue: 15,
    options: [
      { value: 10, label: { ar: '10 ثوانٍ (سريع)', en: '10 seconds (Fast)' } },
      { value: 15, label: { ar: '15 ثانية (افتراضي)', en: '15 seconds (Default)' } },
      { value: 20, label: { ar: '20 ثانية', en: '20 seconds' } },
      { value: 30, label: { ar: '30 ثانية (مريح)', en: '30 seconds (Relaxed)' } },
      { value: 0, label: { ar: 'بدون مؤقت (ينتظر الجميع)', en: 'No timer (Wait for all)' } },
    ],
  },
  {
    key: 'turnTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
    description: {
      ar: 'الحد الأقصى لاختيار إجراء في دور اللاعب (أو إيقافه للعب المريح)',
      en: 'Maximum time to pick an action on your turn',
    },
    category: { ar: 'المؤقت والتفاعل', en: 'Timers & Pacing' },
    defaultValue: 0,
    options: [
      { value: 0, label: { ar: 'بدون مؤقت', en: 'Off' } },
      { value: 30, label: { ar: '30 ثانية', en: '30 seconds' } },
      { value: 45, label: { ar: '45 ثانية', en: '45 seconds' } },
      { value: 60, label: { ar: '60 ثانية', en: '60 seconds' } },
      { value: 90, label: { ar: '90 ثانية', en: '90 seconds' } },
    ],
  },
  {
    key: 'assassinChoosesVictimCard',
    type: 'boolean',
    label: { ar: 'المغتال يختار ورقة الضحية', en: 'Assassin Picks Victim Card' },
    description: {
      ar: 'عند نجاح الاغتيال، يختار القاتل أي بطاقة من الضحية تُكشف بدلاً من اختيار الضحية',
      en: 'On successful assassination, the Assassin picks which hidden card the victim loses',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: false,
  },
];

export const COUP_PRESETS: RulePreset[] = [
  {
    id: 'classic',
    label: { ar: 'كوب القياسي (15 ثانية)', en: 'Classic Coup (15s)' },
    description: {
      ar: 'مهلة 15 ثانية للاعتراض والمنع — الضحية تختار بطاقتها عند الاغتيال',
      en: '15s challenge/block window — victim chooses which card to lose',
    },
    values: {
      reactionTimerSeconds: 15,
      turnTimerSeconds: 0,
      assassinChoosesVictimCard: false,
      allowUndo: false,
    },
  },
  {
    id: 'blitz',
    label: { ar: 'سريع وحماسي (10 ثوانٍ)', en: 'Blitz (10s)' },
    description: {
      ar: 'مهلة 10 ثوانٍ للاعتراض و30 ثانية للدور',
      en: '10s reaction window and 30s turn timer',
    },
    values: {
      reactionTimerSeconds: 10,
      turnTimerSeconds: 30,
      assassinChoosesVictimCard: false,
      allowUndo: false,
    },
  },
  {
    id: 'ruthless',
    label: { ar: 'القاتل يتحكم (15 ثانية)', en: 'Ruthless Assassin (15s)' },
    description: {
      ar: 'المغتال هو من يختار الورقة التي يخسرها الخصم',
      en: 'Assassin chooses which card the victim reveals',
    },
    values: {
      reactionTimerSeconds: 15,
      turnTimerSeconds: 0,
      assassinChoosesVictimCard: true,
      allowUndo: false,
    },
  },
];

export const CoupPlugin: GamePlugin<CoupState, CoupClientAction, CoupRules> = {
  meta: {
    id: 'coup',
    status: 'playable',
    onlineOnly: true,
    title: { ar: 'كوب (Coup)', en: 'Coup' },
    subtitle: { ar: 'خداع، كذب، واستنتاج للبقاء الأخير', en: 'Bluffing, deduction & last survivor' },
    description: {
      ar: 'لعبة ورق جماعية أونلاين لـ 2 إلى 6 لاعبين. امتلك بطاقتين سريتين، ادّعِ أي شخصية بالخداع، واطلق "كذاب!" لكشف خصومك.',
      en: 'Online multiplayer bluffing card game for 2–6 players. Claim any character ability, block rivals, and call out bluffs.',
    },
    minPlayers: 2,
    maxPlayers: 6,
    estimatedMinutes: '10–20',
    accentToken: 'crimson',
    iconKey: 'coup',
    tags: [
      { ar: '2 – 6 لاعبين', en: '2–6 Players' },
      { ar: 'أونلاين فقط', en: 'Online Only' },
      { ar: 'خداع واستنتاج', en: 'Bluff & Deduction' },
    ],
  },
  modes: COUP_MODES,
  defaultModeId: '4p_ffa',
  rulesSchema: COUP_RULES_SCHEMA,
  presets: COUP_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_COUP_RULES }),
  normalizeRules: normalizeCoupRules,
  createInitialState: createInitialCoupState,
  applyAction: applyCoupAction,
  sanitizeStateForPlayer: sanitizeCoupState,
  getCurrentTurnPlayerId: (state) => {
    if (state.phase === 'finished') return null;
    if (state.phase === 'choose_action') {
      return state.turnOrder[state.currentTurnIndex] ?? null;
    }
    if (state.phase === 'choose_loss' && state.pendingLoss) {
      return state.pendingLoss.chooserId;
    }
    if (
      state.phase === 'ambassador_exchange' ||
      state.phase === 'inquisitor_exchange' ||
      state.phase === 'inquisitor_examine_decide'
    ) {
      return state.pendingAction?.actorId ?? null;
    }
    if (state.phase === 'inquisitor_examine_choose') {
      return state.pendingAction?.targetId ?? null;
    }
    if (state.phase === 'awaiting_block' && state.pendingAction?.targetId) {
      return state.pendingAction.targetId;
    }
    return null;
  },
  getTurnTimerSeconds: (rules, state) => {
    if (state) {
      if (
        state.phase === 'awaiting_challenge' ||
        state.phase === 'awaiting_block' ||
        state.phase === 'awaiting_block_challenge'
      ) {
        return rules.reactionTimerSeconds;
      }
    }
    return rules.turnTimerSeconds;
  },
  onTurnTimeout: resolveCoupTimeout,
  getMatchSummary: getCoupMatchSummary,
};
