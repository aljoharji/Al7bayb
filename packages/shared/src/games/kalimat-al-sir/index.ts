import type { GameMatchSummary, GamePlugin, RuleFieldSchema, RulePreset } from '../../types/game-plugin.js';
import {
  applyKalimatAlSirAction,
  createInitialKalimatAlSirState,
  DEFAULT_KALIMAT_AL_SIR_RULES,
  getKalimatCurrentTurnPlayerId,
  getKalimatTurnTimerSeconds,
  KALIMAT_AL_SIR_MODES,
  normalizeKalimatAlSirRules,
  resolveKalimatTimeout,
  sanitizeKalimatAlSirState,
} from './engine.js';
import type { KalimatAlSirAction, KalimatAlSirRules, KalimatAlSirState } from './types.js';

export * from './types.js';
export {
  isSmartArabicMatch,
  lightArabicStem,
  validateSingleWordHint,
  type HintValidationResult,
} from './matcher.js';
export * from './wordBank.js';
export * from './engine.js';

export const KALIMAT_AL_SIR_RULES_SCHEMA: RuleFieldSchema[] = [
  {
    key: 'localPlayStyle',
    type: 'select',
    label: { ar: 'أسلوب اللعب المحلي', en: 'Local Play Style' },
    description: {
      ar: 'كتابة التلميح والإجابة بالتناوب على الجهاز، أو اللعب شفهياً بأزرار تحكم يدوية للمقدم',
      en: 'Type hints & guesses on the device, or play verbally with manual host controls',
    },
    category: { ar: 'نظام اللعب', en: 'Game Mode' },
    defaultValue: 'written',
    options: [
      { value: 'written', label: { ar: 'كتابة على الجهاز (تصحيح ذكي)', en: 'On-Device Typing (Smart Match)' } },
      { value: 'verbal_host', label: { ar: 'شفهي / بمقدم (أزرار تحكم يدوية)', en: 'Verbal / Host (Manual Controls)' } },
    ],
  },
  {
    key: 'targetRounds',
    type: 'select',
    label: { ar: 'جولات الفوز', en: 'Rounds to Win' },
    description: {
      ar: 'أول فريق يفوز بهذا العدد من الجولات يفوز بالمباراة مباشرة',
      en: 'First team to win this many rounds wins the match',
    },
    category: { ar: 'إعدادات المباراة', en: 'Match Settings' },
    defaultValue: 3,
    options: [
      { value: 3, label: { ar: '3 جولات (القاعدة الرسمية)', en: '3 Rounds (Official)' } },
      { value: 5, label: { ar: '5 جولات (مباراة طويلة)', en: '5 Rounds (Extended)' } },
    ],
  },
  {
    key: 'hintTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت التلميح', en: 'Hint Timer' },
    description: {
      ar: 'الوقت المتاح للملمّح لإرسال كلمة التلميح',
      en: 'Seconds allowed for the clue-giver to send a 1-word hint',
    },
    category: { ar: 'المؤقتات', en: 'Timers' },
    defaultValue: 30,
    options: [
      { value: 15, label: { ar: '15 ثانية (سريع)', en: '15s (Fast)' } },
      { value: 30, label: { ar: '30 ثانية (قياسي)', en: '30s (Standard)' } },
      { value: 45, label: { ar: '45 ثانية (مريح)', en: '45s (Relaxed)' } },
      { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
    ],
  },
  {
    key: 'guessTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت التخمين', en: 'Guess Timer' },
    description: {
      ar: 'الوقت المتاح للمخمّن لكتابة الكلمة الفرعية',
      en: 'Seconds allowed for the guesser to guess the sub-word',
    },
    category: { ar: 'المؤقتات', en: 'Timers' },
    defaultValue: 20,
    options: [
      { value: 15, label: { ar: '15 ثانية', en: '15s' } },
      { value: 20, label: { ar: '20 ثانية (قياسي)', en: '20s (Standard)' } },
      { value: 30, label: { ar: '30 ثانية', en: '30s' } },
      { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
    ],
  },
  {
    key: 'motherGuessTimerSeconds',
    type: 'select',
    label: { ar: 'مؤقت الكلمة الأم', en: 'Mother Word Timer' },
    description: {
      ar: 'مهلة التشاور لتخمين الكلمة الأم بعد كشف كلمة فرعية',
      en: 'Consultation time to guess the Mother Word',
    },
    category: { ar: 'المؤقتات', en: 'Timers' },
    defaultValue: 25,
    options: [
      { value: 15, label: { ar: '15 ثانية', en: '15s' } },
      { value: 25, label: { ar: '25 ثانية (قياسي)', en: '25s (Standard)' } },
      { value: 35, label: { ar: '35 ثانية', en: '35s' } },
      { value: 0, label: { ar: 'بدون مؤقت', en: 'No Timer' } },
    ],
  },
  {
    key: 'category',
    type: 'select',
    label: { ar: 'فئة الكلمات', en: 'Word Category' },
    description: {
      ar: 'اختر مجال الكلمات أو العب بالبنك الكامل (+100 مجموعة)',
      en: 'Choose a category or play the full bank (100+ sets)',
    },
    category: { ar: 'المحتوى', en: 'Content' },
    defaultValue: 'all',
    options: [
      { value: 'all', label: { ar: 'كل الفئات (متنوع)', en: 'All Categories' } },
      { value: 'food', label: { ar: 'أكل ومشروبات', en: 'Food & Drinks' } },
      { value: 'places', label: { ar: 'أماكن وسفر', en: 'Places & Travel' } },
      { value: 'nature', label: { ar: 'طبيعة وفضاء', en: 'Nature & Space' } },
      { value: 'daily', label: { ar: 'حياة وأدوات', en: 'Daily Life' } },
      { value: 'culture', label: { ar: 'ثقافة وفنون ورياضة', en: 'Culture & Sports' } },
      { value: 'history', label: { ar: 'تاريخ وتراث وعلوم', en: 'History & Science' } },
    ],
  },
  {
    key: 'startingTeam',
    type: 'select',
    label: { ar: 'الفريق البادئ', en: 'Starting Team' },
    description: {
      ar: 'تحديد الفريق الذي يبدأ الجولة الأولى (يتبادل الفريقان البداية تلقائياً بعدها)',
      en: 'Team starting Round 1 (teams alternate automatically afterwards)',
    },
    category: { ar: 'إعدادات المباراة', en: 'Match Settings' },
    defaultValue: 'random',
    options: [
      { value: 'random', label: { ar: 'قرعة عشوائية', en: 'Random Draw' } },
      { value: 'team_a', label: { ar: 'الفريق أ', en: 'Team A' } },
      { value: 'team_b', label: { ar: 'الفريق ب', en: 'Team B' } },
    ],
  },
  {
    key: 'teamAName',
    type: 'text',
    label: { ar: 'اسم الفريق أ', en: 'Team A Name' },
    description: { ar: 'الاسم الظاهر للفريق الأول', en: 'Display name for Team A' },
    category: { ar: 'أسماء الفرق', en: 'Team Names' },
    defaultValue: 'الفريق أ',
  },
  {
    key: 'teamBName',
    type: 'text',
    label: { ar: 'اسم الفريق ب', en: 'Team B Name' },
    description: { ar: 'الاسم الظاهر للفريق الثاني', en: 'Display name for Team B' },
    category: { ar: 'أسماء الفرق', en: 'Team Names' },
    defaultValue: 'الفريق ب',
  },
];

export const KALIMAT_AL_SIR_PRESETS: RulePreset[] = [
  {
    id: 'vault_official',
    label: { ar: 'الخزنة الرسمية', en: 'Official Vault' },
    description: {
      ar: 'أول فريق يحصد 3 جولات يفوز، مؤقتات قياسية (30/20/25 ثانية)',
      en: 'First to 3 rounds wins, standard timers (30/20/25s)',
    },
    values: {
      localPlayStyle: 'written',
      targetRounds: 3,
      hintTimerSeconds: 30,
      guessTimerSeconds: 20,
      motherGuessTimerSeconds: 25,
      category: 'all',
    },
  },
  {
    id: 'verbal_majlis',
    label: { ar: 'مجلس شفهي (بدون مؤقت)', en: 'Verbal Majlis (No Timer)' },
    description: {
      ar: 'لعب شفهي بأزرار المقدم اليدوية وبدون مؤقتات',
      en: 'Verbal play with manual host buttons and no timers',
    },
    values: {
      localPlayStyle: 'verbal_host',
      targetRounds: 3,
      hintTimerSeconds: 0,
      guessTimerSeconds: 0,
      motherGuessTimerSeconds: 0,
      category: 'all',
    },
  },
  {
    id: 'speed_vault',
    label: { ar: 'تحدي السرعة', en: 'Speed Vault' },
    description: {
      ar: 'مؤقتات سريعة 15 ثانية لكل خطوة',
      en: 'Fast 15-second timers for every step',
    },
    values: {
      localPlayStyle: 'written',
      targetRounds: 3,
      hintTimerSeconds: 15,
      guessTimerSeconds: 15,
      motherGuessTimerSeconds: 15,
      category: 'all',
    },
  },
];

export const KalimatAlSirPlugin: GamePlugin<KalimatAlSirState, KalimatAlSirAction, KalimatAlSirRules> = {
  meta: {
    id: 'kalimat-al-sir',
    status: 'playable',
    title: { ar: 'كلمة السر', en: 'Kalimat Al-Sir' },
    subtitle: {
      ar: 'تحدي الخزنة السرية — اكتشف الكلمة الأم من 5 كلمات فرعية',
      en: 'Secret Vault Challenge — Discover the Mother Word from 5 sub-words',
    },
    description: {
      ar: 'يتنافس فريقان (ملمّح ومخمّن) في كشف الكلمات الفرعية بتلميح من كلمة واحدة فقط لاكتشاف الكلمة الأم بأعلى نقاط قبل فتح الخزنة.',
      en: 'Two teams (Clue-Giver & Guesser) race to uncover 5 linked sub-words using single-word clues to crack the Mother Word.',
    },
    minPlayers: 4,
    maxPlayers: 4,
    estimatedMinutes: '10-20',
    accentToken: 'teal',
    iconKey: 'kalimat-al-sir',
    tags: [
      { ar: 'كلمات', en: 'Words' },
      { ar: 'فرق', en: 'Teams' },
      { ar: 'ذكاء', en: 'Brain' },
    ],
  },
  modes: KALIMAT_AL_SIR_MODES,
  defaultModeId: 'classic_4p',
  rulesSchema: KALIMAT_AL_SIR_RULES_SCHEMA,
  presets: KALIMAT_AL_SIR_PRESETS,
  getDefaultRules: () => ({ ...DEFAULT_KALIMAT_AL_SIR_RULES }),
  normalizeRules: normalizeKalimatAlSirRules,
  createInitialState: createInitialKalimatAlSirState,
  applyAction: applyKalimatAlSirAction,
  sanitizeStateForPlayer: sanitizeKalimatAlSirState,
  getCurrentTurnPlayerId: getKalimatCurrentTurnPlayerId,
  getTurnTimerSeconds: getKalimatTurnTimerSeconds,
  onTurnTimeout: resolveKalimatTimeout,
  getMatchSummary: (state): GameMatchSummary | null => {
    if (state.phase !== 'match_end') return null;

    let winnerTeamIndex = state.winnerTeamIndex;
    if (winnerTeamIndex === null) {
      if (state.teamScores[0] > state.teamScores[1]) winnerTeamIndex = 0;
      else if (state.teamScores[1] > state.teamScores[0]) winnerTeamIndex = 1;
    }

    const winnerPlayerIds =
      winnerTeamIndex !== null
        ? state.players.filter((p) => p.teamIndex === winnerTeamIndex).map((p) => p.id)
        : [];

    const playerKills: Record<string, number> = {};
    const playerBurns: Record<string, number> = {};
    for (const p of state.players) {
      playerKills[p.id] = state.teamScores[p.teamIndex];
      playerBurns[p.id] = state.teamRoundsWon[p.teamIndex];
    }

    return {
      winnerPlayerIds,
      winnerTeamIndex,
      playerKills,
      playerBurns,
    };
  },
};
