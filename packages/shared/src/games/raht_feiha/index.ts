import type { GameModeOption, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyRahtFeihaAction,
  createInitialRahtFeihaState,
  DEFAULT_RAHT_FEIHA_RULES,
  getRahtFeihaMatchSummary,
  resolveRahtFeihaTimeout,
  sanitizeRahtFeihaState,
} from './engine.js';
import type { RahtFeihaAction, RahtFeihaModeId, RahtFeihaRules, RahtFeihaState } from './types.js';

export const RAHT_FEIHA_MODES: GameModeOption[] = [
  {
    id: '4p_ffa',
    label: { ar: '4 لاعبين (كل واحد لنفسه)', en: '4 Players (Free-for-All)' },
    description: {
      ar: 'الوضع القياسي — آخر لاعب ينجو من كروت «رحت فيها» يفوز',
      en: 'Standard mode — last survivor standing wins',
    },
    playerCount: 4,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3],
  },
  {
    id: '4p_2v2',
    label: { ar: '4 لاعبين (2 ضد 2)', en: '4 Players (2v2 Teams)' },
    description: {
      ar: 'فريقان متقابلان — يستمر الزميل الباقي باللعب حتى إقصاء الفريق الخصم',
      en: 'Two opposite teams — surviving teammate keeps playing until all opponents are out',
    },
    playerCount: 4,
    teamCount: 2,
    seatTeams: [0, 1, 0, 1],
  },
  {
    id: '2p_ffa',
    label: { ar: 'لاعبين (1 ضد 1)', en: '2 Players (1v1 Duel)' },
    description: {
      ar: 'مواجهة ثنائية سريعة ومليئة بالتوتر',
      en: 'Fast and tense head-to-head duel',
    },
    playerCount: 2,
    teamCount: 0,
    seatTeams: [0, 1],
  },
  {
    id: '3p_ffa',
    label: { ar: '3 لاعبين (كل واحد لنفسه)', en: '3 Players (Free-for-All)' },
    description: {
      ar: 'جولة خفيفة وسريعة لثلاثة أصحاب',
      en: 'Quick 3-player free-for-all session',
    },
    playerCount: 3,
    teamCount: 0,
    seatTeams: [0, 1, 2],
  },
  {
    id: '5p_ffa',
    label: { ar: '5 لاعبين (كل واحد لنفسه)', en: '5 Players (Free-for-All)' },
    description: {
      ar: 'تحدي جماعي لخمسة لاعبين مع كروت أكشن أكثر',
      en: '5-player group showdown',
    },
    playerCount: 5,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4],
  },
  {
    id: '6p_ffa',
    label: { ar: '6 لاعبين (كل واحد لنفسه)', en: '6 Players (Free-for-All)' },
    description: {
      ar: 'اللمة الكبيرة — 6 لاعبين والمقالب شغالة',
      en: 'Full 6-player party chaos',
    },
    playerCount: 6,
    teamCount: 0,
    seatTeams: [0, 1, 2, 3, 4, 5],
  },
];

export const RAHT_FEIHA_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'rahtFeihaCountMode',
    type: 'select',
    label: { ar: 'عدد كروت «رحت فيها»', en: 'Raht Feiha Cards Count' },
    description: {
      ar: 'اختر عدد كروت «رحت فيها» داخل الرزمة (التلقائي يساوي عدد اللاعبين - 1)',
      en: 'Choose how many Raht Feiha cards are in the deck (Auto = players - 1)',
    },
    category: { ar: 'كروت الخطر والنجاة', en: 'Hazard & Defuse' },
    defaultValue: 'auto',
    options: [
      { value: 'auto', label: { ar: 'تلقائي (عدد اللاعبين - 1)', en: 'Auto (Players - 1)' } },
      { value: '1', label: { ar: '1 كرت', en: '1 Card' } },
      { value: '2', label: { ar: '2 كروت', en: '2 Cards' } },
      { value: '3', label: { ar: '3 كروت', en: '3 Cards' } },
      { value: '4', label: { ar: '4 كروت', en: '4 Cards' } },
      { value: '5', label: { ar: '5 كروت', en: '5 Cards' } },
      { value: '6', label: { ar: '6 كروت', en: '6 Cards' } },
      { value: '7', label: { ar: '7 كروت', en: '7 Cards' } },
      { value: '8', label: { ar: '8 كروت (فوضى!)', en: '8 Cards (Chaos!)' } },
    ],
  },
  {
    key: 'startingBishtCount',
    type: 'select',
    label: { ar: 'كروت «البشت» عند البداية', en: 'Starting Bisht Cards' },
    description: {
      ar: 'كم كرت بشت (نجاة) يحصل عليه كل لاعب في بداية الجولة',
      en: 'How many Bisht (Defuse) cards each player starts with',
    },
    category: { ar: 'كروت الخطر والنجاة', en: 'Hazard & Defuse' },
    defaultValue: 1,
    options: [
      { value: 0, label: { ar: '0 (بدون بشت ابتدائي)', en: '0 (None)' } },
      { value: 1, label: { ar: '1 بشت (قياسي)', en: '1 Bisht (Standard)' } },
      { value: 2, label: { ar: '2 بشت (أمان أكثر)', en: '2 Bishts (Extra Safe)' } },
    ],
  },
  {
    key: 'extraBishtInDeck',
    type: 'boolean',
    label: { ar: 'كروت بشت إضافية في الرزمة', en: 'Extra Bishts in Deck' },
    description: {
      ar: 'إضافة كروت بشت إضافية داخل رزمة السحب للعثور عليها أثناء اللعب',
      en: 'Shuffle extra Bisht cards into the draw pile',
    },
    category: { ar: 'كروت الخطر والنجاة', en: 'Hazard & Defuse' },
    defaultValue: true,
  },
  {
    key: 'startingHandSize',
    type: 'select',
    label: { ar: 'عدد كروت اليد الابتدائية', en: 'Starting Hand Size' },
    description: {
      ar: 'عدد كروت الأكشن والشخصيات الموزعة لكل لاعب بالبداية',
      en: 'Action & combo cards dealt to each player at start',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: 4,
    options: [
      { value: 3, label: { ar: '3 كروت', en: '3 Cards' } },
      { value: 4, label: { ar: '4 كروت (قياسي)', en: '4 Cards (Standard)' } },
      { value: 5, label: { ar: '5 كروت', en: '5 Cards' } },
      { value: 6, label: { ar: '6 كروت', en: '6 Cards' } },
    ],
  },
  {
    key: 'enableNope',
    type: 'boolean',
    label: { ar: 'تفعيل كرت «لا / وقف!»', en: 'Enable Nope Cards' },
    description: {
      ar: 'يسمح للاعبين بإلغاء كروت الأكشن والكومبو خلال نافذة رد سريعة',
      en: 'Allow players to cancel action & combo cards during a reaction window',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: true,
  },
  {
    key: 'nopeWindowSeconds',
    type: 'select',
    label: { ar: 'مدة نافذة الرد بـ «لا»', en: 'Nope Reaction Window' },
    description: {
      ar: 'الوقت المتاح للرد بكرت «لا» قبل تنفيذ الحركة',
      en: 'Seconds available to play Nope before action resolves',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: 5,
    options: [
      { value: 3, label: { ar: '3 ثوانٍ (سريع)', en: '3s (Fast)' } },
      { value: 5, label: { ar: '5 ثوانٍ (متوازن)', en: '5s (Balanced)' } },
      { value: 8, label: { ar: '8 ثوانٍ (مريح)', en: '8s (Relaxed)' } },
    ],
  },
  {
    key: 'enableCombos',
    type: 'boolean',
    label: { ar: 'تفعيل أطقم الشخصيات (كومبو)', en: 'Enable Character Combos' },
    description: {
      ar: 'كرتين متطابقين لسرقة كرت عشوائي، أو 3 متطابقة لطلب كرت محدد',
      en: 'Play 2 matching cards to steal randomly, or 3 matching to name a card',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: true,
  },
  {
    key: 'stackAttacks',
    type: 'boolean',
    label: { ar: 'تكديس كروت الهجوم', en: 'Stack Attack Cards' },
    description: {
      ar: 'لعب هجوم أثناء تعرضك لهجوم ينقل الأدوار المتبقية +2 للاعب التالي',
      en: 'Playing Attack while under Attack stacks +2 turns onto the next player',
    },
    category: { ar: 'قوانين اللعب', en: 'Gameplay Rules' },
    defaultValue: true,
  },
  {
    key: 'showProbability',
    type: 'boolean',
    label: { ar: 'إظهار مؤشر خطورة السحب (%)', en: 'Show Danger Probability (%)' },
    description: {
      ar: 'يعرض نسبة احتمال سحب كرت «رحت فيها» وعدد الكروت المتبقية بالرزمة',
      en: 'Shows live percentage chance of drawing Raht Feiha',
    },
    category: { ar: 'إعدادات الجلسة', en: 'Session Settings' },
    defaultValue: true,
  },
  {
    key: 'turnTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت الدور (التايمر)', en: 'Turn Timer' },
    description: {
      ar: 'عند انتهاء الوقت يتم سحب كرت تلقائياً للحفاظ على حماس الجلسة',
      en: 'Auto-draws a card when timer expires to keep the match moving',
    },
    category: { ar: 'إعدادات الجلسة', en: 'Session Settings' },
    defaultValue: 30,
    options: [
      { value: 0, label: { ar: 'بدون مؤقت (رايق)', en: 'No timer (Relaxed)' } },
      { value: 15, label: { ar: '15 ثانية (سريع)', en: '15 seconds (Fast)' } },
      { value: 30, label: { ar: '30 ثانية (متوازن)', en: '30 seconds (Balanced)' } },
      { value: 45, label: { ar: '45 ثانية (مريح)', en: '45 seconds (Comfortable)' } },
      { value: 60, label: { ar: '60 ثانية', en: '60 seconds' } },
    ],
  },
  {
    key: 'allowUndo',
    type: 'boolean',
    label: { ar: 'تفعيل التراجع (Undo)', en: 'Allow Undo' },
    description: {
      ar: 'تراجع فوري في اللعب المحلي، أو بطلب موافقة الأصحاب في اللعب الأونلاين',
      en: 'Instant undo locally, or approval-based undo online',
    },
    category: { ar: 'إعدادات الجلسة', en: 'Session Settings' },
    defaultValue: true,
  },
];

export const RAHT_FEIHA_PRESETS: RulePreset[] = [
  {
    id: 'classic',
    label: { ar: 'كلاسيكي (الأصلي)', en: 'Classic (Official)' },
    description: { ar: 'نفس قوانين رحت فيها الأصلية', en: 'Authentic Raht Feiha rules' },
    values: { ...DEFAULT_RAHT_FEIHA_RULES },
  },
  {
    id: 'fast',
    label: { ar: 'جولة سريعة', en: 'Fast Round' },
    description: { ar: 'تايمر 15 ثانية ونافذة رد 3 ثوانٍ', en: '15s timer & 3s Nope window' },
    values: {
      ...DEFAULT_RAHT_FEIHA_RULES,
      turnTimerSeconds: 15,
      nopeWindowSeconds: 3,
      startingHandSize: 3,
    },
  },
  {
    id: 'chaos',
    label: { ar: 'وضع الفوضى', en: 'Chaos Mode' },
    description: { ar: '6 كروت رحت فيها وتكديس هجوم مفتوح!', en: '6 Raht Feiha cards & attack stacking!' },
    values: {
      ...DEFAULT_RAHT_FEIHA_RULES,
      rahtFeihaCountMode: '6',
      startingBishtCount: 1,
      startingHandSize: 5,
      stackAttacks: true,
      turnTimerSeconds: 20,
    },
  },
];

export const RahtFeihaPlugin: GamePlugin<RahtFeihaState, RahtFeihaAction, RahtFeihaRules> = {
  meta: {
    id: 'raht_feiha',
    status: 'playable',
    title: { ar: 'رحت فيها', en: 'Raht Feiha' },
    subtitle: { ar: 'اسحب بحذر ولا تطيح بالورطة!', en: 'Draw carefully or get busted!' },
    description: {
      ar: 'لعبة الكروت الإستراتيجية الشهيرة — استخدم البشت والهجوم والتخطي وكرت «لا» لتنجو وتكون آخر لاعب صامد.',
      en: 'High-tension strategy card game — use Bisht, Attack, Skip, and Nope cards to be the last survivor.',
    },
    minPlayers: 2,
    maxPlayers: 6,
    estimatedMinutes: '10–15',
    accentToken: 'clay',
    iconKey: 'raht_feiha',
    tags: [
      { ar: '2 – 6 لاعبين', en: '2–6 Players' },
      { ar: 'فردي أو 2 ضد 2', en: 'FFA or 2v2' },
      { ar: 'تايمر وقوانين مرنة', en: 'Timer & Custom Rules' },
    ],
  },
  modes: RAHT_FEIHA_MODES,
  defaultModeId: '4p_ffa',
  rulesSchema: RAHT_FEIHA_RULES_SCHEMA,
  presets: RAHT_FEIHA_PRESETS,
  getDefaultRules(): RahtFeihaRules {
    return { ...DEFAULT_RAHT_FEIHA_RULES };
  },
  normalizeRules(raw: Record<string, unknown>): RahtFeihaRules {
    const allowedCounts = ['auto', '1', '2', '3', '4', '5', '6', '7', '8'];
    const rahtFeihaCountMode = allowedCounts.includes(String(raw.rahtFeihaCountMode))
      ? (String(raw.rahtFeihaCountMode) as RahtFeihaRules['rahtFeihaCountMode'])
      : 'auto';

    const rawTimer = Number(raw.turnTimerSeconds);
    const turnTimerSeconds: RahtFeihaRules['turnTimerSeconds'] =
      rawTimer === 0 || rawTimer === 15 || rawTimer === 30 || rawTimer === 45 || rawTimer === 60
        ? rawTimer
        : 30;

    const rawHand = Number(raw.startingHandSize);
    const startingHandSize: RahtFeihaRules['startingHandSize'] =
      rawHand === 3 || rawHand === 4 || rawHand === 5 || rawHand === 6 ? rawHand : 4;

    const rawBisht = Number(raw.startingBishtCount);
    const startingBishtCount: RahtFeihaRules['startingBishtCount'] =
      rawBisht === 0 || rawBisht === 1 || rawBisht === 2 ? rawBisht : 1;

    const rawNopeWin = Number(raw.nopeWindowSeconds);
    const nopeWindowSeconds: RahtFeihaRules['nopeWindowSeconds'] =
      rawNopeWin === 3 || rawNopeWin === 5 || rawNopeWin === 8 ? rawNopeWin : 5;

    return {
      rahtFeihaCountMode,
      turnTimerSeconds,
      startingHandSize,
      startingBishtCount,
      extraBishtInDeck: raw.extraBishtInDeck !== undefined ? Boolean(raw.extraBishtInDeck) : true,
      enableNope: raw.enableNope !== undefined ? Boolean(raw.enableNope) : true,
      nopeWindowSeconds,
      enableCombos: raw.enableCombos !== undefined ? Boolean(raw.enableCombos) : true,
      stackAttacks: raw.stackAttacks !== undefined ? Boolean(raw.stackAttacks) : true,
      showProbability: raw.showProbability !== undefined ? Boolean(raw.showProbability) : true,
      allowUndo: raw.allowUndo !== undefined ? Boolean(raw.allowUndo) : true,
    };
  },
  createInitialState(params) {
    return createInitialRahtFeihaState({
      modeId: (params.modeId as RahtFeihaModeId) || '4p_ffa',
      rules: params.rules,
      players: params.players,
      seed: params.seed,
    });
  },
  applyAction(state, playerId, action) {
    return applyRahtFeihaAction(state, playerId, action);
  },
  sanitizeStateForPlayer(state, viewerPlayerId) {
    return sanitizeRahtFeihaState(state, viewerPlayerId);
  },
  getCurrentTurnPlayerId(state) {
    if (state.phase === 'finished') return null;
    if (state.phase === 'awaiting_favor' && state.pendingFavor) {
      return state.pendingFavor.targetPlayerId;
    }
    if (state.phase === 'awaiting_defuse_insert' && state.pendingDefuse) {
      return state.pendingDefuse.playerId;
    }
    return state.players[state.currentTurnIndex]?.id ?? null;
  },
  getTurnTimerSeconds(rules) {
    return rules.turnTimerSeconds ?? 30;
  },
  onTurnTimeout(state) {
    return resolveRahtFeihaTimeout(state);
  },
  getMatchSummary(state) {
    return getRahtFeihaMatchSummary(state);
  },
};

export * from './types.js';
export * from './cards.js';
export * from './engine.js';
