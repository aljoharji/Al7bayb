import React, { useState } from 'react';
import { X } from 'lucide-react';
import { AVATAR_OPTIONS, type PlayerProfile } from '@al7bayb/shared';
import { useI18n } from '../i18n';
import { loadLifetimeStats } from '../lib/storage';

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
  const { t } = useI18n();
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState(profile.avatar);
  const stats = loadLifetimeStats();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onSave({ ...profile, name: trimmed, avatar });
  };

  return (
    <div className="modal-backdrop" onClick={!requireName ? onClose : undefined}>
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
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

          <div style={{ marginBottom: 20 }}>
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

          {stats.gamesPlayed > 0 && (
            <div
              className="surface-elevated"
              style={{
                padding: '12px 14px',
                marginBottom: 18,
                display: 'flex',
                justifyContent: 'space-around',
                textAlign: 'center',
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{stats.gamesPlayed}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t.gamesPlayed}</div>
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.1rem', color: 'var(--accent)' }}>
                  {stats.wins}
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t.totalWins}</div>
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{stats.kills}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{t.totalKills}</div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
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
