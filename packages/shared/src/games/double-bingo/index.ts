import type { GamePlugin } from '../../types/game-plugin.js';
import {
  DOUBLE_BINGO_MODES,
  applyDoubleBingoAction,
  createDoubleBingoInitialState,
  getDefaultDoubleBingoRules,
  handleDoubleBingoTimeout,
  normalizeDoubleBingoRules,
  sanitizeDoubleBingoState,
} from './engine.js';
import type { DoubleBingoAction, DoubleBingoRules, DoubleBingoState } from './types.js';

export * from './types.js';
export {
  ALL_BINGO_LINES,
  COLOR_PAIRS,
  DOUBLE_BINGO_MODES,
  applyDoubleBingoAction,
  computeCompletedLines,
  createDoubleBingoInitialState,
  generateShuffledBoard,
  getDefaultDoubleBingoRules,
  handleDoubleBingoTimeout,
  normalizeDoubleBingoRules,
  sanitizeDoubleBingoState,
} from './engine.js';

export const DoubleBingoPlugin: GamePlugin<DoubleBingoState, DoubleBingoAction, DoubleBingoRules> = {
  meta: {
    id: 'double-bingo',
    status: 'playable',
    title: { ar: 'تحدّي البينغو المزدوج', en: 'Double Bingo' },
    subtitle: {
      ar: 'لوحات سرّية وأرقام مشتركة — أول من يكمل خطّين يفوز!',
      en: 'Secret boards, shared numbers — first to complete 2 lines wins!',
    },
    description: {
      ar: 'لعبة استراتيجية وحظ ثنائية اللاعبين: يمتلك كل لاعب لوحة 5×5 سرّية بأرقام من 1 إلى 25. يتناوب اللاعبان في اختيار الأرقام، فيُشطب الرقم في اللوحتين معاً، وأول من يكمل خطّين (بينغو مزدوج) يفوز بالمباراة!',
      en: 'A two-player strategy & luck duel: each player has a secret 5×5 board of numbers 1–25. Take turns calling numbers—marked on both boards simultaneously—and be the first to complete 2 lines!',
    },
    minPlayers: 2,
    maxPlayers: 2,
    estimatedMinutes: '5–10',
    accentToken: 'slate',
    iconKey: 'double-bingo',
    tags: [
      { ar: 'لاعبان (1v1)', en: '2 Players (1v1)' },
      { ar: 'استراتيجية وحظ', en: 'Strategy & Luck' },
      { ar: 'معلومات سرية', en: 'Hidden Boards' },
    ],
  },

  modes: DOUBLE_BINGO_MODES,
  defaultModeId: '2p_1v1',

  rulesSchema: [
    {
      key: 'winningLines',
      type: 'select',
      label: { ar: 'عدد الخطوط المطلوبة للفوز', en: 'Lines Required to Win' },
      description: {
        ar: 'حدد عدد خطوط البينغو (أفقي، رأسي، أو قطري) المطلوب إكمالها للفوز',
        en: 'Choose how many completed lines (row, column, or diagonal) win the match',
      },
      category: { ar: 'قوانين الفوز', en: 'Win Rules' },
      defaultValue: 2,
      options: [
        { value: 1, label: { ar: 'خط واحد (1 بينغو — سريع)', en: '1 Line (Quick)' } },
        { value: 2, label: { ar: 'خطّان (2 بينغو — قياسي)', en: '2 Lines (Double Bingo)' } },
        { value: 3, label: { ar: '3 خطوط (3 بينغو)', en: '3 Lines' } },
        { value: 5, label: { ar: '5 خطوط (BINGO كاملة)', en: '5 Lines (Full BINGO)' } },
      ],
    },
    {
      key: 'colorPair',
      type: 'select',
      label: { ar: 'ألوان اللاعبين', en: 'Player Colors' },
      description: {
        ar: 'اختر ألوان التمييز البصري للاعب الأول والثاني',
        en: 'Choose the visual color pair for Player 1 and Player 2',
      },
      category: { ar: 'المظهر والخصوصية', en: 'Appearance & Privacy' },
      defaultValue: 'blue_red',
      options: [
        { value: 'blue_red', label: { ar: 'أزرق وأحمر (كلاسيكي)', en: 'Blue & Red (Classic)' } },
        { value: 'emerald_amber', label: { ar: 'أخضر وذهبي', en: 'Emerald & Amber' } },
        { value: 'purple_orange', label: { ar: 'بنفسجي وبرتقالي', en: 'Purple & Orange' } },
        { value: 'cyan_pink', label: { ar: 'سماوي ووردي', en: 'Cyan & Pink' } },
      ],
    },
    {
      key: 'privacyMode',
      type: 'select',
      label: { ar: 'آلية إخفاء اللوحة (اللعب المحلي)', en: 'Local Privacy Mode' },
      description: {
        ar: 'ستار انتقالي تلقائي بين الأدوار أو زر إخفاء وإظهار يدوي',
        en: 'Automatic transition curtain between turns or manual hide/show toggle',
      },
      category: { ar: 'المظهر والخصوصية', en: 'Appearance & Privacy' },
      defaultValue: 'curtain',
      options: [
        { value: 'curtain', label: { ar: 'ستار انتقالي بين الأدوار (موصى به)', en: 'Turn Transition Curtain (Recommended)' } },
        { value: 'manual', label: { ar: 'زر إخفاء/إظهار يدوي', en: 'Manual Hide/Show Toggle' } },
      ],
    },
    {
      key: 'turnTimerSeconds',
      type: 'select',
      label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
      description: {
        ar: 'عند انتهاء الوقت يتم اختيار رقم متاح تلقائياً',
        en: 'When time runs out, an available number is picked automatically',
      },
      category: { ar: 'الجلسة والمؤقت', en: 'Session & Timer' },
      defaultValue: 0,
      options: [
        { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
        { value: 15, label: { ar: '15 ثانية', en: '15s' } },
        { value: 30, label: { ar: '30 ثانية', en: '30s' } },
        { value: 45, label: { ar: '45 ثانية', en: '45s' } },
        { value: 60, label: { ar: '60 ثانية', en: '60s' } },
      ],
    },
    {
      key: 'allowUndo',
      type: 'boolean',
      label: { ar: 'السماح بالتراجع (Undo)', en: 'Allow Undo' },
      description: {
        ar: 'إمكانية طلب التراجع عن آخر رقم بموافقة اللاعبين',
        en: 'Allow requesting an undo of the last pick with player approval',
      },
      category: { ar: 'الجلسة والمؤقت', en: 'Session & Timer' },
      defaultValue: true,
    },
  ],

  presets: [
    {
      id: 'classic_double_bingo',
      label: { ar: 'تحدي البينغو المزدوج (قياسي)', en: 'Classic Double Bingo' },
      description: {
        ar: 'الفوز بخطّين، أزرق وأحمر، وستار انتقالي بين الأدوار',
        en: '2 lines to win, Blue & Red, and turn transition curtain',
      },
      values: {
        winningLines: 2,
        colorPair: 'blue_red',
        privacyMode: 'curtain',
        turnTimerSeconds: 0,
        allowUndo: true,
      },
    },
    {
      id: 'full_bingo',
      label: { ar: 'BINGO كاملة (5 خطوط)', en: 'Full BINGO (5 Lines)' },
      description: {
        ar: 'تحدي أطول لإكمال جميع حروف BINGO الخمسة',
        en: 'Longer match to light up all 5 BINGO letters',
      },
      values: {
        winningLines: 5,
        colorPair: 'blue_red',
        privacyMode: 'curtain',
        turnTimerSeconds: 30,
        allowUndo: true,
      },
    },
  ],

  getDefaultRules: getDefaultDoubleBingoRules,
  normalizeRules: normalizeDoubleBingoRules,
  createInitialState: createDoubleBingoInitialState,
  applyAction: applyDoubleBingoAction,
  sanitizeStateForPlayer: sanitizeDoubleBingoState,

  getCurrentTurnPlayerId(state) {
    if (state.phase === 'finished') return null;
    return state.players[state.currentTurnSeat]?.id ?? null;
  },

  getTurnTimerSeconds(rules) {
    return rules.turnTimerSeconds;
  },

  onTurnTimeout: handleDoubleBingoTimeout,

  getMatchSummary(state) {
    if (state.phase !== 'finished') return null;
    return {
      winnerPlayerIds: state.winnerPlayerIds,
      winnerTeamIndex: null,
      playerKills: {
        [state.players[0].id]: state.players[0].completedLines.length,
        [state.players[1].id]: state.players[1].completedLines.length,
      },
      playerBurns: {},
    };
  },
};
