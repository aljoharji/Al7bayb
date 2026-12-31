import React from 'react';
import { Volume2, VolumeX, Languages } from 'lucide-react';
import type { PlayerProfile, ThemeId } from '@al7bayb/shared';
import { useI18n } from '../i18n';
import { ThemePicker } from './ThemePicker';

interface NavbarProps {
  profile: PlayerProfile;
  theme: ThemeId;
  reducedMotion?: boolean;
  muted: boolean;
  onChangeTheme: (theme: ThemeId) => void;
  onToggleReducedMotion?: () => void;
  onToggleMute: () => void;
  onOpenProfile: () => void;
  onGoHome: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  profile,
  theme,
  reducedMotion = false,
  muted,
  onChangeTheme,
  onToggleReducedMotion,
  onToggleMute,
  onOpenProfile,
  onGoHome,
}) => {
  const { t, toggleLang } = useI18n();

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <button id="brand-home-btn" type="button" className="brand-btn" onClick={onGoHome}>
          <span className="brand-mark" aria-hidden="true">
            ◈
          </span>
          <span style={{ textAlign: 'start' }}>
            <span>{t.brand}</span>
            <span className="brand-sub">{t.brandTagline}</span>
          </span>
        </button>

        <div className="nav-controls">
          <ThemePicker
            theme={theme}
            reducedMotion={reducedMotion}
            onChange={onChangeTheme}
            onToggleReducedMotion={onToggleReducedMotion}
          />

          <button
            id="mute-toggle-btn"
            type="button"
            className="btn-icon"
            title={muted ? t.soundOff : t.soundOn}
            aria-label={muted ? t.soundOff : t.soundOn}
            onClick={onToggleMute}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          <button
            id="lang-toggle-btn"
            type="button"
            className="btn-icon"
            style={{ width: 'auto', padding: '0 11px', gap: '5px', fontSize: '0.82rem', fontWeight: 600 }}
            onClick={toggleLang}
          >
            <Languages size={15} />
            <span>{t.switchLang}</span>
          </button>

          <button
            id="profile-open-btn"
            type="button"
            className="profile-chip"
            onClick={onOpenProfile}
          >
            <span>{profile.avatar}</span>
            <span className="profile-chip-name">{profile.name || t.profile}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
