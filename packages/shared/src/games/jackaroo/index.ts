import type { GameModeOption, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyJackarooAction,
  createInitialJackarooState,
  DEFAULT_JACKAROO_RULES,
  getJackarooMatchSummary,
  resolveJackarooTimeout,
  sanitizeJackarooState,
} from './engine.js';
import type { JackarooAction, JackarooModeId, JackarooRules, JackarooState } from './types.js';

export const JACKAROO_MODES: GameModeOption[] = [
  {
    id: '4p_2v2',
    label: { ar: '4 لاعبين (2 ضد 2)', en: '4 Players (2v2 Teams)' },
    description: {
      ar: 'الوضع الكلاسيكي — كل خويّين متقابلين ومساعدة تلقائية بعد إنهاء الأحجار',
      en: 'Classic mode — partners sit across each other and assist once finished',
    },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
  {
    id: '2p_1v1',
    label: { ar: 'لاعبين (1 ضد 1)', en: '2 Players (1v1 Duel)' },
    description: {
      ar: 'مواجهة مباشرة وجهاً لوجه على اللوحة الكلاسيكية',
      en: 'Head-to-head match on opposite sides of the classic board',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين (كل واحد لنفسه)', en: '3 Players (Free-for-All)' },
    description: {
      ar: 'لوحة ثلاثية مخصصة — كل لاعب لنفسه',
      en: 'Dedicated triangular board — every player for themselves',
    },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (كل واحد لنفسه)', en: '4 Players (Free-for-All)' },
    description: {
      ar: 'بدون فرق — أول لاعب يدخل أحجاره الأربعة يفوز',
      en: 'No teams — first player to get all 4 marbles home wins',
    },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '5p_ffa',
    label: { ar: '5 لاعبين (كل واحد لنفسه)', en: '5 Players (Free-for-All)' },
    description: {
      ar: 'لوحة خماسية مخصصة بشدتين ورق (104 ورقة) — كل لاعب لنفسه',
      en: 'Dedicated pentagonal board with 2 decks (104 cards) — every player for themselves',
    },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_3v3',
    label: { ar: '6 لاعبين (3 ضد 3)', en: '6 Players (3v3 Teams)' },
    description: {
      ar: 'لوحة سداسية مخصصة بشدتين ورق (104 ورقة) وفريقين من 3 لاعبين',
      en: 'Dedicated hexagonal board with 2 decks (104 cards), two teams of 3',
    },
    playerCount: 6,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1, 0, 1],
  },
  {
    id: '6p_2v2v2',
    label: { ar: '6 لاعبين (2 ضد 2 ضد 2)', en: '6 Players (2v2v2 Trio)' },
    description: {
      ar: 'لوحة سداسية بشدتين ورق — 3 فرق متقابلة، كل فريق لاعبين',
      en: 'Hexagonal board with 2 decks — 3 opposite partner teams',
    },
    playerCount: 6,
    teamCount: 3,
    seatTeams: [0, 1, 2, 0, 1, 2],
  },
];

export const JACKAROO_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'burningKing',
    type: 'boolean',
    label: { ar: 'الشايب الحراق (K)', en: 'Burning King (K)' },
    description: {
      ar: 'الشايب يأكل كل حجر غير محمي يمر عليه في طريقه خلال الـ 13 خطوة',
      en: 'King captures every unprotected marble it passes over along its 13 steps',
    },
    category: { ar: 'قوانين الأوراق', en: 'Card Rules' },
    defaultValue: true,
  },
  {
    key: 'tenBurnsNext',
    type: 'boolean',
    label: { ar: 'حرق كرت بالـ 10', en: 'Card 10 Force Burn' },
    description: {
      ar: 'يمكنك لعب الـ 10 لإجبار اللاعب التالي على حرق ورقة وتفويت دوره',
      en: 'Play 10 to force the next player to discard a card and skip their turn',
    },
    category: { ar: 'قوانين الأوراق', en: 'Card Rules' },
    defaultValue: true,
  },
  {
    key: 'fiveMovesAnyMarble',
    type: 'boolean',
    label: { ar: 'الـ 5 تحرّك أي حجر', en: 'Card 5 Moves Any Marble' },
    description: {
      ar: 'يمكنك تحريك أي حجر على المسار 5 خطوات حتى لو كان للخصم',
      en: 'Move any unprotected marble on the outer track 5 steps, including opponents',
    },
    category: { ar: 'قوانين الأوراق', en: 'Card Rules' },
    defaultValue: true,
  },
  {
    key: 'sevenEatsPath',
    type: 'boolean',
    label: { ar: 'الـ 7 تأكل في الطريق', en: 'Card 7 Eats Along Path' },
    description: {
      ar: 'عند التفعيل تأكل الـ 7 أي حجر تمر عليه، وإلا عند الوقوف النهائي فقط',
      en: 'When enabled, 7 captures marbles passed over; otherwise on landing only',
    },
    category: { ar: 'قوانين الأوراق', en: 'Card Rules' },
    defaultValue: false,
  },
  {
    key: 'allowFourShortcut',
    type: 'boolean',
    label: { ar: 'اختصار الـ 4 للخلف', en: 'Backwards-4 Shortcut' },
    description: {
      ar: 'الرجوع 4 من القاعدة يسمح لك بدخول الحماية في حركتك القادمة للأمام',
      en: 'Backing 4 steps from base lets you enter your Safe Zone on the next forward move',
    },
    category: { ar: 'اللوحة والقاعدة', en: 'Board & Base' },
    defaultValue: true,
  },
  {
    key: 'baseProtectionBlocks',
    type: 'boolean',
    label: { ar: 'القاعدة تسكّر الطريق', en: 'Protected Base Blocks Track' },
    description: {
      ar: 'الحجر المحمي في قاعدته يمنع أي حجر آخر من تجاوزه حتى يتحرك',
      en: 'A freshly spawned marble on its own base blocks other marbles from passing',
    },
    category: { ar: 'اللوحة والقاعدة', en: 'Board & Base' },
    defaultValue: true,
  },
  {
    key: 'partnerCardExchange',
    type: 'boolean',
    label: { ar: 'تبادل ورقة مع خويك', en: 'Partner Card Exchange' },
    description: {
      ar: 'بداية كل توزيع، يختار كل لاعب ورقة مقلوبة يهديها لخويه',
      en: 'At the start of every hand, each player passes 1 hidden card to their teammate',
    },
    category: { ar: 'قوانين الفرق', en: 'Team Rules' },
    defaultValue: true,
    teamsOnly: true,
  },
  {
    key: 'turnTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت الدور', en: 'Turn Timer' },
    description: {
      ar: 'وقت محدد لكل دور حتى يبقى اللعب نشيطاً',
      en: 'Time limit per turn to keep the session flowing',
    },
    category: { ar: 'إعدادات الجلسة', en: 'Session Settings' },
    defaultValue: 0,
    options: [
      { value: 0, label: { ar: 'بدون مؤقت (رايق)', en: 'No timer (Relaxed)' } },
      { value: 20, label: { ar: '20 ثانية (سريع)', en: '20 seconds (Fast)' } },
      { value: 30, label: { ar: '30 ثانية (متوازن)', en: '30 seconds (Balanced)' } },
      { value: 45, label: { ar: '45 ثانية (مريح)', en: '45 seconds (Comfortable)' } },
    ],
  },
  {
    key: 'allowUndo',
    type: 'boolean',
    label: { ar: 'تفعيل التراجع (Undo)', en: 'Allow Undo' },
    description: {
      ar: 'تراجع فوري في اللعب المحلي، أو بطلب موافقة الأصحاب في اللعب الأونلاين',
      en: 'Instant undo in local mode, or approval-based undo request online',
    },
    category: { ar: 'إعدادات الجلسة', en: 'Session Settings' },
    defaultValue: true,
  },
];

export const JACKAROO_PRESETS: RulePreset[] = [
  {
    id: 'classic_saudi',
    label: { ar: 'سعودي كلاسيكي', en: 'Classic Saudi' },
    description: {
      ar: 'القوانين الأصلية الكاملة مع اختصار الـ 4 وحرق الـ 10 والشايب الحراق',
      en: 'Authentic classic rules with 4-shortcut, 10-burn, and Burning King',
    },
    values: {
      burningKing: true,
      tenBurnsNext: true,
      fiveMovesAnyMarble: true,
      sevenEatsPath: false,
      allowFourShortcut: true,
      baseProtectionBlocks: true,
      partnerCardExchange: true,
      allowUndo: true,
      turnTimerSeconds: 0,
    },
  },
  {
    id: 'fast_fierce',
    label: { ar: 'سريع وحماسي', en: 'Fast & Fierce' },
    description: {
      ar: 'شايب حراق + 7 تأكل في الطريق + مؤقت 20 ثانية لوتيرة حماسية',
      en: 'Burning King, path-eating 7, and a crisp 20s turn timer',
    },
    values: {
      burningKing: true,
      tenBurnsNext: true,
      fiveMovesAnyMarble: true,
      sevenEatsPath: true,
      allowFourShortcut: true,
      baseProtectionBlocks: true,
      partnerCardExchange: true,
      allowUndo: false,
      turnTimerSeconds: 20,
    },
  },
  {
    id: 'chill_friendly',
    label: { ar: 'هادي وممتع', en: 'Chill & Friendly' },
    description: {
      ar: 'بدون تسكير قاعدة وبدون شايب حراق، مناسب للجلسات الرايقة والمبتدئين',
      en: 'No base blocking and gentle landing-only captures for relaxed nights',
    },
    values: {
      burningKing: false,
      tenBurnsNext: false,
      fiveMovesAnyMarble: false,
      sevenEatsPath: false,
      allowFourShortcut: true,
      baseProtectionBlocks: false,
      partnerCardExchange: true,
      allowUndo: true,
      turnTimerSeconds: 0,
    },
  },
];

function normalizeJackarooRules(raw: Record<string, unknown>): JackarooRules {
  const timerRaw = Number(raw.turnTimerSeconds ?? DEFAULT_JACKAROO_RULES.turnTimerSeconds);
  const allowedTimers = [0, 20, 30, 45];
  const turnTimerSeconds = allowedTimers.includes(timerRaw) ? timerRaw : 0;

  return {
    burningKing: typeof raw.burningKing === 'boolean' ? raw.burningKing : DEFAULT_JACKAROO_RULES.burningKing,
    tenBurnsNext: typeof raw.tenBurnsNext === 'boolean' ? raw.tenBurnsNext : DEFAULT_JACKAROO_RULES.tenBurnsNext,
    fiveMovesAnyMarble:
      typeof raw.fiveMovesAnyMarble === 'boolean' ? raw.fiveMovesAnyMarble : DEFAULT_JACKAROO_RULES.fiveMovesAnyMarble,
    sevenEatsPath: typeof raw.sevenEatsPath === 'boolean' ? raw.sevenEatsPath : DEFAULT_JACKAROO_RULES.sevenEatsPath,
    allowFourShortcut:
      typeof raw.allowFourShortcut === 'boolean' ? raw.allowFourShortcut : DEFAULT_JACKAROO_RULES.allowFourShortcut,
    baseProtectionBlocks:
      typeof raw.baseProtectionBlocks === 'boolean'
        ? raw.baseProtectionBlocks
        : DEFAULT_JACKAROO_RULES.baseProtectionBlocks,
    partnerCardExchange:
      typeof raw.partnerCardExchange === 'boolean'
        ? raw.partnerCardExchange
        : DEFAULT_JACKAROO_RULES.partnerCardExchange,
    allowUndo: typeof raw.allowUndo === 'boolean' ? raw.allowUndo : DEFAULT_JACKAROO_RULES.allowUndo,
    turnTimerSeconds,
  };
}

export const JackarooPlugin: GamePlugin<JackarooState, JackarooAction, JackarooRules> = {
  meta: {
    id: 'jackaroo',
    status: 'playable',
    title: { ar: 'جاكارو', en: 'Jackaroo' },
    subtitle: { ar: 'اللوحة الخشبية والورق بكل قوانينها', en: 'Classic wooden board & cards, full rules' },
    description: {
      ar: 'العب جاكارو مع أصحابك بوضع لاعبين أو 4 أو 6 على اللوحة السداسية، مع تخصيص كامل لقوانين الأوراق والقاعدة والتبادل.',
      en: 'Play 2, 4, or 6-player Jackaroo on square and hexagonal boards with full configurable card powers and team exchange.',
    },
    minPlayers: 2,
    maxPlayers: 6,
    estimatedMinutes: '20–40',
    accentToken: 'terracotta',
    iconKey: 'jackaroo',
    tags: [
      { ar: 'استراتيجية', en: 'Strategy' },
      { ar: 'فرق أو فردي', en: 'Teams / Solo' },
      { ar: '2 – 6 لاعبين', en: '2–6 Players' },
    ],
  },
  modes: JACKAROO_MODES,
  defaultModeId: '4p_2v2',
  rulesSchema: JACKAROO_RULES_SCHEMA,
  presets: JACKAROO_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_JACKAROO_RULES }),
  normalizeRules: normalizeJackarooRules,
  createInitialState: ({ modeId, rules, players, seed }) =>
    createInitialJackarooState({
      modeId: modeId as JackarooModeId,
      rules,
      players,
      seed,
    }),
  applyAction: applyJackarooAction,
  sanitizeStateForPlayer: sanitizeJackarooState,
  getCurrentTurnPlayerId: (state) => {
    if (state.phase === 'finished' || state.phase === 'exchange') return null;
    const seat = state.phase === 'forced_burn' ? state.forcedBurnTargetSeat : state.currentTurnSeat;
    if (seat === null) return null;
    return state.players[seat]?.id ?? null;
  },
  getTurnTimerSeconds: (rules) => rules.turnTimerSeconds,
  onTurnTimeout: resolveJackarooTimeout,
  getMatchSummary: getJackarooMatchSummary,
};

export * from './types.js';
export * from './geometry.js';
export * from './engine.js';
