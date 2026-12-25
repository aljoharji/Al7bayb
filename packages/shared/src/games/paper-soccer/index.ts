import type { GamePlugin } from '../../types/game-plugin.js';
import {
  PAPER_SOCCER_MODES,
  applyPaperSoccerAction,
  createPaperSoccerInitialState,
  getDefaultPaperSoccerRules,
  handlePaperSoccerTimeout,
  normalizePaperSoccerRules,
} from './engine.js';
import type { PaperSoccerAction, PaperSoccerRules, PaperSoccerState } from './types.js';

export * from './types.js';
export {
  PAPER_SOCCER_MODES,
  applyPaperSoccerAction,
  createPaperSoccerInitialState,
  getAvailableMoves,
  getDefaultPaperSoccerRules,
  handlePaperSoccerTimeout,
  isBoundaryWallSegment,
  isBottomGoalNode,
  isTopGoalNode,
  isWallNode,
  normalizePaperSoccerRules,
  parseBoardSize,
  pointKey,
  segmentKey,
} from './engine.js';

export const PaperSoccerPlugin: GamePlugin<
  PaperSoccerState,
  PaperSoccerAction,
  PaperSoccerRules
> = {
  meta: {
    id: 'paper-soccer',
    status: 'playable',
    title: { ar: 'كرة القدم بالخطوط', en: 'Paper Soccer' },
    subtitle: {
      ar: 'اسحب الخطوط وارتد على الشبكة لتسجيل الهدف',
      en: 'Draw lines, bounce off nodes, and score in your rival’s goal',
    },
    description: {
      ar: 'لعبة الورقة والقلم الكلاسيكية: حرّك الكرة بخط مستقيم في 8 اتجاهات، واستغل الارتداد على الجدران والخطوط المتقاطعة لصناعة هجمات متتالية.',
      en: 'Classic pen-and-paper football: draw 8-directional lines from the ball, chain bonus moves off walls and intersections, and score!',
    },
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '5–15',
    accentToken: 'emerald',
    iconKey: 'paper-soccer',
    tags: [
      { ar: '1 ضد 1 / 2 ضد 2', en: '1v1 / 2v2' },
      { ar: 'ورقة وقلم', en: 'Pen & Paper' },
      { ar: 'تكتيكية', en: 'Tactical' },
    ],
  },

  modes: PAPER_SOCCER_MODES,
  defaultModeId: '2p_1v1',

  rulesSchema: [
    {
      key: 'boardSize',
      type: 'select',
      label: { ar: 'مقاس الملعب', en: 'Pitch Size' },
      description: {
        ar: 'عدد المربعات داخل إطار الملعب (8×10 هو المقاس الكلاسيكي)',
        en: 'Number of grid squares inside the pitch border (8×10 is classic)',
      },
      category: { ar: 'إعدادات الملعب', en: 'Pitch Settings' },
      defaultValue: '8x10',
      options: [
        { value: '8x10', label: { ar: '8×10 (كلاسيكي)', en: '8×10 (Classic)' } },
        { value: '10x12', label: { ar: '10×12 (متوسط)', en: '10×12 (Medium)' } },
        { value: '12x14', label: { ar: '12×14 (كبير)', en: '12×14 (Large)' } },
      ],
    },
    {
      key: 'bounceOnWall',
      type: 'boolean',
      label: { ar: 'حركة إضافية عند لمس الجدار', en: 'Bonus move on wall bounce' },
      description: {
        ar: 'عند لمس حدود الملعب السوداء تحصل على حركة ارتداد إضافية فوراً',
        en: 'Touching the pitch boundary wall grants an immediate bonus move',
      },
      category: { ar: 'قوانين الحركة', en: 'Movement Rules' },
      defaultValue: true,
    },
    {
      key: 'bounceOnCross',
      type: 'boolean',
      label: { ar: 'حركة إضافية عند تقاطع X قطري', en: 'Bonus move on diagonal cross' },
      description: {
        ar: 'عند عبور خط قطري مرسوم مسبقاً داخل نفس المربع تحصل على حركة إضافية',
        en: 'Crossing an existing diagonal inside the same square grants a bonus move',
      },
      category: { ar: 'قوانين الحركة', en: 'Movement Rules' },
      defaultValue: true,
    },
    {
      key: 'showHintsByDefault',
      type: 'boolean',
      label: { ar: 'إظهار تلميحات الحركة افتراضياً', en: 'Show move hints by default' },
      description: {
        ar: 'تظليل النقاط المتاحة للحركة التالية (يمكن تبديلها أثناء اللعب)',
        en: 'Highlight valid next intersections (can be toggled in-game)',
      },
      category: { ar: 'مساعدة بصرية', en: 'Visual Assists' },
      defaultValue: true,
    },
    {
      key: 'turnTimerSeconds',
      type: 'select',
      label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
      description: {
        ar: 'عند انتهاء الوقت تُلعب حركة عشوائية قانونية تلقائياً',
        en: 'When time runs out, a random legal move is played automatically',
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
      label: { ar: 'كلاسيكي (8×10)', en: 'Classic (8×10)' },
      description: {
        ar: 'الملعب الكلاسيكي مع ارتداد الجدران والتقاطعات',
        en: 'Classic 8×10 pitch with wall and diagonal cross bounces',
      },
      values: {
        boardSize: '8x10',
        bounceOnWall: true,
        bounceOnCross: true,
        showHintsByDefault: true,
        turnTimerSeconds: 30,
        allowUndo: true,
      },
    },
    {
      id: 'large_tactical',
      label: { ar: 'ملعب كبير (12×14)', en: 'Large Pitch (12×14)' },
      description: {
        ar: 'مساحة أكبر لبناء الهجمات والتكتيكات الطويلة',
        en: 'Larger 12×14 pitch for deeper tactical chains',
      },
      values: {
        boardSize: '12x14',
        bounceOnWall: true,
        bounceOnCross: true,
        showHintsByDefault: true,
        turnTimerSeconds: 45,
        allowUndo: true,
      },
    },
    {
      id: 'hardcore',
      label: { ar: 'تحدي سريع (بدون ارتداد جدار)', en: 'Speed Challenge (No Wall Bounce)' },
      description: {
        ar: '15 ثانية للدور، الارتداد فقط على النقاط والتقاطعات',
        en: '15s turn timer, bonus moves only on visited nodes and crosses',
      },
      values: {
        boardSize: '8x10',
        bounceOnWall: false,
        bounceOnCross: true,
        showHintsByDefault: false,
        turnTimerSeconds: 15,
        allowUndo: false,
      },
    },
  ],

  getDefaultRules: getDefaultPaperSoccerRules,
  normalizeRules: normalizePaperSoccerRules,
  createInitialState: createPaperSoccerInitialState,
  applyAction: applyPaperSoccerAction,

  sanitizeStateForPlayer(state) {
    return state;
  },

  getCurrentTurnPlayerId(state) {
    if (state.phase !== 'playing') return null;
    return state.players[state.currentTurnSeat]?.id ?? null;
  },

  getTurnTimerSeconds(rules) {
    return rules.turnTimerSeconds;
  },

  onTurnTimeout: handlePaperSoccerTimeout,

  getMatchSummary(state) {
    if (state.phase !== 'finished') return null;
    const winnerPlayerIds = state.winnerSeats
      .map((seat) => state.players[seat]?.id)
      .filter((id): id is string => Boolean(id));
    return {
      winnerPlayerIds,
      winnerTeamIndex: state.winnerTeamIndex,
      playerKills: {},
      playerBurns: {},
    };
  },
};
