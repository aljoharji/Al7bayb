import type { GameMatchSummary, GamePlugin } from '../../types/game-plugin.js';
import {
  SET_MODES,
  applySetAction,
  createSetInitialState,
  getDefaultSetRules,
  normalizeSetRules,
} from './engine.js';
import type { SetAction, SetRules, SetState } from './types.js';

export * from './types.js';
export {
  INITIAL_BOARD_SIZE,
  SET_COLORS,
  SET_COUNTS,
  SET_MODES,
  SET_SHADINGS,
  SET_SHAPES,
  applySetAction,
  buildSetDeck,
  createSetInitialState,
  findAllSets,
  getDefaultSetRules,
  isValidSet,
  normalizeSetRules,
  shuffleCards,
} from './engine.js';

export const SetPlugin: GamePlugin<SetState, SetAction, SetRules> = {
  meta: {
    id: 'set',
    status: 'playable',
    title: { ar: 'سِت', en: 'Set' },
    subtitle: {
      ar: 'لعبة سرعة وملاحظة بصرية: التقط 3 بطاقات متطابقة أو مختلفة تماماً في كل خاصية!',
      en: 'Visual speed & pattern game: spot 3 cards that are all-same or all-different in every feature!',
    },
    description: {
      ar: 'لعبة البطاقات الشهيرة بـ 81 بطاقة فريدة (الشكل، اللون، العدد، التظليل). يتنافس 2 إلى 10 لاعبين (فردي أو فرق) في نفس اللحظة لاكتشاف "السِت" قبل الجميع!',
      en: 'The classic 81-card pattern race (shape, color, count, shading). 2 to 10 players (FFA or teams) race simultaneously to spot valid SETs first!',
    },
    minPlayers: 2,
    maxPlayers: 10,
    estimatedMinutes: '5–15',
    accentToken: 'purple',
    iconKey: 'set',
    tags: [
      { ar: '2 – 10 لاعبين', en: '2–10 Players' },
      { ar: 'سرعة وملاحظة', en: 'Speed & Focus' },
      { ar: 'بطاقات', en: 'Cards' },
    ],
  },

  modes: SET_MODES,
  defaultModeId: '4p_ffa',

  rulesSchema: [
    {
      key: 'winCondition',
      type: 'select',
      label: { ar: 'شرط نهاية الجولة', en: 'Round End Condition' },
      description: {
        ar: 'اختر متى تنتهي الجولة: بنفاد الرزمة أم بالوصول لهدف نقاط',
        en: 'Choose when a round ends: deck exhaustion or target score',
      },
      category: { ar: 'القواعد الأساسية', en: 'Core Rules' },
      defaultValue: 'deck_empty',
      options: [
        { value: 'deck_empty', label: { ar: 'نفاد الرزمة وعدم وجود سِت', en: 'Deck Empty & No SETs' } },
        { value: 'target_score', label: { ar: 'الوصول لعدد نقاط محدد', en: 'Target Score' } },
      ],
    },
    {
      key: 'targetScore',
      type: 'select',
      label: { ar: 'هدف النقاط', en: 'Target Score' },
      description: {
        ar: 'عدد النقاط المطلوب للفوز بالجولة',
        en: 'Points needed to win the round',
      },
      category: { ar: 'القواعد الأساسية', en: 'Core Rules' },
      defaultValue: 15,
      visibleWhen: { key: 'winCondition', value: 'target_score' },
      options: [
        { value: 10, label: { ar: '10 نقاط (سريع)', en: '10 Points (Quick)' } },
        { value: 15, label: { ar: '15 نقطة (متوسط)', en: '15 Points (Standard)' } },
        { value: 20, label: { ar: '20 نقطة (طويل)', en: '20 Points (Long)' } },
      ],
    },
    {
      key: 'totalRounds',
      type: 'select',
      label: { ar: 'عدد الجولات', en: 'Total Rounds' },
      description: {
        ar: 'العب جولة واحدة أو عدة جولات متتالية بمجموع النقاط',
        en: 'Play a single round or multiple cumulative rounds',
      },
      category: { ar: 'القواعد الأساسية', en: 'Core Rules' },
      defaultValue: 1,
      options: [
        { value: 1, label: { ar: 'جولة واحدة', en: '1 Round' } },
        { value: 3, label: { ar: '3 جولات', en: '3 Rounds' } },
        { value: 5, label: { ar: '5 جولات', en: '5 Rounds' } },
      ],
    },
    {
      key: 'wrongSetPenalty',
      type: 'select',
      label: { ar: 'عقوبة السِت الخاطئ', en: 'Wrong SET Penalty' },
      description: {
        ar: 'العقوبة المطبقة عند اختيار 3 بطاقات لا تشكّل سِت',
        en: 'Penalty applied when claiming an invalid SET',
      },
      category: { ar: 'العقوبات والمساعدة', en: 'Penalties & Assists' },
      defaultValue: 'minus1_freeze',
      options: [
        { value: 'minus1_freeze', label: { ar: '-1 نقطة + تجميد 3 ثوانٍ', en: '-1 pt + 3s Freeze' } },
        { value: 'minus1', label: { ar: '-1 نقطة فقط', en: '-1 pt Only' } },
        { value: 'freeze_only', label: { ar: 'تجميد 5 ثوانٍ فقط', en: '5s Freeze Only' } },
        { value: 'none', label: { ar: 'بدون عقوبة', en: 'No Penalty' } },
      ],
    },
    {
      key: 'allowNegativeScore',
      type: 'boolean',
      label: { ar: 'السماح بالنقاط السالبة', en: 'Allow Negative Scores' },
      description: {
        ar: 'إذا أُوقف، يبقى الحد الأدنى لنقاط اللاعب 0',
        en: 'If disabled, player scores never drop below 0',
      },
      category: { ar: 'العقوبات والمساعدة', en: 'Penalties & Assists' },
      defaultValue: true,
    },
    {
      key: 'autoDealWhenNoSet',
      type: 'boolean',
      label: { ar: 'إضافة 3 بطاقات تلقائياً عند عدم وجود سِت', en: 'Auto-Deal 3 Cards if No SET' },
      description: {
        ar: 'تُضاف 3 بطاقات تلقائياً إذا خلت الطاولة من أي سِت (بدلاً من الضغط يدوياً)',
        en: 'Automatically deal 3 extra cards whenever no SET exists on the board',
      },
      category: { ar: 'العقوبات والمساعدة', en: 'Penalties & Assists' },
      defaultValue: false,
    },
    {
      key: 'trainingHints',
      type: 'boolean',
      label: { ar: 'وضع التدريب (تفعيل زر تلميح)', en: 'Training Mode (Enable Hint Button)' },
      description: {
        ar: 'يُظهر زر تلميح يكشف بطاقة من سِت موجود على الطاولة',
        en: 'Shows a Hint button to highlight a card from an active SET',
      },
      category: { ar: 'العقوبات والمساعدة', en: 'Penalties & Assists' },
      defaultValue: false,
    },
  ],

  presets: [
    {
      id: 'classic',
      label: { ar: 'كلاسيكي', en: 'Classic' },
      description: {
        ar: 'نفاد الرزمة، عقوبة -1 وتجميد 3 ثوانٍ، دون تلميحات',
        en: 'Full deck, -1 pt + 3s freeze penalty, no hints',
      },
      values: {
        winCondition: 'deck_empty',
        totalRounds: 1,
        wrongSetPenalty: 'minus1_freeze',
        allowNegativeScore: true,
        autoDealWhenNoSet: false,
        trainingHints: false,
      },
    },
    {
      id: 'blitz',
      label: { ar: 'سريع (10 نقاط)', en: 'Blitz (10 pts)' },
      description: {
        ar: 'أول من يصل إلى 10 نقاط عبر 3 جولات حماسية',
        en: 'First to 10 points across 3 fast rounds',
      },
      values: {
        winCondition: 'target_score',
        targetScore: 10,
        totalRounds: 3,
        wrongSetPenalty: 'minus1_freeze',
        allowNegativeScore: false,
        autoDealWhenNoSet: true,
        trainingHints: false,
      },
    },
    {
      id: 'training',
      label: { ar: 'تدريبي / عائلي', en: 'Training / Family' },
      description: {
        ar: 'مع زر تلميح وتجميد بسيط بدون خصم نقاط',
        en: 'With Hint button, freeze-only penalty, and auto-deal',
      },
      values: {
        winCondition: 'deck_empty',
        totalRounds: 1,
        wrongSetPenalty: 'freeze_only',
        allowNegativeScore: false,
        autoDealWhenNoSet: true,
        trainingHints: true,
      },
    },
  ],

  getDefaultRules: getDefaultSetRules,
  normalizeRules: normalizeSetRules,
  createInitialState: createSetInitialState,
  applyAction: applySetAction,

  sanitizeStateForPlayer(state) {
    // Public board & shared deck count — all players see the exact same board
    return {
      ...state,
      deck: state.deck.map((c) => ({ ...c })), // small 81-card max array; or could stay as-is
    };
  },

  getCurrentTurnPlayerId() {
    // Simultaneous game — no single turn owner
    return null;
  },

  getTurnTimerSeconds() {
    return 0;
  },

  getMatchSummary(state): GameMatchSummary | null {
    if (state.phase !== 'match_over') return null;
    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = p.setsFound;
      playerBurns[p.id] = p.mistakes;
    }
    return {
      winnerPlayerIds: state.winnerPlayerIds,
      winnerTeamIndex: state.winnerTeamIndex,
      playerKills,
      playerBurns,
    };
  },
};
