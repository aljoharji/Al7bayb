import type { GamePlugin } from '../../types/game-plugin.js';
import {
  BEACH_TOWELS_MODES,
  applyBeachTowelsAction,
  createBeachTowelsInitialState,
  getDefaultBeachTowelsRules,
  handleBeachTowelsTimeout,
  normalizeBeachTowelsRules,
} from './engine.js';
import type { BeachTowelsAction, BeachTowelsRules, BeachTowelsState } from './types.js';

export * from './types.js';
export {
  BEACH_TOWELS_MODES,
  applyBeachTowelsAction,
  createBeachTowelsInitialState,
  getDefaultBeachTowelsRules,
  getLegalPlacements,
  getTowelCells,
  handleBeachTowelsTimeout,
  isPlacementLegal,
  normalizeBeachTowelsRules,
} from './engine.js';

export const BeachTowelsPlugin: GamePlugin<
  BeachTowelsState,
  BeachTowelsAction,
  BeachTowelsRules
> = {
  meta: {
    id: 'beach-towels',
    status: 'playable',
    title: { ar: 'مناشف الشاطئ', en: 'Beach Towels' },
    subtitle: {
      ar: 'ضع مناشف 1×2 عمودياً أو أفقياً وحاصر خصمك',
      en: 'Place 1×2 towels vertically or horizontally and trap rivals',
    },
    description: {
      ar: 'لعبة استراتيجية مستوحاة من الورق والقلم: يتناوب اللاعبون في وضع مناشف بطول خانتين، ومن يُحصر بلا مكان قانوني يُقصى ويفوز الأخير.',
      en: 'A clean pen-and-paper strategy duel: take turns placing 1×2 towels on the grid. If you run out of legal spots on your turn, you are eliminated!',
    },
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '5–10',
    accentToken: 'clay',
    iconKey: 'beach-towels',
    tags: [
      { ar: '2 – 4 لاعبين', en: '2–4 Players' },
      { ar: 'استراتيجية', en: 'Strategy' },
      { ar: 'ورق وقلم', en: 'Pen & Paper' },
    ],
  },

  modes: BEACH_TOWELS_MODES,
  defaultModeId: '2p_1v1',

  rulesSchema: [
    {
      key: 'gridSize',
      type: 'select',
      label: { ar: 'حجم اللوحة', en: 'Board Size' },
      description: {
        ar: 'أبعاد شبكة اللعب (الافتراضي 6×6)',
        en: 'Dimensions of the grid (default 6×6)',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: 6,
      options: [
        { value: 5, label: { ar: '5×5 (سريعة)', en: '5×5 (Quick)' } },
        { value: 6, label: { ar: '6×6 (كلاسيكية)', en: '6×6 (Classic)' } },
        { value: 7, label: { ar: '7×7 (متوسطة)', en: '7×7 (Medium)' } },
        { value: 8, label: { ar: '8×8 (طويلة)', en: '8×8 (Long)' } },
      ],
    },
    {
      key: 'directionMode',
      type: 'select',
      label: { ar: 'نظام الاتجاهات', en: 'Direction Mode' },
      description: {
        ar: 'تحديد كيف يأخذ كل لاعب اتجاهه (عمودي ↕ أو أفقي ↔)',
        en: 'How each player gets their placement direction (Vertical or Horizontal)',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: 'fixed',
      options: [
        {
          value: 'fixed',
          label: { ar: 'ثابت متناوب (عمودي / أفقي)', en: 'Fixed Alternating (V / H)' },
        },
        {
          value: 'rotate_round',
          label: { ar: 'متبدل كل جولة', en: 'Rotate Every Round' },
        },
        {
          value: 'free_choice',
          label: { ar: 'كل لاعب يختار قبل البدء', en: 'Free Choice Before Start' },
        },
      ],
    },
    {
      key: 'confirmPlacement',
      type: 'boolean',
      label: { ar: 'تأكيد قبل وضع المنشفة', en: 'Confirm before placing' },
      description: {
        ar: 'معاينة الخانتين باللمسة الأولى والتثبيت باللمسة الثانية (مريح للجوال)',
        en: 'Preview on first tap and confirm on second tap (mobile friendly)',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: true,
    },
    {
      key: 'turnTimerSeconds',
      type: 'select',
      label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
      description: {
        ar: 'عند انتهاء الوقت تُوضع منشفة عشوائية تلقائياً',
        en: 'When time runs out, a random legal towel is placed automatically',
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
      id: 'classic',
      label: { ar: 'كلاسيكي 6×6', en: 'Classic 6×6' },
      description: {
        ar: 'شبكة 6×6 باتجاهات ثابتة متناوبة ومؤقت 30 ثانية',
        en: '6×6 grid with fixed alternating directions and 30s timer',
      },
      values: {
        gridSize: 6,
        directionMode: 'fixed',
        confirmPlacement: true,
        turnTimerSeconds: 30,
        allowUndo: true,
      },
    },
    {
      id: 'rotating',
      label: { ar: 'متبدل كل جولة', en: 'Rotating Rounds' },
      description: {
        ar: 'كل لاعب يتبدل اتجاهه بين عمودي وأفقي في كل جولة',
        en: 'Each player alternates between vertical and horizontal every round',
      },
      values: {
        gridSize: 6,
        directionMode: 'rotate_round',
        confirmPlacement: true,
        turnTimerSeconds: 30,
        allowUndo: true,
      },
    },
    {
      id: 'blitz',
      label: { ar: 'سريع 5×5', en: 'Blitz 5×5' },
      description: {
        ar: 'لوحة صغيرة 5×5 مع تثبيت فوري ومؤقت 15 ثانية',
        en: 'Compact 5×5 board with instant tap and 15s timer',
      },
      values: {
        gridSize: 5,
        directionMode: 'fixed',
        confirmPlacement: false,
        turnTimerSeconds: 15,
        allowUndo: false,
      },
    },
  ],

  getDefaultRules: getDefaultBeachTowelsRules,
  normalizeRules: normalizeBeachTowelsRules,
  createInitialState: createBeachTowelsInitialState,
  applyAction: applyBeachTowelsAction,

  sanitizeStateForPlayer(state) {
    // Public board: no hidden information
    return state;
  },

  getCurrentTurnPlayerId(state) {
    if (state.phase === 'finished') return null;
    if (state.phase === 'choosing_directions') {
      const next = state.players.find((p) => p.initialDirection === null);
      return next?.id ?? null;
    }
    return state.players[state.currentTurnSeat]?.id ?? null;
  },

  getTurnTimerSeconds(rules) {
    return rules.turnTimerSeconds ?? 0;
  },

  onTurnTimeout: handleBeachTowelsTimeout,

  getMatchSummary(state) {
    if (state.phase !== 'finished') return null;
    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = p.towelsPlaced;
      playerBurns[p.id] = p.eliminated ? 1 : 0;
    }
    return {
      winnerPlayerIds: state.winnerIds,
      winnerTeamIndex: null,
      playerKills,
      playerBurns,
    };
  },
};
