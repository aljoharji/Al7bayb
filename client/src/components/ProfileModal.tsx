import React, { useState } from 'react';
import { Trophy, X, Award, BarChart3 } from 'lucide-react';
import { ALL_GAME_CARDS, AVATAR_OPTIONS, type PlayerProfile } from '@al7bayb/shared';
import { useI18n } from '../i18n';
import { loadLifetimeStats } from '../lib/storage';
import { ACHIEVEMENTS } from '../lib/achievements';

interface ProfileModalProps {
  profile: PlayerProfile;
  requireName?: boolean;
  onSave: (next: PlayerProfile) => void;
  onClose?: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profile,
  requireName = false,
  onSave,
  onClose,
}) => {
  const { t, loc, lang } = useI18n();
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState(profile.avatar);
  const stats = loadLifetimeStats();

  const winRate =
    stats.gamesPlayed > 0 ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;

  const unlockedSet = new Set(stats.unlockedAchievements);

  const perGameRows = Object.entries(stats.perGame)
    .filter(([, g]) => g.played > 0)
    .map(([gameId, g]) => {
      const card = ALL_GAME_CARDS.find((c) => c.id === gameId);
      return {
        gameId,
        title: card ? loc(card.title) : gameId,
        ...g,
      };
    })
    .sort((a, b) => b.played - a.played);

  const formatDate = (iso?: string) => {
    if (!iso) return t.noWinYetLabel;
    try {
      return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA' : 'en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({ ...profile, name: trimmed, avatar });
  };

  return (
    <div className="modal-backdrop" onClick={!requireName ? onClose : undefined}>
      <div
        className="modal-panel profile-modal-panel"
        style={{ maxWidth: 560 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">{t.editProfile}</h2>
          {!requireName && onClose && (
            <button type="button" className="btn-icon" onClick={onClose} aria-label={t.close}>
              <X size={18} />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label
              htmlFor="profile-name-input"
              style={{ display: 'block', fontSize: '0.88rem', fontWeight: 600, marginBottom: 6 }}
            >
              {t.yourName}
            </label>
            <input
              id="profile-name-input"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={22}
              autoFocus
              placeholder={t.yourName}
              required
            />
          </div>

          <div style={{ marginBottom: 18 }}>
            <span style={{ display: 'block', fontSize: '0.88rem', fontWeight: 600 }}>
              {t.chooseAvatar}
            </span>
            <div className="avatar-grid">
              {AVATAR_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className={`avatar-option ${avatar === emoji ? 'active' : ''}`}
                  onClick={() => setAvatar(emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* General Stats */}
          <div className="profile-section">
            <h4 className="profile-section-title">
              <BarChart3 size={15} />
              <span>{t.myStats}</span>
            </h4>
            <div className="surface-elevated profile-stats-grid">
              <div className="profile-stat-cell">
                <div className="profile-stat-val">{stats.gamesPlayed}</div>
                <div className="profile-stat-label">{t.gamesPlayed}</div>
              </div>
              <div className="profile-stat-cell">
                <div className="profile-stat-val accent">{stats.wins}</div>
                <div className="profile-stat-label">{t.totalWins}</div>
              </div>
              <div className="profile-stat-cell">
                <div className="profile-stat-val">{winRate}%</div>
                <div className="profile-stat-label">{t.winRateLabel}</div>
              </div>
              <div className="profile-stat-cell">
                <div className="profile-stat-val">{stats.longestWinStreak}</div>
                <div className="profile-stat-label">{t.longestStreakLabel}</div>
              </div>
            </div>
          </div>

          {/* Per-Game Stats */}
          {perGameRows.length > 0 && (
            <div className="profile-section">
              <h4 className="profile-section-title">
                <Trophy size={15} />
                <span>{t.perGameStatsTitle}</span>
              </h4>
              <div className="profile-per-game-list">
                {perGameRows.map((row) => (
                  <div key={row.gameId} className="profile-per-game-row">
                    <div>
                      <div className="profile-per-game-name">{row.title}</div>
                      <div className="profile-per-game-sub">
                        {t.lastWinLabel}: {formatDate(row.lastWinAt)}
                      </div>
                    </div>
                    <div className="profile-per-game-nums">
                      <span className="game-tag">
                        {t.gamesPlayed}: {row.played}
                      </span>
                      <span className="game-tag profile-win-tag">
                        {t.totalWins}: {row.wins}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Achievements */}
          <div className="profile-section">
            <h4 className="profile-section-title">
              <Award size={15} />
              <span>{t.achievementsTitle}</span>
              <span className="profile-ach-count">
                {unlockedSet.size} / {ACHIEVEMENTS.length} {t.achievementsUnlockedCount}
              </span>
            </h4>
            <div className="profile-achievements-grid">
              {ACHIEVEMENTS.map((ach) => {
                const unlocked = unlockedSet.has(ach.id);
                return (
                  <div
                    key={ach.id}
                    className={`profile-ach-card ${unlocked ? 'unlocked' : 'locked'}`}
                  >
                    <div className="profile-ach-emoji" aria-hidden="true">
                      {ach.emoji}
                    </div>
                    <div className="profile-ach-body">
                      <div className="profile-ach-title">{loc(ach.title)}</div>
                      <div className="profile-ach-desc">{loc(ach.description)}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 18 }}>
            {!requireName && onClose && (
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                {t.cancel}
              </button>
            )}
            <button
              id="profile-save-btn"
              type="submit"
              className="btn btn-primary"
              disabled={!name.trim()}
            >
              {t.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
