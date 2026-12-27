import React from 'react';
import type { SpeedCupsColor } from '@al7bayb/shared';

export const CUP_PALETTE: Record<
  SpeedCupsColor,
  { main: string; light: string; dark: string; rim: string; labelAr: string; labelEn: string }
> = {
  red: {
    main: '#ef4444',
    light: '#f87171',
    dark: '#b91c1c',
    rim: '#fecaca',
    labelAr: 'أحمر',
    labelEn: 'Red',
  },
  blue: {
    main: '#3b82f6',
    light: '#60a5fa',
    dark: '#1d4ed8',
    rim: '#bfdbfe',
    labelAr: 'أزرق',
    labelEn: 'Blue',
  },
  yellow: {
    main: '#eab308',
    light: '#fde047',
    dark: '#a16207',
    rim: '#fef08a',
    labelAr: 'أصفر',
    labelEn: 'Yellow',
  },
  green: {
    main: '#22c55e',
    light: '#4ade80',
    dark: '#15803d',
    rim: '#bbf7d0',
    labelAr: 'أخضر',
    labelEn: 'Green',
  },
  black: {
    main: '#1e293b',
    light: '#475569',
    dark: '#090d16',
    rim: '#94a3b8',
    labelAr: 'أسود',
    labelEn: 'Black',
  },
};

export const CupSymbolSvg: React.FC<{ color: SpeedCupsColor; cx?: number; cy?: number; size?: number }> = ({
  color,
  cx = 32,
  cy = 34,
  size = 10,
}) => {
  const fill = color === 'yellow' ? '#1e293b' : '#ffffff';
  switch (color) {
    case 'red':
      return <circle cx={cx} cy={cy} r={size * 0.72} fill={fill} opacity={0.92} />;
    case 'blue': {
      const h = size * 0.85;
      return (
        <polygon
          points={`${cx},${cy - h} ${cx - h * 0.9},${cy + h * 0.75} ${cx + h * 0.9},${cy + h * 0.75}`}
          fill={fill}
          opacity={0.92}
        />
      );
    }
    case 'yellow': {
      const r = size * 0.9;
      return (
        <polygon
          points={`${cx},${cy - r} ${cx + r * 0.28},${cy - r * 0.28} ${cx + r},${cy - r * 0.22} ${cx + r * 0.42},${cy + r * 0.24} ${cx + r * 0.62},${cy + r * 0.92} ${cx},${cy + r * 0.5} ${cx - r * 0.62},${cy + r * 0.92} ${cx - r * 0.42},${cy + r * 0.24} ${cx - r},${cy - r * 0.22} ${cx - r * 0.28},${cy - r * 0.28}`}
          fill={fill}
          opacity={0.9}
        />
      );
    }
    case 'green': {
      const s = size * 0.72;
      return <rect x={cx - s} y={cy - s} width={s * 2} height={s * 2} rx={2} fill={fill} opacity={0.92} />;
    }
    case 'black': {
      const d = size * 0.88;
      return (
        <polygon
          points={`${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`}
          fill={fill}
          opacity={0.92}
        />
      );
    }
  }
};

interface CupVisualProps {
  color: SpeedCupsColor;
  size?: number;
  showSymbol?: boolean;
  className?: string;
}

export const CupVisual: React.FC<CupVisualProps> = ({
  color,
  size = 52,
  showSymbol = false,
  className = '',
}) => {
  const pal = CUP_PALETTE[color];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-label={pal.labelEn}
    >
      <defs>
        <linearGradient id={`cup-grad-${color}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={pal.light} />
          <stop offset="45%" stopColor={pal.main} />
          <stop offset="100%" stopColor={pal.dark} />
        </linearGradient>
      </defs>
      {/* Shadow */}
      <ellipse cx="32" cy="56" rx="20" ry="4.5" fill="rgba(0,0,0,0.28)" />
      {/* Cup body (inverted cup shape like Speed Cups!) */}
      <path
        d="M16 18 L48 18 L52 51 C52 54 43 56 32 56 C21 56 12 54 12 51 Z"
        fill={`url(#cup-grad-${color})`}
        stroke="rgba(255,255,255,0.25)"
        strokeWidth="1.5"
      />
      {/* Top base of inverted cup */}
      <ellipse cx="32" cy="18" rx="16" ry="5" fill={pal.light} stroke={pal.rim} strokeWidth="1.5" />
      {/* Bottom rim */}
      <path
        d="M12 50 C12 53.5 21 55.5 32 55.5 C43 55.5 52 53.5 52 50"
        fill="none"
        stroke={pal.rim}
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.7"
      />
      {/* Highlight */}
      <path
        d="M21 24 L19 48"
        stroke="rgba(255,255,255,0.32)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {showSymbol && <CupSymbolSvg color={color} cx={32} cy={38} size={9.5} />}
    </svg>
  );
};
