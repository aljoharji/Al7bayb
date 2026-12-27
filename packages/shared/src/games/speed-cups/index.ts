import type { GamePlugin } from '../../types/game-plugin.js';
import {
  ROUND_REVEAL_SECONDS,
  SPEED_CUPS_MODES,
  applySpeedCupsAction,
  createSpeedCupsInitialState,
  getDefaultSpeedCupsRules,
  getSpeedCupsMatchSummary,
  normalizeSpeedCupsRules,
  onSpeedCupsTurnTimeout,
  sanitizeSpeedCupsStateForPlayer,
} from './engine.js';
import type { SpeedCupsAction, SpeedCupsRules, SpeedCupsState } from './types.js';

export * from './types.js';
export * from './cards.js';
export {
  ROUND_REVEAL_SECONDS,
  SPEED_CUPS_MODES,
  applySpeedCupsAction,
  createSpeedCupsInitialState,
  getDefaultSpeedCupsRules,
  getSpeedCupsMatchSummary,
  isTrayMatchingCard,
  normalizeSpeedCupsRules,
  onSpeedCupsTurnTimeout,
  sanitizeSpeedCupsStateForPlayer,
} from './engine.js';

export const SpeedCupsPlugin: GamePlugin<SpeedCupsState, SpeedCupsAction, SpeedCupsRules> = {
  meta: {
    id: 'speed-cups',
    status: 'playable',
    onlineOnly: true,
    title: { ar: 'سبيد كبس', en: 'Speed Cups' },
    subtitle: {
      ar: 'رتّب الأكواب الخمسة بأقصى سرعة واضغط الجرس قبل الجميع!',
      en: 'Match the 5-cup pattern fastest and slam the bell first!',
    },
    description: {
      ar: 'لعبة سرعة وملاحظة بصرية أونلاين لـ 2 إلى 8 لاعبين: في كل جولة تُكشف بطاقة نمط (أفقي، عمودي، أو تجميع مرسوم) وعلى كل لاعب ترتيب أكوابه الخمسة الملونة ثم ضغط الجرس أولاً بترتيب صحيح للفوز بالبطاقة!',
      en: 'An online-only visual speed & pattern-matching race for 2–8 players: arrange your 5 colored cups to match each horizontal, vertical, or illustrated cluster card and hit the bell first!',
    },
    minPlayers: 2,
    maxPlayers: 8,
    estimatedMinutes: '3–8',
    accentToken: 'ochre',
    iconKey: 'speed-cups',
    tags: [
      { ar: '2 – 8 لاعبين', en: '2–8 Players' },
      { ar: 'أونلاين فقط', en: 'Online Only' },
      { ar: 'سرعة وملاحظة', en: 'Speed & Observation' },
    ],
  },

  modes: SPEED_CUPS_MODES,
  defaultModeId: '4p_ffa',

  rulesSchema: [
    {
      key: 'winCondition',
      type: 'select',
      label: { ar: 'شرط الفوز', en: 'Win Condition' },
      description: {
        ar: 'اللعب لعدد جولات محدد أو السباق للوصول إلى عدد نقاط معين',
        en: 'Play a fixed number of rounds or race to a target score',
      },
      category: { ar: 'قوانين المباراة', en: 'Match Rules' },
      defaultValue: 'fixed_rounds',
      options: [
        { value: 'fixed_rounds', label: { ar: 'عدد جولات محدد', en: 'Fixed Rounds' } },
        { value: 'target_score', label: { ar: 'الوصول لنقاط محددة', en: 'Target Score' } },
      ],
    },
    {
      key: 'roundCount',
      type: 'select',
      label: { ar: 'عدد البطاقات / الجولات', en: 'Number of Cards' },
      description: {
        ar: 'عدد البطاقات المطلوب الفوز بها لإنهاء المباراة',
        en: 'Total cards to win in Fixed Rounds mode',
      },
      category: { ar: 'قوانين المباراة', en: 'Match Rules' },
      defaultValue: 10,
      visibleWhen: { key: 'winCondition', value: 'fixed_rounds' },
      options: [
        { value: 10, label: { ar: '10 بطاقات (سريع)', en: '10 Cards (Quick)' } },
        { value: 15, label: { ar: '15 بطاقة (متوسط)', en: '15 Cards (Medium)' } },
        { value: 24, label: { ar: '24 بطاقة (كلاسيكي)', en: '24 Cards (Classic)' } },
      ],
    },
    {
      key: 'targetScore',
      type: 'select',
      label: { ar: 'نقاط الفوز', en: 'Target Score' },
      description: {
        ar: 'أول لاعب يصل إلى هذا العدد من البطاقات يفوز',
        en: 'First player to reach this many cards wins',
      },
      category: { ar: 'قوانين المباراة', en: 'Match Rules' },
      defaultValue: 7,
      visibleWhen: { key: 'winCondition', value: 'target_score' },
      options: [
        { value: 5, label: { ar: '5 نقاط', en: '5 Points' } },
        { value: 7, label: { ar: '7 نقاط', en: '7 Points' } },
        { value: 10, label: { ar: '10 نقاط', en: '10 Points' } },
      ],
    },
    {
      key: 'wrongBellPenalty',
      type: 'select',
      label: { ar: 'عقوبة الجرس الخاطئ', en: 'Wrong Bell Penalty' },
      description: {
        ar: 'استبعاد اللاعب لباقي الجولة أو تجميد الجرس مؤقتاً',
        en: 'Exclude player for the rest of the round or freeze bell briefly',
      },
      category: { ar: 'الجرس والسباق', en: 'Bell & Race' },
      defaultValue: 'exclude',
      options: [
        { value: 'exclude', label: { ar: 'استبعاد لباقي الجولة', en: 'Exclude for Round' } },
        { value: 'freeze', label: { ar: 'تجميد مؤقت للجرس', en: 'Temporary Freeze' } },
      ],
    },
    {
      key: 'freezeSeconds',
      type: 'select',
      label: { ar: 'مدة التجميد', en: 'Freeze Duration' },
      description: {
        ar: 'مدة تعطيل الجرس عند الترتيب الخاطئ في وضع التجميد',
        en: 'Cooldown seconds when wrong bell penalty is Freeze',
      },
      category: { ar: 'الجرس والسباق', en: 'Bell & Race' },
      defaultValue: 4,
      visibleWhen: { key: 'wrongBellPenalty', value: 'freeze' },
      options: [
        { value: 3, label: { ar: '3 ثوانٍ', en: '3 Seconds' } },
        { value: 4, label: { ar: '4 ثوانٍ', en: '4 Seconds' } },
        { value: 5, label: { ar: '5 ثوانٍ', en: '5 Seconds' } },
      ],
    },
    {
      key: 'roundTimeLimit',
      type: 'select',
      label: { ar: 'مهلة الجولة', en: 'Round Time Limit' },
      description: {
        ar: 'وقت أقصى لكل بطاقة قبل إعادتها للرزمة (اختياري)',
        en: 'Optional max time per card before returning it to the deck',
      },
      category: { ar: 'الجرس والسباق', en: 'Bell & Race' },
      defaultValue: 0,
      options: [
        { value: 0, label: { ar: 'بدون مهلة', en: 'No Limit' } },
        { value: 20, label: { ar: '20 ثانية', en: '20 Seconds' } },
        { value: 30, label: { ar: '30 ثانية', en: '30 Seconds' } },
        { value: 45, label: { ar: '45 ثانية', en: '45 Seconds' } },
      ],
    },
    {
      key: 'cardFilter',
      type: 'select',
      label: { ar: 'أنواع البطاقات', en: 'Card Types' },
      description: {
        ar: 'تشمل البطاقات الأفقية والعمودية وبطاقات التجميع المرسومة، أو الأفقية والعمودية فقط',
        en: 'Include all patterns (horizontal, vertical & cluster) or horizontal & vertical only',
      },
      category: { ar: 'البطاقات', en: 'Cards' },
      defaultValue: 'all',
      options: [
        { value: 'all', label: { ar: 'كل الأنماط (أفقي + عمودي + تجميع)', en: 'All Patterns (Row + Tower + Cluster)' } },
        { value: 'classic_hv', label: { ar: 'أفقي وعمودي فقط', en: 'Horizontal & Vertical Only' } },
      ],
    },
  ],

  presets: [
    {
      id: 'quick_10',
      label: { ar: 'سريع (10 بطاقات)', en: 'Quick (10 Cards)' },
      description: {
        ar: '10 بطاقات متنوعة مع استبعاد الجرس الخاطئ في نفس الجولة',
        en: '10 mixed cards with round exclusion on wrong bell',
      },
      values: {
        winCondition: 'fixed_rounds',
        roundCount: 10,
        wrongBellPenalty: 'exclude',
        roundTimeLimit: 0,
        cardFilter: 'all',
      },
    },
    {
      id: 'classic_24',
      label: { ar: 'كلاسيكي (24 بطاقة)', en: 'Classic (24 Cards)' },
      description: {
        ar: '24 بطاقة كاملة على طريقة سبيد كبس الأصلية',
        en: 'Full 24-card classic Speed Cups match',
      },
      values: {
        winCondition: 'fixed_rounds',
        roundCount: 24,
        wrongBellPenalty: 'exclude',
        roundTimeLimit: 30,
        cardFilter: 'all',
      },
    },
    {
      id: 'arcade_freeze',
      label: { ar: 'أركيد (تجميد + 7 نقاط)', en: 'Arcade (Freeze + 7 Pts)' },
      description: {
        ar: 'أول من يصل لـ 7 نقاط يفوز، مع تجميد 4 ثوانٍ عند الخطأ',
        en: 'First to 7 points wins, 4s freeze on wrong bell',
      },
      values: {
        winCondition: 'target_score',
        targetScore: 7,
        wrongBellPenalty: 'freeze',
        freezeSeconds: 4,
        roundTimeLimit: 30,
        cardFilter: 'all',
      },
    },
  ],

  getDefaultRules: getDefaultSpeedCupsRules,
  normalizeRules: normalizeSpeedCupsRules,
  createInitialState: createSpeedCupsInitialState,
  applyAction: applySpeedCupsAction,
  sanitizeStateForPlayer: sanitizeSpeedCupsStateForPlayer,
  getCurrentTurnPlayerId: () => null,
  getTurnTimerSeconds: (rules, state) => {
    if (!state) return 0;
    if (state.phase === 'round_reveal') {
      if (state.roundDeadline) {
        return Math.max(1, Math.ceil((state.roundDeadline - Date.now()) / 1000));
      }
      return ROUND_REVEAL_SECONDS;
    }
    if (state.phase === 'playing' && rules.roundTimeLimit > 0 && state.roundDeadline) {
      return Math.max(1, Math.ceil((state.roundDeadline - Date.now()) / 1000));
    }
    return 0;
  },
  onTurnTimeout: (state) => onSpeedCupsTurnTimeout(state),
  getMatchSummary: getSpeedCupsMatchSummary,
};
