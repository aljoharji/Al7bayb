import type { GamePlugin } from '../../types/game-plugin.js';
import {
  BLACK_HOLE_MODES,
  applyBlackHoleAction,
  createBlackHoleInitialState,
  getDefaultBlackHoleRules,
  handleBlackHoleTimeout,
  normalizeBlackHoleRules,
} from './engine.js';
import type { BlackHoleAction, BlackHoleRules, BlackHoleState } from './types.js';

export * from './types.js';
export {
  BLACK_HOLE_MODES,
  INITIAL_NUMBERS,
  PYRAMID_ROWS,
  TOTAL_CELLS,
  applyBlackHoleAction,
  createBlackHoleInitialState,
  getAdjacentCellIndices,
  getDefaultBlackHoleRules,
  handleBlackHoleTimeout,
  indexToRowCol,
  normalizeBlackHoleRules,
  rowColToIndex,
} from './engine.js';

export const BlackHolePlugin: GamePlugin<BlackHoleState, BlackHoleAction, BlackHoleRules> = {
  meta: {
    id: 'black-hole',
    status: 'playable',
    title: { ar: 'الثقب الأسود', en: 'Black Hole' },
    subtitle: {
      ar: 'وزّع أرقامك حول الهرم — والمجموع حول الثقب الأسود يحسم الفوز',
      en: 'Place numbers 1–10 in the pyramid — the sum around the final Black Hole decides the winner',
    },
    description: {
      ar: 'لعبة استراتيجية ثنائية اللاعبين على هرم من 21 خانة: يتناوب اللاعبان على وضع أرقامهم من 1 إلى 10، وتبقى الخانة الأخيرة ثقباً أسود يُحسب عنده مجموع الأرقام المجاورة لكل لاعب.',
      en: 'A two-player strategy duel on a 21-cell pyramid: alternate placing numbers 1 to 10 until one empty Black Hole remains, then total each player’s adjacent numbers.',
    },
    minPlayers: 2,
    maxPlayers: 2,
    estimatedMinutes: '5–10',
    accentToken: 'slate',
    iconKey: 'black-hole',
    tags: [
      { ar: 'لاعبان (1v1)', en: '2 Players (1v1)' },
      { ar: 'استراتيجية', en: 'Strategy' },
      { ar: 'أرقام وهرم', en: 'Numbers & Pyramid' },
    ],
  },

  modes: BLACK_HOLE_MODES,
  defaultModeId: '2p_1v1',

  rulesSchema: [
    {
      key: 'orderMode',
      type: 'select',
      label: { ar: 'ترتيب وضع الأرقام', en: 'Number Placement Order' },
      description: {
        ar: 'تسلسلي: يضع اللاعب أرقامه من 1 إلى 10 بالترتيب، أو اختيار حر من المتبقي',
        en: 'Sequential: place 1 to 10 in order, or Free Choice: pick any remaining number',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: 'sequential',
      options: [
        { value: 'sequential', label: { ar: 'تسلسلي (1 إلى 10)', en: 'Sequential (1 → 10)' } },
        { value: 'free', label: { ar: 'اختيار حر من المتبقي', en: 'Free Choice' } },
      ],
    },
    {
      key: 'winCondition',
      type: 'select',
      label: { ar: 'شرط الفوز حول الثقب الأسود', en: 'Win Condition' },
      description: {
        ar: 'تحديد ما إذا كان الفائز هو صاحب المجموع الأعلى أم الأقل حول الخانة الفارغة الأخيرة',
        en: 'Choose whether the highest or lowest sum around the Black Hole wins',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: 'highest',
      options: [
        { value: 'highest', label: { ar: 'المجموع الأعلى يفوز', en: 'Highest Sum Wins' } },
        { value: 'lowest', label: { ar: 'المجموع الأقل يفوز', en: 'Lowest Sum Wins' } },
      ],
    },
    {
      key: 'confirmPlacement',
      type: 'boolean',
      label: { ar: 'تأكيد قبل وضع الرقم', en: 'Confirm before placing' },
      description: {
        ar: 'معاينة الخانة المختارة ثم الضغط للتأكيد (مفيد لشاشات الجوال)',
        en: 'Preview the selected cell and tap confirm (helpful on mobile)',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: false,
    },
    {
      key: 'turnTimerSeconds',
      type: 'select',
      label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
      description: {
        ar: 'عند انتهاء الوقت يوضع الرقم المتاح تلقائياً في خانة عشوائية ليستمر اللعب',
        en: 'When time runs out, an available number is placed in a random empty cell',
      },
      category: { ar: 'الجلسة والمؤقت', en: 'Session & Timer' },
      defaultValue: 30,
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
        ar: 'إمكانية طلب التراجع عن آخر حركة بموافقة اللاعبين',
        en: 'Allow requesting an undo of the last move with player approval',
      },
      category: { ar: 'الجلسة والمؤقت', en: 'Session & Timer' },
      defaultValue: true,
    },
  ],

  presets: [
    {
      id: 'classic_black_hole',
      label: { ar: 'الإعداد القياسي', en: 'Standard Black Hole' },
      description: {
        ar: 'ترتيب تسلسلي (1 إلى 10)، المجموع الأعلى يفوز، ومؤقت 30 ثانية',
        en: 'Sequential order (1–10), highest sum wins, and 30s turn timer',
      },
      values: {
        orderMode: 'sequential',
        winCondition: 'highest',
        confirmPlacement: false,
        turnTimerSeconds: 30,
        allowUndo: true,
      },
    },
  ],

  getDefaultRules: getDefaultBlackHoleRules,
  normalizeRules: normalizeBlackHoleRules,
  createInitialState: createBlackHoleInitialState,
  applyAction: applyBlackHoleAction,

  sanitizeStateForPlayer(state) {
    // Public board: no hidden information
    return state;
  },

  getCurrentTurnPlayerId(state) {
    if (state.phase === 'finished') return null;
    return state.players[state.currentTurnSeat]?.id ?? null;
  },

  getTurnTimerSeconds(rules) {
    return rules.turnTimerSeconds ?? 0;
  },

  onTurnTimeout: handleBlackHoleTimeout,

  getMatchSummary(state) {
    if (state.phase !== 'finished') return null;
    const winnerPlayerIds = state.winnerSeats
      .map((s) => state.players[s]?.id)
      .filter((id): id is string => Boolean(id));
    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = p.score;
      playerBurns[p.id] = 0;
    }
    return {
      winnerPlayerIds,
      winnerTeamIndex: state.winnerTeamIndex,
      playerKills,
      playerBurns,
    };
  },
};
