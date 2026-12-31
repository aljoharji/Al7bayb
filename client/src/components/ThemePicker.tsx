import React, { useEffect, useRef, useState } from 'react';
import { Palette, Check, Sparkles } from 'lucide-react';
import type { ThemeId } from '@al7bayb/shared';
import { useI18n } from '../i18n';

const THEME_SWATCHES: Array<{ id: ThemeId; bg: string; accent: string }> = [
  { id: 'majlis-wood', bg: '#211914', accent: '#c9975b' },
  { id: 'matte-charcoal', bg: '#191c20', accent: '#bfa17c' },
  { id: 'calm-sand', bg: '#f2ece2', accent: '#a2673f' },
  { id: 'olive-felt', bg: '#18211b', accent: '#c0a267' },
  { id: 'neon-cyber', bg: '#100e1c', accent: '#12e3f5' },
  { id: 'deep-night', bg: '#0e1420', accent: '#539bf5' },
  { id: 'royal-purple', bg: '#1b1324', accent: '#b774f0' },
  { id: 'soft-daylight', bg: '#f1f5f9', accent: '#1782ab' },
  { id: 'ramadan-gold', bg: '#0f1f1c', accent: '#efc036' },
  { id: 'classic-warm', bg: '#231714', accent: '#e37b4f' },
];

interface ThemePickerProps {
  theme: ThemeId;
  reducedMotion?: boolean;
  onChange: (theme: ThemeId) => void;
  onToggleReducedMotion?: () => void;
}

export const ThemePicker: React.FC<ThemePickerProps> = ({
  theme,
  reducedMotion = false,
  onChange,
  onToggleReducedMotion,
}) => {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [open]);

  return (
    <div className="theme-menu-wrap" ref={wrapRef}>
      <button
        id="theme-picker-btn"
        type="button"
        className="btn-icon"
        title={t.themeLabel}
        aria-label={t.themeLabel}
        onClick={() => setOpen((o) => !o)}
      >
        <Palette size={18} />
      </button>

      {open && (
        <div className="theme-popover" role="menu">
          {THEME_SWATCHES.map((item) => {
            const active = item.id === theme;
            return (
              <button
                key={item.id}
                id={`theme-opt-${item.id}`}
                type="button"
                className={`theme-option ${active ? 'active' : ''}`}
                onClick={() => {
                  onChange(item.id);
                  setOpen(false);
                }}
              >
                <span
                  className="theme-swatch"
                  style={{
                    background: `linear-gradient(135deg, ${item.bg} 55%, ${item.accent} 55%)`,
                  }}
                />
                <span style={{ flex: 1 }}>{t.themes[item.id]}</span>
                {active && <Check size={15} style={{ color: 'var(--accent)' }} />}
              </button>
            );
          })}

          {onToggleReducedMotion && (
            <button
              id="reduced-motion-toggle"
              type="button"
              className={`theme-option ${reducedMotion ? 'active' : ''}`}
              style={{
                marginTop: 6,
                paddingTop: 8,
                borderTop: '1px solid var(--border-subtle)',
              }}
              onClick={onToggleReducedMotion}
            >
              <Sparkles size={15} style={{ color: reducedMotion ? 'var(--text-muted)' : 'var(--accent)' }} />
              <span style={{ flex: 1 }}>
                {lang === 'ar' ? 'تقليل الأنميشنات' : 'Reduce Animations'}
              </span>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--accent)' }}>
                {reducedMotion ? (lang === 'ar' ? 'مفعّل' : 'ON') : (lang === 'ar' ? 'إيقاف' : 'OFF')}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
