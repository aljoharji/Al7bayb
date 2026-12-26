import React from 'react';
import type { UnoCard, UnoCardColor } from '@al7bayb/shared';

interface UnoCardViewProps {
  card: UnoCard;
  size?: 'sm' | 'md' | 'lg';
  playable?: boolean;
  jumpIn?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
  title?: string;
}

const COLOR_HEX: Record<UnoCardColor, { main: string; dark: string; light: string }> = {
  red: { main: '#D92B2B', dark: '#9E1818', light: '#F04E4E' },
  blue: { main: '#1E64D8', dark: '#124196', light: '#4488F2' },
  green: { main: '#229A48', dark: '#14692F', light: '#38B860' },
  yellow: { main: '#E5B80B', dark: '#B38904', light: '#F8D130' },
  wild: { main: '#1C1E26', dark: '#0E1015', light: '#303442' },
};

function getCornerText(card: UnoCard): string {
  switch (card.kind) {
    case 'number':
      return String(card.value ?? 0);
    case 'skip':
      return '⊘';
    case 'reverse':
      return '⇄';
    case 'draw2':
      return '+2';
    case 'wild':
      return 'W';
    case 'wild4':
      return '+4';
  }
}

export const UnoCardView: React.FC<UnoCardViewProps> = ({
  card,
  size = 'md',
  playable = false,
  jumpIn = false,
  dimmed = false,
  onClick,
  title,
}) => {
  const palette = COLOR_HEX[card.color];
  const corner = getCornerText(card);
  const gradId = `uno-grad-${card.color}-${card.id}`;

  const renderCenterArt = () => {
    if (card.kind === 'number') {
      const val = card.value ?? 0;
      const needsUnderline = val === 6 || val === 9;
      return (
        <g>
          <text
            x="50"
            y="84"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="52"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, sans-serif"
            stroke="rgba(0,0,0,0.35)"
            strokeWidth="2.5"
            paintOrder="stroke"
          >
            {val}
          </text>
          {needsUnderline && (
            <rect x="35" y="90" width="30" height="4.5" rx="2" fill="#FFFFFF" />
          )}
        </g>
      );
    }

    if (card.kind === 'skip') {
      return (
        <g transform="translate(50,70)">
          <circle cx="0" cy="0" r="22" fill="none" stroke="#FFFFFF" strokeWidth="6.5" />
          <line x1="-15" y1="15" x2="15" y2="-15" stroke="#FFFFFF" strokeWidth="6.5" strokeLinecap="round" />
        </g>
      );
    }

    if (card.kind === 'reverse') {
      return (
        <g transform="translate(50,70)" fill="#FFFFFF">
          <path d="M-18,-6 C-12,-20 8,-22 18,-10 L22,-15 L23,0 L8,-2 L13,-7 C6,-14 -8,-13 -12,-3 Z" />
          <path d="M18,6 C12,20 -8,22 -18,10 L-22,15 L-23,0 L-8,2 L-13,7 C-6,14 8,13 12,3 Z" />
        </g>
      );
    }

    if (card.kind === 'draw2') {
      return (
        <g>
          <rect
            x="28"
            y="46"
            width="24"
            height="34"
            rx="4"
            fill="#FFFFFF"
            stroke={palette.dark}
            strokeWidth="2"
            transform="rotate(-10 40 63)"
          />
          <rect
            x="46"
            y="54"
            width="24"
            height="34"
            rx="4"
            fill="#FFFFFF"
            stroke={palette.dark}
            strokeWidth="2"
            transform="rotate(8 58 71)"
          />
          <text
            x="58"
            y="77"
            textAnchor="middle"
            direction="ltr"
            unicodeBidi="bidi-override"
            fill={palette.main}
            fontSize="16"
            fontWeight="900"
            fontFamily="system-ui, sans-serif"
          >
            +2
          </text>
        </g>
      );
    }

    if (card.kind === 'wild') {
      return (
        <g transform="translate(50,70) rotate(-22)">
          <clipPath id={`clip-wild-${card.id}`}>
            <ellipse cx="0" cy="0" rx="25" ry="34" />
          </clipPath>
          <g clipPath={`url(#clip-wild-${card.id})`}>
            <rect x="-30" y="-40" width="30" height="40" fill="#D92B2B" />
            <rect x="0" y="-40" width="30" height="40" fill="#1E64D8" />
            <rect x="-30" y="0" width="30" height="40" fill="#E5B80B" />
            <rect x="0" y="0" width="30" height="40" fill="#229A48" />
          </g>
          <ellipse cx="0" cy="0" rx="25" ry="34" fill="none" stroke="#FFFFFF" strokeWidth="3" />
        </g>
      );
    }

    // wild4
    return (
      <g>
        <rect x="24" y="48" width="18" height="26" rx="3.5" fill="#D92B2B" stroke="#FFF" strokeWidth="1.8" transform="rotate(-12 33 61)" />
        <rect x="37" y="40" width="18" height="26" rx="3.5" fill="#1E64D8" stroke="#FFF" strokeWidth="1.8" transform="rotate(-4 46 53)" />
        <rect x="46" y="54" width="18" height="26" rx="3.5" fill="#E5B80B" stroke="#FFF" strokeWidth="1.8" transform="rotate(6 55 67)" />
        <rect x="57" y="64" width="18" height="26" rx="3.5" fill="#229A48" stroke="#FFF" strokeWidth="1.8" transform="rotate(14 66 77)" />
      </g>
    );
  };

  const cls = [
    'uno-card-btn',
    `size-${size}`,
    playable ? 'is-playable' : '',
    jumpIn ? 'is-jumpin' : '',
    dimmed ? 'is-dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick } : {})}
      className={cls}
      title={title}
      aria-label={title ?? corner}
    >
      {jumpIn && <span className="uno-jumpin-pill">⚡</span>}
      <svg viewBox="0 0 100 140" className="uno-card-svg" aria-hidden="true">
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={palette.light} />
            <stop offset="100%" stopColor={palette.dark} />
          </linearGradient>
        </defs>

        {/* Outer white card frame */}
        <rect x="1" y="1" width="98" height="138" rx="11" fill="#FFFFFF" stroke="rgba(0,0,0,0.2)" strokeWidth="1.5" />
        {/* Colored inner body */}
        <rect x="6" y="6" width="88" height="128" rx="8" fill={`url(#${gradId})`} />

        {/* Classic tilted center oval */}
        <ellipse
          cx="50"
          cy="70"
          rx="31"
          ry="46"
          transform="rotate(24 50 70)"
          fill="rgba(255,255,255,0.16)"
          stroke="rgba(255,255,255,0.88)"
          strokeWidth="3"
        />

        {/* Top-left corner index */}
        <text
          x="18"
          y="26"
          textAnchor="middle"
          direction="ltr"
          unicodeBidi="bidi-override"
          fill="#FFFFFF"
          fontSize="14"
          fontWeight="900"
          fontFamily="system-ui, sans-serif"
          stroke="rgba(0,0,0,0.35)"
          strokeWidth="1.2"
          paintOrder="stroke"
        >
          {corner}
        </text>

        {/* Bottom-right corner index */}
        <g transform="rotate(180 50 70)">
          <text
            x="18"
            y="26"
            textAnchor="middle"
            direction="ltr"
            unicodeBidi="bidi-override"
            fill="#FFFFFF"
            fontSize="14"
            fontWeight="900"
            fontFamily="system-ui, sans-serif"
            stroke="rgba(0,0,0,0.35)"
            strokeWidth="1.2"
            paintOrder="stroke"
          >
            {corner}
          </text>
        </g>

        {renderCenterArt()}
      </svg>
    </Tag>
  );
};

interface UnoCardBackProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  onClick?: () => void;
  disabled?: boolean;
  label?: string;
}

export const UnoCardBack: React.FC<UnoCardBackProps> = ({
  size = 'md',
  onClick,
  disabled = false,
  label,
}) => {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      {...(onClick ? { type: 'button' as const, onClick, disabled } : {})}
      className={`uno-card-back size-${size} ${onClick && !disabled ? 'clickable' : ''}`}
      aria-label={label ?? 'UNO Card Back'}
    >
      <svg viewBox="0 0 100 140" className="uno-card-svg" aria-hidden="true">
        <rect x="1" y="1" width="98" height="138" rx="11" fill="#FFFFFF" stroke="rgba(0,0,0,0.22)" strokeWidth="1.5" />
        <rect x="6" y="6" width="88" height="128" rx="8" fill="#171921" />
        <ellipse
          cx="50"
          cy="70"
          rx="32"
          ry="46"
          transform="rotate(24 50 70)"
          fill="#D92B2B"
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
        <text
          x="50"
          y="78"
          textAnchor="middle"
          transform="rotate(-18 50 70)"
          fill="#F8D130"
          fontSize="26"
          fontWeight="900"
          fontStyle="italic"
          fontFamily="system-ui, sans-serif"
          stroke="#171921"
          strokeWidth="3"
          paintOrder="stroke"
        >
          UNO
        </text>
      </svg>
    </Tag>
  );
};
