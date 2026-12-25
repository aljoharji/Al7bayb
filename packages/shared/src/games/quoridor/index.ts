import type { GamePlugin } from '../../types/game-plugin.js';
import {
  QUORIDOR_MODES,
  applyQuoridorAction,
  canPlaceWall,
  createQuoridorInitialState,
  getDefaultQuoridorRules,
  getShortestDistanceToGoal,
  getValidPawnMoves,
  handleQuoridorTimeout,
  hasPathToGoal,
  isBlockedByWall,
  normalizeQuoridorRules,
} from './engine.js';
import type { QuoridorAction, QuoridorRules, QuoridorState } from './types.js';

export * from './types.js';
export {
  QUORIDOR_MODES,
  applyQuoridorAction,
  canPlaceWall,
  createQuoridorInitialState,
  getDefaultQuoridorRules,
  getShortestDistanceToGoal,
  getValidPawnMoves,
  handleQuoridorTimeout,
  hasPathToGoal,
  isBlockedByWall,
  normalizeQuoridorRules,
} from './engine.js';

export const QuoridorPlugin: GamePlugin<QuoridorState, QuoridorAction, QuoridorRules> = {
  meta: {
    id: 'quoridor',
    status: 'playable',
    title: { ar: 'الحواجز', en: 'Al-Hawajez (Quoridor)' },
    subtitle: {
      ar: 'اقطع المسار على خصمك بالجدران ووصل للضفة المقابلة أولاً',
      en: 'Outsmart rivals with walls and race to the opposite edge',
    },
    description: {
      ar: 'لعبة الذكاء والحواجز الشهيرة: في دورك إما تحرك جنديك خطوة واحدة أو تضع جداراً لإغلاق الطريق. ممنوع حبس أي لاعب بالكامل — يجب ترك ممر واحد على الأقل!',
      en: 'Classic tactical maze race: on your turn move your pawn one step or place a 2-cell wall to block rivals. You may never completely trap any player!',
    },
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '10–20',
    accentToken: 'slate',
    iconKey: 'quoridor',
    tags: [
      { ar: '2 – 4 لاعبين', en: '2–4 Players' },
      { ar: 'تحدي ذكاء', en: 'Strategy' },
      { ar: 'قوانين مرنة', en: 'Custom Rules' },
    ],
  },

  modes: QUORIDOR_MODES,
  defaultModeId: '2p_1v1',

  rulesSchema: [
    {
      key: 'gridSize',
      type: 'select',
      label: { ar: 'حجم اللوحة', en: 'Board Size' },
      description: {
        ar: '9×9 هو الحجم القياسي الرسمي (7×7 لجولة أسرع أو 11×11 لأطول)',
        en: '9×9 is the official standard (7×7 for quick games, 11×11 for longer ones)',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: 9,
      options: [
        { value: 7, label: { ar: '7×7 (سريع)', en: '7×7 (Quick)' } },
        { value: 9, label: { ar: '9×9 (قياسي)', en: '9×9 (Standard)' } },
        { value: 11, label: { ar: '11×11 (كبير)', en: '11×11 (Large)' } },
      ],
    },
    {
      key: 'wallsPerPlayer',
      type: 'select',
      label: { ar: 'عدد الجدران لكل لاعب', en: 'Walls per Player' },
      description: {
        ar: 'القياسي يعطي 10 جدران للاعبين و5 جدران لأربعة لاعبين',
        en: 'Standard gives 10 walls in 2P and 5 walls in 4P',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: 'standard',
      options: [
        { value: 'standard', label: { ar: 'قياسي (10 للاعبين / 5 لأربعة)', en: 'Standard (10 for 2P / 5 for 4P)' } },
        { value: 6, label: { ar: '6 جدران', en: '6 Walls' } },
        { value: 8, label: { ar: '8 جدران', en: '8 Walls' } },
        { value: 10, label: { ar: '10 جدران', en: '10 Walls' } },
        { value: 12, label: { ar: '12 جدار', en: '12 Walls' } },
      ],
    },
    {
      key: 'allowDiagonalJump',
      type: 'boolean',
      label: { ar: 'القفز القطري عند وجود جدار خلف الخصم', en: 'Diagonal jump when blocked behind' },
      description: {
        ar: 'قانون كوريدور القياسي: إذا كان خلف الخصم جدار أو حافة، يمكنك القفز بجانبه قطرياً',
        en: 'Standard Quoridor rule: jump diagonally beside an adjacent opponent if a wall or edge blocks straight jump',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: true,
    },
    {
      key: 'teamWinCondition',
      type: 'select',
      teamsOnly: true,
      label: { ar: 'شرط فوز الفريق (2 ضد 2)', en: 'Team Win Condition (2v2)' },
      description: {
        ar: 'هل يكفي وصول أول لاعب من الفريق أم يجب وصول كلا اللاعبين؟',
        en: 'Win as soon as the first teammate reaches their goal, or require both teammates',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: 'first',
      options: [
        { value: 'first', label: { ar: 'أول لاعب من الفريق يصل يفوز', en: 'First teammate to reach wins' } },
        { value: 'all', label: { ar: 'وصول جميع لاعبي الفريق', en: 'Both teammates must reach' } },
      ],
    },
    {
      key: 'confirmMoveOrWall',
      type: 'boolean',
      label: { ar: 'تأكيد النقرة قبل التنفيذ', en: 'Confirm tap before placing wall/moving' },
      description: {
        ar: 'معاينة الجدار أو الحركة ثم الضغط للتأكيد (مفيد لشاشات الجوال)',
        en: 'Preview wall or move first and tap confirm (helpful on mobile)',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: false,
    },
    {
      key: 'turnTimerSeconds',
      type: 'select',
      label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
      description: {
        ar: 'عند انتهاء الوقت يتحرك الجندي تلقائياً خطوة نحو أقصر مسار لهدفه',
        en: 'When time runs out, pawn automatically moves 1 step along shortest path',
      },
      category: { ar: 'الجلسة والمؤقت', en: 'Session & Timer' },
      defaultValue: 30,
      options: [
        { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
        { value: 15, label: { ar: '15 ثانية', en: '15s' } },
        { value: 30, label: { ar: '30 ثانية', en: '30s' } },
        { value: 45, label: { ar: '45 ثانية', en: '45s' } },
        { value: 60, label: { ar: '60 ثانية', en: '60s' } },
        { value: 90, label: { ar: '90 ثانية', en: '90s' } },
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
      label: { ar: 'قياسي رسمي (9×9)', en: 'Official Classic (9×9)' },
      description: {
        ar: 'القوانين الرسمية كاملة: 9×9، 10 جدران للاعبين، قفز قطري ومؤقت 30 ثانية',
        en: 'Official rules: 9×9 grid, 10 walls (2P), diagonal jump, 30s timer',
      },
      values: {
        gridSize: 9,
        wallsPerPlayer: 'standard',
        allowDiagonalJump: true,
        teamWinCondition: 'first',
        confirmMoveOrWall: false,
        turnTimerSeconds: 30,
        allowUndo: true,
      },
    },
    {
      id: 'blitz',
      label: { ar: 'سريع (7×7)', en: 'Blitz (7×7)' },
      description: {
        ar: 'لوحة أصغر 7×7 مع 6 جدران ومؤقت 15 ثانية لجولات حماسية سريعة',
        en: 'Compact 7×7 board, 6 walls each, and a snappy 15s turn timer',
      },
      values: {
        gridSize: 7,
        wallsPerPlayer: 6,
        allowDiagonalJump: true,
        teamWinCondition: 'first',
        confirmMoveOrWall: false,
        turnTimerSeconds: 15,
        allowUndo: false,
      },
    },
    {
      id: 'tactical',
      label: { ar: 'تكتيكي مفتوح', en: 'Deep Tactical' },
      description: {
        ar: '12 جداراً لكل لاعب مع مؤقت 60 ثانية للتخطيط العميق',
        en: '12 walls each with 60s timer for deep maze building',
      },
      values: {
        gridSize: 9,
        wallsPerPlayer: 12,
        allowDiagonalJump: true,
        teamWinCondition: 'all',
        confirmMoveOrWall: true,
        turnTimerSeconds: 60,
        allowUndo: true,
      },
    },
  ],

  getDefaultRules: getDefaultQuoridorRules,
  normalizeRules: normalizeQuoridorRules,
  createInitialState: createQuoridorInitialState,
  applyAction: applyQuoridorAction,

  sanitizeStateForPlayer(state: QuoridorState): QuoridorState {
    // Open information board game: all players see the full board
    return state;
  },

  getCurrentTurnPlayerId(state: QuoridorState): string | null {
    if (state.phase === 'finished') return null;
    return state.players[state.currentTurnSeat]?.id ?? null;
  },

  getTurnTimerSeconds(rules: QuoridorRules): number {
    return Number(rules.turnTimerSeconds) || 0;
  },

  onTurnTimeout: handleQuoridorTimeout,

  getMatchSummary(state: QuoridorState) {
    if (state.phase !== 'finished') return null;
    const winnerPlayerIds = state.winnerSeats
      .map((s) => state.players[s]?.id)
      .filter((id): id is string => Boolean(id));
    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = 0;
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
