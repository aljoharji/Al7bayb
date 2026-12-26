import type { LocalizedText } from '@al7bayb/shared';
import type { LifetimeBrowserStats } from './storage';

export interface AchievementDef {
  id: string;
  emoji: string;
  title: LocalizedText;
  description: LocalizedText;
  isUnlocked: (stats: LifetimeBrowserStats) => boolean;
}

function uniqueGamesPlayed(stats: LifetimeBrowserStats): number {
  return Object.values(stats.perGame).filter((g) => g.played > 0).length;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_game',
    emoji: '🎮',
    title: { ar: 'أول جلسة', en: 'First Match' },
    description: { ar: 'أكمل أول مباراة لك', en: 'Complete your first match' },
    isUnlocked: (s) => s.gamesPlayed >= 1,
  },
  {
    id: 'first_win',
    emoji: '🏆',
    title: { ar: 'أول فوز', en: 'First Victory' },
    description: { ar: 'اربح أول مباراة لك', en: 'Win your first match' },
    isUnlocked: (s) => s.wins >= 1,
  },
  {
    id: 'streak_3',
    emoji: '🔥',
    title: { ar: 'هاتريك!', en: 'Hat-Trick' },
    description: { ar: '3 انتصارات متتالية', en: 'Win 3 matches in a row' },
    isUnlocked: (s) => s.longestWinStreak >= 3,
  },
  {
    id: 'streak_5',
    emoji: '⚡',
    title: { ar: 'لا يُقهر', en: 'Unstoppable' },
    description: { ar: '5 انتصارات متتالية', en: 'Win 5 matches in a row' },
    isUnlocked: (s) => s.longestWinStreak >= 5,
  },
  {
    id: 'veteran_10',
    emoji: '🌙',
    title: { ar: 'لاعب متمرس', en: 'Regular' },
    description: { ar: 'أكمل 10 مباريات', en: 'Complete 10 matches' },
    isUnlocked: (s) => s.gamesPlayed >= 10,
  },
  {
    id: 'champion_10',
    emoji: '👑',
    title: { ar: 'بطل السهرة', en: 'Night Champion' },
    description: { ar: 'حقق 10 انتصارات', en: 'Reach 10 total wins' },
    isUnlocked: (s) => s.wins >= 10,
  },
  {
    id: 'explorer_3',
    emoji: '🧭',
    title: { ar: 'مستكشف', en: 'Explorer' },
    description: { ar: 'جرّب 3 ألعاب مختلفة', en: 'Play 3 different games' },
    isUnlocked: (s) => uniqueGamesPlayed(s) >= 3,
  },
  {
    id: 'explorer_6',
    emoji: '🃏',
    title: { ar: 'جوكر الجلسة', en: 'All-Rounder' },
    description: { ar: 'جرّب 6 ألعاب مختلفة', en: 'Play 6 different games' },
    isUnlocked: (s) => uniqueGamesPlayed(s) >= 6,
  },
  {
    id: 'jackaroo_winner',
    emoji: '💎',
    title: { ar: 'نجم جاكارو', en: 'Jackaroo Star' },
    description: { ar: 'اربح جولة جاكارو', en: 'Win a Jackaroo match' },
    isUnlocked: (s) => (s.perGame['jackaroo']?.wins ?? 0) >= 1,
  },
  {
    id: 'uno_winner',
    emoji: '🌈',
    title: { ar: 'ملك الأونو', en: 'UNO Ace' },
    description: { ar: 'اربح جولة أونو', en: 'Win an UNO match' },
    isUnlocked: (s) => (s.perGame['uno']?.wins ?? 0) >= 1,
  },
  {
    id: 'kills_10',
    emoji: '🎯',
    title: { ar: 'قناص الأحجار', en: 'Sharpshooter' },
    description: { ar: 'سجّل 10 عمليات أكل/هجوم', en: 'Score 10 captures or attacks' },
    isUnlocked: (s) => s.kills >= 10,
  },
];

export function computeUnlockedAchievementIds(stats: LifetimeBrowserStats): string[] {
  const existing = new Set(stats.unlockedAchievements ?? []);
  for (const ach of ACHIEVEMENTS) {
    if (ach.isUnlocked(stats)) {
      existing.add(ach.id);
    }
  }
  return Array.from(existing);
}
