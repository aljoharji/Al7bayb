import type { GameModeOption, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyUnoAction,
  createInitialUnoState,
  DEFAULT_UNO_RULES,
  getUnoMatchSummary,
  normalizeUnoRules,
  resolveUnoTimeout,
  sanitizeUnoState,
} from './engine.js';
import type { UnoAction, UnoRules, UnoState } from './types.js';

export const UNO_MODES: GameModeOption[] = [
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (كل واحد لنفسه)', en: '4 Players (Free-for-All)' },
    description: {
      ar: 'الوضع الكلاسيكي لـ 4 لاعبين — أول من يخلص أوراقه يفوز',
      en: 'Classic 4-player UNO — first player to empty their hand wins',
    },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '4p_2v2',
    label: { ar: '4 لاعبين (فرق 2 ضد 2)', en: '4 Players (2v2 Teams)' },
    description: {
      ar: 'كل خويّين متقابلين في فريق واحد مع خيار الفوز لأول لاعب أو للاثنين',
      en: 'Opposite seats partner up with configurable team win condition',
    },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
  {
    id: '2p_1v1',
    label: { ar: 'لاعبين (1 ضد 1)', en: '2 Players (1v1 Duel)' },
    description: {
      ar: 'مواجهة سريعة وجهاً لوجه — بطاقة العكس تعمل كمنع في هذا الوضع',
      en: 'Fast head-to-head duel — Reverse acts as Skip',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين (فردي)', en: '3 Players (Free-for-All)' },
    description: {
      ar: 'جولة سريعة لـ 3 لاعبين بدون فرق',
      en: 'Quick 3-player free-for-all match',
    },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '6p_ffa',
    label: { ar: '6 لاعبين (فردي)', en: '6 Players (Free-for-All)' },
    description: {
      ar: 'طاولة كبيرة بشدتين أوراق (216 ورقة) لـ 6 لاعبين',
      en: 'Big table with 2 decks (216 cards) for 6 players',
    },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
  {
    id: '8p_ffa',
    label: { ar: '8 لاعبين (فردي)', en: '8 Players (Free-for-All)' },
    description: {
      ar: 'سهرة كاملة بشدتين أوراق (216 ورقة) لـ 8 لاعبين',
      en: 'Full party table with 2 decks (216 cards) for 8 players',
    },
    playerCount: 8,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5, 6, 7],
  },
];

export const UNO_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'stacking',
    type: 'select',
    label: { ar: 'تكديس السحب (+2 / +4)', en: 'Draw Stacking (+2 / +4)' },
    description: {
      ar: 'تحكم بإمكانية الرد على بطاقات السحب ببطاقة سحب أخرى وتمرير المجموع للتالي',
      en: 'Control whether draw penalties can be stacked onto the next player',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: 'matching',
    options: [
      { value: 'none', label: { ar: 'بدون تكديس (رسمي)', en: 'No Stacking (Official)' } },
      { value: 'matching', label: { ar: 'تكديس متطابق (+2 على +2، +4 على +4)', en: 'Matching (+2 on +2, +4 on +4)' } },
      { value: 'full', label: { ar: 'تكديس كامل (+4 ينلعب فوق +2 أيضاً)', en: 'Full (+4 also stacks on +2)' } },
    ],
  },
  {
    key: 'drawMode',
    type: 'select',
    label: { ar: 'نظام السحب من الكوم', en: 'Draw Pile Mode' },
    description: {
      ar: 'سحب ورقة واحدة فقط في الدور، أو السحب المستمر حتى تلاقي ورقة صالحة',
      en: 'Draw one card per turn or keep drawing until a playable card is found',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: 'single',
    options: [
      { value: 'single', label: { ar: 'ورقة واحدة (رسمي)', en: 'Single Card (Official)' } },
      { value: 'until_playable', label: { ar: 'اسحب لين تقدر تلعب', en: 'Draw Until Playable' } },
    ],
  },
  {
    key: 'sevenZero',
    type: 'boolean',
    label: { ar: 'قانون 7 و 0', en: '7-0 Swap & Rotate' },
    description: {
      ar: 'الـ 7 تبدّل أوراقك مع لاعب تختاره، والـ 0 يدوّر أوراق الجميع مع اتجاه اللعب',
      en: '7 swaps hands with a chosen player; 0 rotates all hands in play direction',
    },
    category: { ar: 'قوانين خاصة', en: 'House Rules' },
    defaultValue: false,
  },
  {
    key: 'jumpIn',
    type: 'boolean',
    label: { ar: 'قطع الدور (Jump-In)', en: 'Jump-In' },
    description: {
      ar: 'ارمِ نفس الورقة بالضبط (نفس اللون والنوع/الرقم) خارج دورك واسحب الدور إليك',
      en: 'Play an exact matching card out of turn and shift play to you',
    },
    category: { ar: 'قوانين خاصة', en: 'House Rules' },
    defaultValue: false,
  },
  {
    key: 'unoCallPenalty',
    type: 'boolean',
    label: { ar: 'زر "أونو!" وعقوبة التبليغ (+2)', en: 'UNO! Call & Catch Penalty (+2)' },
    description: {
      ar: 'اضغط أونو لما يبقى معك ورقتين أو ورقة؛ لو نسيت وبلّغ عليك أحد تسحب ورقتين',
      en: 'Call UNO at 2 or 1 cards; get caught without calling and draw 2 penalty cards',
    },
    category: { ar: 'قوانين خاصة', en: 'House Rules' },
    defaultValue: true,
  },
  {
    key: 'wildFourChallenge',
    type: 'boolean',
    label: { ar: 'تحدي الـ +4 (Bluff Challenge)', en: 'Wild +4 Challenge' },
    description: {
      ar: 'اللاعب التالي يقدر يتحدى +4؛ لو كان اللاعب عنده اللون يسحب 4، وإلا يسحب المتحدي 6',
      en: 'Next player can challenge +4; guilty player draws 4, failed challenge draws 6',
    },
    category: { ar: 'قوانين خاصة', en: 'House Rules' },
    defaultValue: false,
  },
  {
    key: 'winMode',
    type: 'select',
    label: { ar: 'نظام الفوز والجولات', en: 'Win & Scoring Mode' },
    description: {
      ar: 'جولة واحدة سريعة أو نظام نقاط عبر عدة جولات بحساب أوراق الخصوم',
      en: 'Single fast round or multi-round point accumulation',
    },
    category: { ar: 'الجولات والوقت', en: 'Rounds & Timer' },
    defaultValue: 'single_round',
    options: [
      { value: 'single_round', label: { ar: 'جولة واحدة سريعة', en: 'Single Quick Round' } },
      { value: 'points_200', label: { ar: 'نظام النقاط (حتى 200 نقطة)', en: 'Points Match (to 200)' } },
      { value: 'points_500', label: { ar: 'نظام النقاط (حتى 500 نقطة)', en: 'Points Match (to 500)' } },
    ],
  },
  {
    key: 'teamWinCondition',
    type: 'select',
    label: { ar: 'شرط فوز الفريق (2 ضد 2)', en: 'Team Win Condition (2v2)' },
    description: {
      ar: 'يفوز الفريق بمجرد انتهاء أول عضو، أو يشترط إنهاء أوراق العضوين معاً',
      en: 'Win as soon as one teammate finishes, or require both teammates to empty hands',
    },
    category: { ar: 'الجولات والوقت', en: 'Rounds & Timer' },
    defaultValue: 'first_member',
    teamsOnly: true,
    options: [
      { value: 'first_member', label: { ar: 'فوز فوري بأول لاعب يخلص', en: 'First Teammate Finishes' } },
      { value: 'both_members', label: { ar: 'لازم اللاعبين الاثنين يخلصون', en: 'Both Teammates Finish' } },
    ],
  },
  {
    key: 'turnTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
    description: {
      ar: 'عند انتهاء الوقت يتم السحب تلقائياً وتمرير الدور',
      en: 'Automatically draws and passes turn when time expires',
    },
    category: { ar: 'الجولات والوقت', en: 'Rounds & Timer' },
    defaultValue: 30,
    options: [
      { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
      { value: 15, label: { ar: '15 ثانية', en: '15 seconds' } },
      { value: 30, label: { ar: '30 ثانية', en: '30 seconds' } },
      { value: 45, label: { ar: '45 ثانية', en: '45 seconds' } },
      { value: 60, label: { ar: '60 ثانية', en: '60 seconds' } },
    ],
  },
];

export const UNO_PRESETS: RulePreset[] = [
  {
    id: 'uno_default',
    label: { ar: 'الافتراضي', en: 'Default' },
    description: {
      ar: 'قوانين أونو الافتراضية المتوازنة مع تكديس متطابق وزر أونو ومؤقت 30 ثانية',
      en: 'Balanced default UNO rules with matching stacking, UNO call, and 30s timer',
    },
    values: {
      stacking: 'matching',
      drawMode: 'single',
      sevenZero: false,
      jumpIn: false,
      unoCallPenalty: true,
      wildFourChallenge: false,
      winMode: 'single_round',
      teamWinCondition: 'first_member',
      turnTimerSeconds: 30,
    },
  },
];

export const UnoPlugin: GamePlugin<UnoState, UnoAction, UnoRules> = {
  meta: {
    id: 'uno',
    status: 'playable',
    title: { ar: 'أونو', en: 'UNO' },
    subtitle: { ar: 'سحب +4 وتغيير الاتجاه والتكديس', en: 'Stacking +4s, reverses & fast rounds' },
    description: {
      ar: 'لعبة الأونو الكلاسيكية بأوراق ملونة واضحة، مع قوانين قابلة للتعديل: تكديس السحب، 7 و 0، قطع الدور، تحدي +4، ووضع الفرق.',
      en: 'Classic UNO with crisp cards and customizable house rules: stacking, 7-0, jump-in, +4 challenge, and 2v2 teams.',
    },
    minPlayers: 2,
    maxPlayers: 8,
    estimatedMinutes: '10–20',
    accentToken: 'sage',
    iconKey: 'uno',
    tags: [
      { ar: '2 – 8 لاعبين', en: '2–8 Players' },
      { ar: 'جولات سريعة', en: 'Quick Rounds' },
    ],
  },
  modes: UNO_MODES,
  defaultModeId: '4p_ffa',
  rulesSchema: UNO_RULES_SCHEMA,
  presets: UNO_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_UNO_RULES }),
  normalizeRules: normalizeUnoRules,
  createInitialState: createInitialUnoState,
  applyAction: applyUnoAction,
  sanitizeStateForPlayer: sanitizeUnoState,
  getCurrentTurnPlayerId: (state) => state.players[state.currentTurnSeat]?.id ?? null,
  getTurnTimerSeconds: (rules) => rules.turnTimerSeconds,
  onTurnTimeout: resolveUnoTimeout,
  getMatchSummary: getUnoMatchSummary,
};
