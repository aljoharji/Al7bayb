import type { GamePlugin } from '../../types/game-plugin.js';
import {
  KNIGHT_CHASE_MODES,
  applyKnightChaseAction,
  createKnightChaseInitialState,
  getDefaultKnightChaseRules,
  handleKnightChaseTimeout,
  normalizeKnightChaseRules,
} from './engine.js';
import type { KnightChaseAction, KnightChaseRules, KnightChaseState } from './types.js';

export * from './types.js';
export {
  KNIGHT_CHASE_MODES,
  KNIGHT_OFFSETS,
  applyKnightChaseAction,
  createKnightChaseInitialState,
  getDefaultKnightChaseRules,
  getLegalMovesForSeat,
  handleKnightChaseTimeout,
  normalizeKnightChaseRules,
} from './engine.js';

export const KnightChasePlugin: GamePlugin<
  KnightChaseState,
  KnightChaseAction,
  KnightChaseRules
> = {
  meta: {
    id: 'knight-chase',
    status: 'playable',
    title: { ar: 'مطاردة الحصان', en: 'Knight Chase' },
    subtitle: {
      ar: 'اقفز بحرف L وحاصر خصمك أو اصِده قبل ما تنحصر',
      en: 'Leap in L-shapes, block squares, and catch your rival',
    },
    description: {
      ar: 'لعبة مطاردة تكتيكية: يتحرك كل لاعب بقفزة الحصان (حرف L) ويترك علامة X تغلق الخانة خلفه. اصطد خصمك أو احصره بلا حركة لتفوز!',
      en: 'Tactical L-jump chase: leap like a chess knight, mark visited squares with X to block them, and catch or trap your opponents to win!',
    },
    minPlayers: 2,
    maxPlayers: 4,
    estimatedMinutes: '5–12',
    accentToken: 'ochre',
    iconKey: 'knight-chase',
    tags: [
      { ar: '2 أو 4 لاعبين', en: '2 or 4 Players' },
      { ar: 'تكتيك ومطاردة', en: 'Tactical Chase' },
      { ar: 'فرق وفردي', en: 'Teams & FFA' },
    ],
  },

  modes: KNIGHT_CHASE_MODES,
  defaultModeId: '2p_1v1',

  rulesSchema: [
    {
      key: 'gridSize',
      type: 'select',
      label: { ar: 'حجم الشبكة', en: 'Grid Size' },
      description: {
        ar: 'حجم لوحة المربعات (7×7 هو الحجم الكلاسيكي)',
        en: 'Size of the square grid (7×7 is classic)',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: 7,
      options: [
        { value: 6, label: { ar: '6×6 مربعات', en: '6×6 Grid' } },
        { value: 7, label: { ar: '7×7 مربعات (كلاسيكي)', en: '7×7 Grid (Classic)' } },
        { value: 8, label: { ar: '8×8 مربعات', en: '8×8 Grid' } },
        { value: 9, label: { ar: '9×9 مربعات', en: '9×9 Grid' } },
      ],
    },
    {
      key: 'bestOfRounds',
      type: 'select',
      label: { ar: 'نظام الجولات', en: 'Match Format' },
      description: {
        ar: 'جولة واحدة سريعة أو سلسلة من عدة جولات',
        en: 'Quick single round or best-of series',
      },
      category: { ar: 'إعدادات اللوحة', en: 'Board Settings' },
      defaultValue: 1,
      options: [
        { value: 1, label: { ar: 'جولة واحدة', en: 'Single Round' } },
        { value: 3, label: { ar: 'الأفضل من 3 جولات', en: 'Best of 3' } },
        { value: 5, label: { ar: 'الأفضل من 5 جولات', en: 'Best of 5' } },
      ],
    },
    {
      key: 'showMoveHints',
      type: 'boolean',
      label: { ar: 'تلميحات القفزات المتاحة', en: 'Show Legal Jump Hints' },
      description: {
        ar: 'تظليل الخانات القانونية المتاحة للقفز بحرف L في دورك',
        en: 'Highlight valid L-jump destination squares on your turn',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: true,
    },
    {
      key: 'showTrailNumbers',
      type: 'boolean',
      label: { ar: 'إظهار أرقام مسار الحركة', en: 'Show Move Trail Numbers' },
      description: {
        ar: 'عرض رقم كل قفزة بجانب علامة X لتتبع مسار اللاعبين',
        en: 'Display step numbers next to X marks to trace player paths',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: true,
    },
    {
      key: 'teammateJumpMode',
      type: 'select',
      label: { ar: 'القفز على خانة الزميل (2 ضد 2)', en: 'Jump on Teammate (2v2)' },
      description: {
        ar: 'تحديد ما يحدث إذا حاول اللاعب القفز على خانة زميله الحالية',
        en: 'Choose what happens when jumping onto a teammate’s current square',
      },
      category: { ar: 'قوانين الفرق', en: 'Team Rules' },
      defaultValue: 'blocked',
      teamsOnly: true,
      options: [
        { value: 'blocked', label: { ar: 'ممنوع (خانة محمية)', en: 'Blocked (Protected)' } },
        { value: 'swap', label: { ar: 'تبادل الأماكن (Swap)', en: 'Swap Positions' } },
        {
          value: 'friendly_fire',
          label: { ar: 'نيران صديقة (يخرج الزميل)', en: 'Friendly Fire (Eliminates Teammate)' },
        },
      ],
    },
    {
      key: 'allowTeamOldSquares',
      type: 'boolean',
      label: { ar: 'السماح بالقفز على خانات الفريق القديمة', en: 'Allow Team’s Old X Squares' },
      description: {
        ar: 'في وضع الفرق: السماح للاعب بالقفز فوق الخانات المستهلكة (X) الخاصة بفريقه',
        en: 'In 2v2: allow players to jump onto squares previously marked X by their own team',
      },
      category: { ar: 'قوانين الفرق', en: 'Team Rules' },
      defaultValue: false,
      teamsOnly: true,
    },
    {
      key: 'turnTimerSeconds',
      type: 'select',
      label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
      description: {
        ar: 'عند انتهاء الوقت تُنفّذ قفزة L عشوائية تلقائياً',
        en: 'When time runs out, a random legal L-jump is played automatically',
      },
      category: { ar: 'الجلسة والمؤقت', en: 'Session & Timer' },
      defaultValue: 20,
      options: [
        { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
        { value: 10, label: { ar: '10 ثوانٍ', en: '10s' } },
        { value: 15, label: { ar: '15 ثانية', en: '15s' } },
        { value: 20, label: { ar: '20 ثانية', en: '20s' } },
        { value: 30, label: { ar: '30 ثانية', en: '30s' } },
        { value: 45, label: { ar: '45 ثانية', en: '45s' } },
      ],
    },
    {
      key: 'allowUndo',
      type: 'boolean',
      label: { ar: 'السماح بالتراجع (Undo)', en: 'Allow Undo' },
      description: {
        ar: 'إمكانية التراجع عن آخر حركة (أو طلب موافقة اللاعبين أونلاين)',
        en: 'Allow undoing the last move (with approval in online rooms)',
      },
      category: { ar: 'الجلسة والمؤقت', en: 'Session & Timer' },
      defaultValue: true,
    },
  ],

  presets: [
    {
      id: 'classic_7x7',
      label: { ar: 'كلاسيك 7×7', en: 'Classic 7×7' },
      description: {
        ar: 'شبكة 7×7 الكلاسيكية مع تلميحات القفز ومؤقت 20 ثانية',
        en: 'Classic 7×7 grid with jump hints and 20s turn timer',
      },
      values: {
        gridSize: 7,
        bestOfRounds: 1,
        showMoveHints: true,
        showTrailNumbers: true,
        teammateJumpMode: 'blocked',
        allowTeamOldSquares: false,
        turnTimerSeconds: 20,
        allowUndo: true,
      },
    },
    {
      id: 'blitz_6x6',
      label: { ar: 'مطاردة سريعة 6×6', en: 'Blitz 6×6' },
      description: {
        ar: 'مساحة ضيقة ومؤقت 10 ثوانٍ بدون تلميحات — الأفضل من 3 جولات',
        en: 'Tight 6×6 grid, 10s timer, no hints — Best of 3',
      },
      values: {
        gridSize: 6,
        bestOfRounds: 3,
        showMoveHints: false,
        showTrailNumbers: true,
        teammateJumpMode: 'swap',
        allowTeamOldSquares: false,
        turnTimerSeconds: 10,
        allowUndo: false,
      },
    },
    {
      id: 'tactical_8x8',
      label: { ar: 'تكتيك 8×8', en: 'Tactical 8×8' },
      description: {
        ar: 'مساحة واسعة 8×8 مناسبة جداً لـ 4 لاعبين أو الفرق مع مؤقت 30 ثانية',
        en: 'Spacious 8×8 board ideal for 4 players or teams with 30s timer',
      },
      values: {
        gridSize: 8,
        bestOfRounds: 3,
        showMoveHints: true,
        showTrailNumbers: true,
        teammateJumpMode: 'swap',
        allowTeamOldSquares: true,
        turnTimerSeconds: 30,
        allowUndo: true,
      },
    },
  ],

  getDefaultRules: getDefaultKnightChaseRules,
  normalizeRules: normalizeKnightChaseRules,
  createInitialState: createKnightChaseInitialState,
  applyAction: applyKnightChaseAction,

  sanitizeStateForPlayer(state) {
    return state;
  },

  getCurrentTurnPlayerId(state) {
    if (state.phase !== 'playing') return null;
    return state.players[state.currentTurnSeat]?.id ?? null;
  },

  getTurnTimerSeconds(rules) {
    return rules.turnTimerSeconds ?? 0;
  },

  onTurnTimeout: handleKnightChaseTimeout,

  getMatchSummary(state) {
    if (state.phase !== 'finished') return null;
    const winnerPlayerIds = state.winnerSeats
      .map((s) => state.players[s]?.id)
      .filter((id): id is string => Boolean(id));
    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = p.captures;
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
