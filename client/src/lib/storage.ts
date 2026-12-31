import { AVATAR_OPTIONS, type Language, type PlayerProfile, type ThemeId } from '@al7bayb/shared';
import { computeUnlockedAchievementIds } from './achievements';

const KEYS = {
  profile: 'al7bayb_profile_v1',
  theme: 'al7bayb_theme_v1',
  lang: 'al7bayb_lang_v1',
  muted: 'al7bayb_muted_v1',
  reducedMotion: 'al7bayb_reduced_motion_v1',
  stats: 'al7bayb_lifetime_stats_v1',
  presetPrefix: 'al7bayb_preset_',
  favoriteGames: 'al7bayb_favorite_games_v1',
  onlineSession: 'al7bayb_online_session_v1',
  localSession: 'al7bayb_local_session_v1',
};

const VALID_THEMES: ThemeId[] = [
  'majlis-wood',
  'matte-charcoal',
  'calm-sand',
  'olive-felt',
  'neon-cyber',
  'deep-night',
  'royal-purple',
  'soft-daylight',
  'ramadan-gold',
  'classic-warm',
];

export interface PerGameStats {
  played: number;
  wins: number;
  lastWinAt?: string;
  lastPlayedAt?: string;
}

export interface LifetimeBrowserStats {
  gamesPlayed: number;
  wins: number;
  kills: number;
  currentWinStreak: number;
  longestWinStreak: number;
  perGame: Record<string, PerGameStats>;
  unlockedAchievements: string[];
}

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID();
  }
  return `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function loadPlayerProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(KEYS.profile);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
      if (parsed.id && parsed.name) {
        return {
          id: parsed.id,
          name: parsed.name,
          avatar: parsed.avatar || AVATAR_OPTIONS[0],
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  const fresh: PlayerProfile = {
    id: randomId(),
    name: '',
    avatar: AVATAR_OPTIONS[Math.floor(Math.random() * AVATAR_OPTIONS.length)],
  };
  savePlayerProfile(fresh);
  return fresh;
}

export function savePlayerProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(KEYS.profile, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function loadStoredTheme(): ThemeId {
  try {
    const t = localStorage.getItem(KEYS.theme) as ThemeId | null;
    if (t && VALID_THEMES.includes(t)) {
      return t;
    }
  } catch {
    // ignore
  }
  return 'majlis-wood';
}

export function saveStoredTheme(theme: ThemeId): void {
  try {
    localStorage.setItem(KEYS.theme, theme);
  } catch {
    // ignore
  }
}

export function loadStoredLanguage(): Language {
  try {
    const l = localStorage.getItem(KEYS.lang);
    if (l === 'ar' || l === 'en') return l;
  } catch {
    // ignore
  }
  return 'ar';
}

export function saveStoredLanguage(lang: Language): void {
  try {
    localStorage.setItem(KEYS.lang, lang);
  } catch {
    // ignore
  }
}

export function loadSoundMuted(): boolean {
  try {
    return localStorage.getItem(KEYS.muted) === '1';
  } catch {
    return false;
  }
}

export function saveSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(KEYS.muted, muted ? '1' : '0');
  } catch {
    // ignore
  }
}

function emptyLifetimeStats(): LifetimeBrowserStats {
  return {
    gamesPlayed: 0,
    wins: 0,
    kills: 0,
    currentWinStreak: 0,
    longestWinStreak: 0,
    perGame: {},
    unlockedAchievements: [],
  };
}

export function loadLifetimeStats(): LifetimeBrowserStats {
  try {
    const raw = localStorage.getItem(KEYS.stats);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LifetimeBrowserStats>;
      const base: LifetimeBrowserStats = {
        gamesPlayed: parsed.gamesPlayed ?? 0,
        wins: parsed.wins ?? 0,
        kills: parsed.kills ?? 0,
        currentWinStreak: parsed.currentWinStreak ?? 0,
        longestWinStreak: parsed.longestWinStreak ?? 0,
        perGame: parsed.perGame && typeof parsed.perGame === 'object' ? parsed.perGame : {},
        unlockedAchievements: Array.isArray(parsed.unlockedAchievements) ? parsed.unlockedAchievements : [],
      };
      base.unlockedAchievements = computeUnlockedAchievementIds(base);
      return base;
    }
  } catch {
    // ignore
  }
  return emptyLifetimeStats();
}

export function recordLifetimeMatch(didWin: boolean, kills: number, gameId?: string): LifetimeBrowserStats {
  const cur = loadLifetimeStats();
  const nextStreak = didWin ? cur.currentWinStreak + 1 : 0;
  const nowIso = new Date().toISOString();
  const nextPerGame: Record<string, PerGameStats> = { ...cur.perGame };
  if (gameId) {
    const prevGame = nextPerGame[gameId] ?? { played: 0, wins: 0 };
    nextPerGame[gameId] = {
      played: prevGame.played + 1,
      wins: prevGame.wins + (didWin ? 1 : 0),
      lastPlayedAt: nowIso,
      lastWinAt: didWin ? nowIso : prevGame.lastWinAt,
    };
  }
  const next: LifetimeBrowserStats = {
    gamesPlayed: cur.gamesPlayed + 1,
    wins: cur.wins + (didWin ? 1 : 0),
    kills: cur.kills + kills,
    currentWinStreak: nextStreak,
    longestWinStreak: Math.max(cur.longestWinStreak, nextStreak),
    perGame: nextPerGame,
    unlockedAchievements: cur.unlockedAchievements,
  };
  next.unlockedAchievements = computeUnlockedAchievementIds(next);
  try {
    localStorage.setItem(KEYS.stats, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadFavoriteGames(): string[] {
  try {
    const raw = localStorage.getItem(KEYS.favoriteGames);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter((id): id is string => typeof id === 'string');
      }
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveFavoriteGames(gameIds: string[]): void {
  try {
    localStorage.setItem(KEYS.favoriteGames, JSON.stringify(gameIds));
  } catch {
    // ignore
  }
}

export function loadSavedGamePreset(gameId: string): Record<string, unknown> | null {
  try {
    const raw = localStorage.getItem(`${KEYS.presetPrefix}${gameId}`);
    return raw ? (JSON.parse(raw) as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function saveGamePreset(gameId: string, rules: Record<string, unknown>): void {
  try {
    localStorage.setItem(`${KEYS.presetPrefix}${gameId}`, JSON.stringify(rules));
  } catch {
    // ignore
  }
}

export function loadReducedMotion(): boolean {
  try {
    return localStorage.getItem(KEYS.reducedMotion) === '1';
  } catch {
    return false;
  }
}

export function saveReducedMotion(reduced: boolean): void {
  try {
    localStorage.setItem(KEYS.reducedMotion, reduced ? '1' : '0');
  } catch {
    // ignore
  }
}

export interface StoredOnlineSession {
  code: string;
  isHost: boolean;
}

export function loadOnlineSession(): StoredOnlineSession | null {
  try {
    const raw = sessionStorage.getItem(KEYS.onlineSession);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredOnlineSession>;
    if (parsed.code && typeof parsed.code === 'string') {
      return { code: parsed.code, isHost: Boolean(parsed.isHost) };
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveOnlineSession(session: StoredOnlineSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(KEYS.onlineSession);
    } else {
      sessionStorage.setItem(KEYS.onlineSession, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}

export function loadLocalSession<T>(): T | null {
  try {
    const raw = sessionStorage.getItem(KEYS.localSession);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function saveLocalSession(session: unknown | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(KEYS.localSession);
    } else {
      sessionStorage.setItem(KEYS.localSession, JSON.stringify(session));
    }
  } catch {
    // ignore
  }
}
