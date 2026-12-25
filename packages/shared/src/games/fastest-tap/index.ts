import type { GamePlugin } from '../../types/game-plugin.js';
import {
  FASTEST_TAP_MODES,
  applyFastestTapAction,
  createFastestTapInitialState,
  getDefaultFastestTapRules,
  normalizeFastestTapRules,
} from './engine.js';
import type { FastestTapAction, FastestTapRules, FastestTapState } from './types.js';

export * from './types.js';
export {
  FASTEST_TAP_MODES,
  applyFastestTapAction,
  createFastestTapInitialState,
  getDefaultFastestTapRules,
  normalizeFastestTapRules,
} from './engine.js';

export const FastestTapPlugin: GamePlugin<FastestTapState, FastestTapAction, FastestTapRules> = {
  meta: {
    id: 'fastest-tap',
    status: 'playable',
    title: { ar: 'أسرع لمسة', en: 'Fastest Tap' },
    subtitle: {
      ar: 'ابحث عن الرقم المطلوب في لوحتك واضغطه قبل الجميع!',
      en: 'Spot the target number on your board and tap it first!',
    },
    description: {
      ar: 'لعبة سرعة وتركيز جماعية لـ 2 أو 4 لاعبين حول جهاز واحد أو أونلاين: تتطابق الأرقام في جميع اللوحات بترتيب عشوائي مختلف، ومن يضغط الرقم الظاهر في المنتصف أولاً يفوز بالنقطة!',
      en: 'A fast-paced multiplayer speed & focus game for 2 or 4 players: everyone shares the exact same numbers in different random layouts — first to tap the center target wins the point!',
    },
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '2–5',
    accentToken: 'ochre',
    iconKey: 'fastest-tap',
    tags: [
      { ar: '2 – 4 لاعبين', en: '2–4 Players' },
      { ar: 'سرعة وتركيز', en: 'Speed & Focus' },
      { ar: 'لمس متعدد', en: 'Multi-Touch' },
    ],
  },

  modes: FASTEST_TAP_MODES,
  defaultModeId: '4p_ffa',

  rulesSchema: [
    {
      key: 'gridSize',
      type: 'select',
      label: { ar: 'حجم الشبكة', en: 'Grid Size' },
      description: {
        ar: '4×4 (16 خانة) أو 5×5 (25 خانة) لتحدي أكبر',
        en: '4×4 (16 cells) or 5×5 (25 cells) for a bigger challenge',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: '4x4',
      options: [
        { value: '4x4', label: { ar: '4 × 4 (16 خانة)', en: '4 × 4 (16 cells)' } },
        { value: '5x5', label: { ar: '5 × 5 (25 خانة)', en: '5 × 5 (25 cells)' } },
      ],
    },
    {
      key: 'numberPool',
      type: 'select',
      label: { ar: 'نطاق الأرقام', en: 'Number Range' },
      description: {
        ar: 'عشوائية من نطاق أوسع (1–25 أو 1–40) أو متسلسلة من 1',
        en: 'Random subset from a wider range (1–25 / 1–40) or sequential from 1',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: 'wide_random',
      options: [
        { value: 'wide_random', label: { ar: 'عشوائية (1–25 / 1–40)', en: 'Wide Random (1–25 / 1–40)' } },
        { value: 'sequential', label: { ar: 'متسلسلة (1–16 / 1–25)', en: 'Sequential (1–16 / 1–25)' } },
      ],
    },
    {
      key: 'winCondition',
      type: 'select',
      label: { ar: 'شرط الفوز', en: 'Win Condition' },
      description: {
        ar: 'إكمال جميع الأرقام في اللوحة أو الوصول إلى عدد نقاط محدد',
        en: 'Find all numbers on the board or race to a target score',
      },
      category: { ar: 'قوانين المباراة', en: 'Match Rules' },
      defaultValue: 'all_numbers',
      options: [
        { value: 'all_numbers', label: { ar: 'إكمال جميع الأرقام', en: 'All Numbers' } },
        { value: 'target_score', label: { ar: 'أول من يصل لعدد نقاط', en: 'First to Target Score' } },
      ],
    },
    {
      key: 'targetScore',
      type: 'select',
      label: { ar: 'نقاط الفوز (عند تفعيل نظام النقاط)', en: 'Target Score' },
      description: {
        ar: 'عدد النقاط المطلوبة للفوز عند اختيار نظام النقاط',
        en: 'Points needed to win when Target Score mode is selected',
      },
      category: { ar: 'قوانين المباراة', en: 'Match Rules' },
      defaultValue: 10,
      options: [
        { value: 5, label: { ar: '5 نقاط', en: '5 Points' } },
        { value: 8, label: { ar: '8 نقاط', en: '8 Points' } },
        { value: 10, label: { ar: '10 نقاط', en: '10 Points' } },
        { value: 12, label: { ar: '12 نقطة', en: '12 Points' } },
        { value: 15, label: { ar: '15 نقطة', en: '15 Points' } },
      ],
    },
    {
      key: 'wrongTapPenalty',
      type: 'select',
      label: { ar: 'عقوبة الضغط الخاطئ', en: 'Wrong Tap Penalty' },
      description: {
        ar: 'تجميد لوحة اللاعب لثانية واحدة، أو خصم نقطة، أو بدون عقوبة',
        en: 'Freeze player board for 1s, deduct 1 point, or no penalty',
      },
      category: { ar: 'قوانين المباراة', en: 'Match Rules' },
      defaultValue: 'freeze',
      options: [
        { value: 'freeze', label: { ar: 'تجميد اللوحة (1 ثانية)', en: 'Freeze Board (1s)' } },
        { value: 'deduct', label: { ar: 'خصم نقطة واحدة', en: 'Deduct 1 Point' } },
        { value: 'none', label: { ar: 'بدون عقوبة', en: 'No Penalty' } },
      ],
    },
  ],

  presets: [
    {
      id: 'classic_4x4',
      label: { ar: 'الكلاسيكي السريع (4×4)', en: 'Classic Rush (4×4)' },
      description: {
        ar: 'شبكة 4×4 بأرقام عشوائية من 1–25 وتجميد ثانية عند الخطأ',
        en: '4×4 grid with random numbers 1–25 and 1s freeze penalty',
      },
      values: {
        gridSize: '4x4',
        numberPool: 'wide_random',
        winCondition: 'all_numbers',
        targetScore: 10,
        wrongTapPenalty: 'freeze',
      },
    },
    {
      id: 'pro_5x5',
      label: { ar: 'تحدي المحترفين (5×5)', en: 'Pro Challenge (5×5)' },
      description: {
        ar: 'شبكة 5×5 بأرقام من 1–40 وأول من يصل إلى 12 نقطة',
        en: '5×5 grid (1–40) and first to 12 points',
      },
      values: {
        gridSize: '5x5',
        numberPool: 'wide_random',
        winCondition: 'target_score',
        targetScore: 12,
        wrongTapPenalty: 'deduct',
      },
    },
  ],

  getDefaultRules: getDefaultFastestTapRules,
  normalizeRules: normalizeFastestTapRules,
  createInitialState: createFastestTapInitialState,
  applyAction: applyFastestTapAction,

  sanitizeStateForPlayer(state) {
    return state;
  },

  getCurrentTurnPlayerId() {
    // Simultaneous real-time game: no single turn owner
    return null;
  },

  getTurnTimerSeconds() {
    return 0;
  },

  getMatchSummary(state) {
    if (state.phase !== 'finished') return null;
    const winnerPlayerIds = state.winnerSeats
      .map((s) => state.players[s]?.id)
      .filter((id): id is string => Boolean(id));
    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = p.score;
      playerBurns[p.id] = p.wrongTaps;
    }
    return {
      winnerPlayerIds,
      winnerTeamIndex: state.winnerTeamIndex,
      playerKills,
      playerBurns,
    };
  },
};
