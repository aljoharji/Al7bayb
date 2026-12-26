import type { GamePlugin } from '../../types/game-plugin.js';
import {
  PENGOLOO_MODES,
  applyPengolooAction,
  createPengolooInitialState,
  getDefaultPengolooRules,
  handlePengolooTimeout,
  normalizePengolooRules,
} from './engine.js';
import type { PengolooAction, PengolooRules, PengolooState } from './types.js';

export * from './types.js';
export {
  PENGOLOO_MODES,
  applyPengolooAction,
  canPlayerPickPenguin,
  createPengolooInitialState,
  getDefaultPengolooRules,
  getPickablePenguinIds,
  handlePengolooTimeout,
  isStealingAllowed,
  normalizePengolooRules,
} from './engine.js';

export const PengolooPlugin: GamePlugin<PengolooState, PengolooAction, PengolooRules> = {
  meta: {
    id: 'pengoloo',
    status: 'playable',
    title: { ar: 'لعبة الذاكرة', en: 'Pengoloo' },
    subtitle: {
      ar: 'احفظ أماكن البيض الملون تحت البطاريق وطابقها مع النرد',
      en: 'Remember colored eggs under penguins & match the dice',
    },
    description: {
      ar: 'لعبة ذاكرة جماعية مبهجة: 12 بطريقاً تخفي بيضاً ملوناً! ارمِ نردي الألوان، واكشف بطريقين لتطابق الألوان وتجمع البطاريق على لوحك الجليدي — مع إمكانية السرقة من الخصوم!',
      en: 'A joyful memory party game: 12 penguins hide colored eggs! Roll two color dice, lift two penguins to match, collect them on your ice floe, and steal from opponents!',
    },
    minPlayers: 2,
    maxPlayers: 6,
    estimatedMinutes: '10–15',
    accentToken: 'slate',
    iconKey: 'pengoloo',
    tags: [
      { ar: '2 – 6 لاعبين', en: '2–6 Players' },
      { ar: 'ذاكرة', en: 'Memory' },
      { ar: 'عائلية', en: 'Family' },
    ],
  },

  modes: PENGOLOO_MODES,
  defaultModeId: '4p_ffa',

  rulesSchema: [
    {
      key: 'winTarget',
      type: 'select',
      label: { ar: 'هدف الفوز', en: 'Win Target' },
      description: {
        ar: 'عدد البطاريق المطلوب للفوز (أو ينتهي عند نفاد بطاريق الوسط)',
        en: 'Penguins needed to win (game also ends if center ice floe empties)',
      },
      category: { ar: 'شروط الفوز', en: 'Win Condition' },
      defaultValue: 6,
      options: [
        { value: 6, label: { ar: '6 بطاريق (كلاسيكي)', en: '6 Penguins (Classic)' } },
        { value: 5, label: { ar: '5 بطاريق', en: '5 Penguins' } },
        { value: 4, label: { ar: '4 بطاريق (سريع)', en: '4 Penguins (Quick)' } },
        { value: 0, label: { ar: 'حتى نفاد الوسط', en: 'Until Center Empties' } },
      ],
    },
    {
      key: 'stealRule',
      type: 'select',
      label: { ar: 'قاعدة السرقة', en: 'Stealing Rule' },
      description: {
        ar: 'متى يُسمح بكشف بطاريق الخصوم وسرقتها',
        en: 'When players are allowed to peek and steal from opponents',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: 'always',
      options: [
        { value: 'always', label: { ar: 'متاحة طوال الجولة', en: 'Always Allowed' } },
        { value: 'late', label: { ar: 'عند بقاء 4 بطاريق أو أقل بالوسط', en: 'Late Game (≤4 in center)' } },
        { value: 'off', label: { ar: 'بدون سرقة', en: 'No Stealing' } },
      ],
    },
    {
      key: 'matchRule',
      type: 'select',
      label: { ar: 'نظام المطابقة', en: 'Matching Rule' },
      description: {
        ar: 'المرن يأخذ البطريق المطابق حتى لو كان واحداً؛ الصارم يتطلب مطابقة الاثنين معاً',
        en: 'Flexible keeps even 1 match; Strict requires matching both dice',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: 'flexible',
      options: [
        { value: 'flexible', label: { ar: 'مرن (يأخذ 1 أو 2)', en: 'Flexible (Keep 1 or 2)' } },
        { value: 'strict', label: { ar: 'صارم (يجب مطابقة الاثنين)', en: 'Strict (Must Match Both)' } },
      ],
    },
    {
      key: 'extraTurnOnDouble',
      type: 'boolean',
      label: { ar: 'دور إضافي عند مطابقة اللونين', en: 'Extra Turn on Double Match' },
      description: {
        ar: 'عند نجاح اللاعب في مطابقة لوني النرد معاً يحصل على دور جديد فوراً',
        en: 'Matching both dice grants an immediate extra turn',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: true,
    },
    {
      key: 'revealDurationMs',
      type: 'select',
      label: { ar: 'مدة كشف البيض', en: 'Egg Reveal Duration' },
      description: {
        ar: 'المدة التي تبقى فيها البيضتان مكشوفتين قبل إغلاقهما',
        en: 'How long both eggs stay visible before resolving',
      },
      category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
      defaultValue: 1500,
      options: [
        { value: 1000, label: { ar: 'سريعة (1 ثانية)', en: 'Fast (1.0s)' } },
        { value: 1500, label: { ar: 'متوازنة (1.5 ثانية)', en: 'Balanced (1.5s)' } },
        { value: 2200, label: { ar: 'مريحة (2.2 ثانية)', en: 'Relaxed (2.2s)' } },
      ],
    },
    {
      key: 'turnTimerSeconds',
      type: 'select',
      label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
      description: {
        ar: 'الوقت المتاح لكل لاعب في دوره',
        en: 'Time limit per turn',
      },
      category: { ar: 'الجلسة والمؤقت', en: 'Session & Timer' },
      defaultValue: 30,
      options: [
        { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
        { value: 20, label: { ar: '20 ثانية', en: '20s' } },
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
        ar: 'إمكانية طلب التراجع عن آخر خطوة بموافقة اللاعبين',
        en: 'Allow requesting an undo of the last step with player approval',
      },
      category: { ar: 'الجلسة والمؤقت', en: 'Session & Timer' },
      defaultValue: true,
    },
  ],

  presets: [
    {
      id: 'classic',
      label: { ar: 'كلاسيكي', en: 'Classic' },
      description: {
        ar: '6 بطاريق للفوز، سرقة متاحة طوال الجولة، ودور إضافي عند مطابقة اللونين',
        en: '6 penguins to win, stealing always allowed, extra turn on double match',
      },
      values: {
        winTarget: 6,
        stealRule: 'always',
        matchRule: 'flexible',
        extraTurnOnDouble: true,
        revealDurationMs: 1500,
        turnTimerSeconds: 30,
        allowUndo: true,
      },
    },
    {
      id: 'quick',
      label: { ar: 'جولة سريعة', en: 'Quick Play' },
      description: {
        ar: '4 بطاريق للفوز، كشف سريع، ومؤقت 20 ثانية',
        en: '4 penguins to win, fast reveal, 20s turn timer',
      },
      values: {
        winTarget: 4,
        stealRule: 'always',
        matchRule: 'flexible',
        extraTurnOnDouble: true,
        revealDurationMs: 1000,
        turnTimerSeconds: 20,
        allowUndo: false,
      },
    },
    {
      id: 'family',
      label: { ar: 'عائلي هادئ', en: 'Family Friendly' },
      description: {
        ar: 'بدون سرقة وبدون مؤقت مع وقت أطول لتذكر الألوان',
        en: 'No stealing, no timer, and longer egg reveal time',
      },
      values: {
        winTarget: 6,
        stealRule: 'off',
        matchRule: 'flexible',
        extraTurnOnDouble: true,
        revealDurationMs: 2200,
        turnTimerSeconds: 0,
        allowUndo: true,
      },
    },
  ],

  getDefaultRules: getDefaultPengolooRules,
  normalizeRules: normalizePengolooRules,
  createInitialState: createPengolooInitialState,
  applyAction: applyPengolooAction,

  sanitizeStateForPlayer(state) {
    // Mask hidden egg colors unless the penguin is currently picked/revealed or game is finished
    if (state.phase === 'finished') {
      return state;
    }
    return {
      ...state,
      penguins: state.penguins.map((p) =>
        state.picks.includes(p.id) ? p : { ...p, eggColor: null }
      ),
    };
  },

  getCurrentTurnPlayerId(state) {
    if (state.phase === 'finished') return null;
    return state.players[state.currentTurnSeat]?.id ?? null;
  },

  getTurnTimerSeconds(rules) {
    return rules.turnTimerSeconds ?? 0;
  },

  onTurnTimeout: handlePengolooTimeout,

  getMatchSummary(state) {
    if (state.phase !== 'finished') return null;
    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = p.score;
      playerBurns[p.id] = p.stealsCount;
    }
    return {
      winnerPlayerIds: state.winnerIds,
      winnerTeamIndex: state.winnerTeamIndex,
      playerKills,
      playerBurns,
    };
  },
};
