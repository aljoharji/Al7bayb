import React from 'react';
import type { EggColor } from '@al7bayb/shared';

export const EGG_COLOR_META: Record<
  EggColor,
  { hex: string; light: string; dark: string; ar: string; en: string }
> = {
  red: { hex: '#EF4444', light: '#FCA5A5', dark: '#B91C1C', ar: 'أحمر', en: 'Red' },
  blue: { hex: '#3B82F6', light: '#93C5FD', dark: '#1D4ED8', ar: 'أزرق', en: 'Blue' },
  yellow: { hex: '#FACC15', light: '#FEF08A', dark: '#CA8A04', ar: 'أصفر', en: 'Yellow' },
  green: { hex: '#22C55E', light: '#86EFAC', dark: '#15803D', ar: 'أخضر', en: 'Green' },
  orange: { hex: '#F97316', light: '#FDBA74', dark: '#C2410C', ar: 'برتقالي', en: 'Orange' },
  purple: { hex: '#A855F7', light: '#D8B4FE', dark: '#7E22CE', ar: 'بنفسجي', en: 'Purple' },
};

interface PenguinTileProps {
  id: string;
  eggColor: EggColor | null;
  revealed: boolean;
  selectable: boolean;
  resolutionStatus?: 'matched' | 'mismatched' | 'stolen' | null;
  compact?: boolean;
  isStealable?: boolean;
  isAr: boolean;
  onClick?: () => void;
}

export const PenguinTile: React.FC<PenguinTileProps> = ({
  id,
  eggColor,
  revealed,
  selectable,
  resolutionStatus = null,
  compact = false,
  isStealable = false,
  isAr,
  onClick,
}) => {
  const colorMeta = eggColor ? EGG_COLOR_META[eggColor] : null;
  const label = isAr
    ? `بطريق ${id.replace('p', '#')}${revealed && colorMeta ? ` (${colorMeta.ar})` : ''}`
    : `Penguin ${id.replace('p', '#')}${revealed && colorMeta ? ` (${colorMeta.en})` : ''}`;

  return (
    <button
      type="button"
      className={[
        'pg-tile',
        compact ? 'pg-tile--compact' : '',
        revealed ? 'pg-tile--revealed' : '',
        selectable ? 'pg-tile--selectable' : '',
        isStealable ? 'pg-tile--stealable' : '',
        resolutionStatus ? `pg-tile--${resolutionStatus}` : '',
      ]
        .filter(Boolean)
        .join(' ')}
      disabled={!selectable}
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {/* Ice Nest Base */}
      <span className="pg-nest" aria-hidden="true" />

      {/* Glossy Colored Egg Underneath */}
      <span
        className="pg-egg"
        aria-hidden="true"
        style={
          colorMeta
            ? ({
                '--egg-hex': colorMeta.hex,
                '--egg-light': colorMeta.light,
                '--egg-dark': colorMeta.dark,
              } as React.CSSProperties)
            : undefined
        }
      >
        <span className="pg-egg-shine" />
      </span>

      {/* Cute Penguin Character */}
      <svg
        className="pg-penguin"
        viewBox="0 0 64 72"
        fill="none"
        aria-hidden="true"
      >
        {/* Shadow */}
        <ellipse cx="32" cy="66" rx="18" ry="4.5" fill="rgba(15, 23, 42, 0.18)" />
        {/* Flippers */}
        <path
          d="M12 34C7 39 7 49 12 52C15 53 17 47 17 41Z"
          fill="#1E293B"
        />
        <path
          d="M52 34C57 39 57 49 52 52C49 53 47 47 47 41Z"
          fill="#1E293B"
        />
        {/* Body */}
        <path
          d="M14 42C14 23 20 10 32 10C44 10 50 23 50 42C50 56 43 63 32 63C21 63 14 56 14 42Z"
          fill="#1E293B"
        />
        {/* White Belly */}
        <path
          d="M20 43C20 31 24 23 32 23C40 23 44 31 44 43C44 54 39 60 32 60C25 60 20 54 20 43Z"
          fill="#F8FAFC"
        />
        {/* Eyes */}
        <circle cx="25.5" cy="21" r="4" fill="#FFFFFF" />
        <circle cx="38.5" cy="21" r="4" fill="#FFFFFF" />
        <circle cx="26.2" cy="21.2" r="2" fill="#0F172A" />
        <circle cx="37.8" cy="21.2" r="2" fill="#0F172A" />
        <circle cx="27" cy="20.2" r="0.8" fill="#FFFFFF" />
        <circle cx="38.6" cy="20.2" r="0.8" fill="#FFFFFF" />
        {/* Cheeks */}
        <ellipse cx="21" cy="26" rx="2.8" ry="1.6" fill="#FDA4AF" fillOpacity="0.65" />
        <ellipse cx="43" cy="26" rx="2.8" ry="1.6" fill="#FDA4AF" fillOpacity="0.65" />
        {/* Beak */}
        <path
          d="M27.5 24.5C27.5 23.2 29.5 22.5 32 22.5C34.5 22.5 36.5 23.2 36.5 24.5C36.5 26.5 33.8 28.8 32 28.8C30.2 28.8 27.5 26.5 27.5 24.5Z"
          fill="#F59E0B"
        />
        {/* Feet */}
        <ellipse cx="24" cy="62.5" rx="5.5" ry="2.6" fill="#F59E0B" />
        <ellipse cx="40" cy="62.5" rx="5.5" ry="2.6" fill="#F59E0B" />
      </svg>

      {/* Status Badge */}
      {resolutionStatus === 'matched' && (
        <span className="pg-status-badge pg-status-badge--ok" aria-hidden="true">✓</span>
      )}
      {resolutionStatus === 'stolen' && (
        <span className="pg-status-badge pg-status-badge--steal" aria-hidden="true">⚡</span>
      )}
      {resolutionStatus === 'mismatched' && (
        <span className="pg-status-badge pg-status-badge--no" aria-hidden="true">✕</span>
      )}
    </button>
  );
};
