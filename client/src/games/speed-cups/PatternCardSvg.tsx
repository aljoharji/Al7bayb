import React from 'react';
import type { SpeedCupsCard } from '@al7bayb/shared';
import { CUP_PALETTE, CupSymbolSvg } from './CupVisual';

interface PatternCardSvgProps {
  card: SpeedCupsCard;
  showSymbols: boolean;
}

const ThemeBackdrop: React.FC<{ card: SpeedCupsCard }> = ({ card }) => {
  switch (card.type) {
    case 'horizontal':
      return (
        <g opacity="0.22">
          <line x1="8" y1="64" x2="92" y2="64" stroke="#64748b" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M12 72 L88 72" stroke="#94a3b8" strokeWidth="1.2" strokeDasharray="3 3" />
          <polygon points="84,68 92,72 84,76" fill="#94a3b8" />
        </g>
      );
    case 'vertical':
      return (
        <g opacity="0.22">
          <line x1="50" y1="10" x2="50" y2="92" stroke="#64748b" strokeWidth="2.5" strokeDasharray="3 3" />
          <rect x="34" y="88" width="32" height="4" rx="2" fill="#475569" />
          <polygon points="46,14 50,7 54,14" fill="#94a3b8" />
        </g>
      );
    case 'cluster':
    default:
      switch (card.theme) {
        case 'house':
          return (
            <g opacity="0.18" stroke="#475569" strokeWidth="2" fill="none">
              <polygon points="50,12 18,44 82,44" fill="#cbd5e1" />
              <rect x="24" y="44" width="52" height="42" rx="3" fill="#e2e8f0" />
            </g>
          );
        case 'tree':
          return (
            <g opacity="0.18" stroke="#475569" strokeWidth="2" fill="none">
              <rect x="44" y="54" width="12" height="34" rx="2" fill="#92400e" />
              <circle cx="50" cy="36" r="28" fill="#86efac" />
            </g>
          );
        case 'rocket':
          return (
            <g opacity="0.18" stroke="#475569" strokeWidth="2" fill="none">
              <path d="M50,10 C62,24 64,54 60,72 L40,72 C36,54 38,24 50,10 Z" fill="#cbd5e1" />
              <polygon points="40,56 20,74 40,70" fill="#94a3b8" />
              <polygon points="60,56 80,74 60,70" fill="#94a3b8" />
            </g>
          );
        case 'boat':
          return (
            <g opacity="0.18" stroke="#475569" strokeWidth="2" fill="none">
              <polygon points="50,12 24,56 76,56" fill="#cbd5e1" />
              <path d="M22,68 L78,68 L70,86 L30,86 Z" fill="#94a3b8" />
            </g>
          );
        case 'crown':
          return (
            <g opacity="0.18" stroke="#475569" strokeWidth="2" fill="none">
              <polygon points="18,78 18,28 36,50 50,18 64,50 82,28 82,78" fill="#fde68a" />
            </g>
          );
        case 'pyramid':
          return (
            <g opacity="0.18" stroke="#475569" strokeWidth="2" fill="none">
              <polygon points="50,14 14,84 86,84" fill="#fde68a" />
            </g>
          );
        case 'butterfly':
          return (
            <g opacity="0.16" stroke="#475569" strokeWidth="2" fill="#cbd5e1">
              <ellipse cx="30" cy="34" rx="18" ry="14" />
              <ellipse cx="70" cy="34" rx="18" ry="14" />
              <ellipse cx="32" cy="68" rx="15" ry="12" />
              <ellipse cx="68" cy="68" rx="15" ry="12" />
              <rect x="46" y="24" width="8" height="52" rx="4" fill="#475569" />
            </g>
          );
        default:
          return (
            <g opacity="0.14" stroke="#64748b" strokeWidth="1.5" fill="none">
              <circle cx="50" cy="50" r="38" strokeDasharray="4 4" />
            </g>
          );
      }
  }
};

export const PatternCardSvg: React.FC<PatternCardSvgProps> = ({ card, showSymbols }) => {
  return (
    <svg
      viewBox="0 0 100 100"
      className="sc-card-svg"
      role="img"
      aria-label={card.title.en}
    >
      <ThemeBackdrop card={card} />
      {card.slots.map((slot, idx) => {
        const color = card.solution[idx];
        const pal = CUP_PALETTE[color];
        const cupW = card.type === 'vertical' ? 14 : 15;
        const cupH = card.type === 'vertical' ? 13 : 16;
        const x = slot.x;
        const y = slot.y;
        return (
          <g key={idx} transform={`translate(${x}, ${y})`}>
            {/* Mini cup silhouette matching Speed Cups card art */}
            <path
              d={`M ${-cupW * 0.42} ${-cupH * 0.45} L ${cupW * 0.42} ${-cupH * 0.45} L ${cupW * 0.52} ${cupH * 0.45} L ${-cupW * 0.52} ${cupH * 0.45} Z`}
              fill={pal.main}
              stroke="#0f172a"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <ellipse
              cx={0}
              cy={-cupH * 0.45}
              rx={cupW * 0.42}
              ry={1.6}
              fill={pal.light}
              stroke="#0f172a"
              strokeWidth="0.9"
            />
            {showSymbols && <CupSymbolSvg color={color} cx={0} cy={0.5} size={4.2} />}
          </g>
        );
      })}
    </svg>
  );
};
