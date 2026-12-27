import React, { useId } from 'react';
import type { SetCard, SetColor, SetShading, SetShape } from '@al7bayb/shared';

export const SET_COLOR_HEX: Record<SetColor, { main: string; soft: string; code: string; ar: string; en: string }> = {
  red: { main: '#E11D48', soft: 'rgba(225, 29, 72, 0.12)', code: 'R', ar: 'أحمر', en: 'Red' },
  green: { main: '#059669', soft: 'rgba(5, 150, 105, 0.12)', code: 'G', ar: 'أخضر', en: 'Green' },
  purple: { main: '#7C3AED', soft: 'rgba(124, 58, 237, 0.12)', code: 'P', ar: 'بنفسجي', en: 'Purple' },
};

const SHADING_SYMBOL: Record<SetShading, string> = {
  solid: '●',
  striped: '▤',
  open: '○',
};

const SHAPE_SYMBOL: Record<SetShape, string> = {
  oval: '⬭',
  squiggle: '∿',
  diamond: '◆',
};

interface SetCardViewProps {
  card: SetCard;
  selected?: boolean;
  hinted?: boolean;
  disabled?: boolean;
  showHelpers?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

const ShapeSvg: React.FC<{
  shape: SetShape;
  color: string;
  shading: SetShading;
  patternId: string;
  compact?: boolean;
}> = ({ shape, color, shading, patternId, compact }) => {
  const fill =
    shading === 'solid'
      ? color
      : shading === 'striped'
        ? `url(#${patternId})`
        : 'transparent';

  const strokeWidth = compact ? 3.5 : 3;

  const renderShape = () => {
    switch (shape) {
      case 'oval':
        return (
          <rect
            x="10"
            y="8"
            width="80"
            height="36"
            rx="18"
            ry="18"
            fill={fill}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        );
      case 'diamond':
        return (
          <polygon
            points="50,6 92,26 50,46 8,26"
            fill={fill}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
          />
        );
      case 'squiggle':
        return (
          <path
            d="M 14,34 C 8,20 18,7 34,11 C 46,14 53,22 65,16 C 77,10 89,14 88,28 C 87,41 72,46 58,41 C 45,36 39,30 28,37 C 20,42 16,40 14,34 Z"
            fill={fill}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        );
    }
  };

  return (
    <svg
      viewBox="0 0 100 52"
      className={compact ? 'set-shape-svg compact' : 'set-shape-svg'}
      aria-hidden="true"
    >
      <defs>
        <pattern
          id={patternId}
          width="7"
          height="7"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <line x1="0" y1="0" x2="0" y2="7" stroke={color} strokeWidth="3" />
        </pattern>
      </defs>
      {renderShape()}
    </svg>
  );
};

export const SetCardView: React.FC<SetCardViewProps> = ({
  card,
  selected = false,
  hinted = false,
  disabled = false,
  showHelpers = false,
  compact = false,
  onClick,
}) => {
  const uid = useId().replace(/:/g, '');
  const colorMeta = SET_COLOR_HEX[card.color];

  const classes = [
    'set-card',
    selected ? 'is-selected' : '',
    hinted ? 'is-hinted' : '',
    compact ? 'is-compact' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const ariaLabel = `${card.count} ${card.color} ${card.shading} ${card.shape}`;

  if (compact) {
    return (
      <div className={classes} aria-label={ariaLabel}>
        <div className="set-card-symbols">
          {Array.from({ length: card.count }).map((_, i) => (
            <ShapeSvg
              key={i}
              shape={card.shape}
              color={colorMeta.main}
              shading={card.shading}
              patternId={`pat_${uid}_${i}`}
              compact
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      aria-label={ariaLabel}
    >
      {showHelpers && (
        <span
          className="set-card-helper-badge"
          style={{ color: colorMeta.main, borderColor: colorMeta.soft, background: colorMeta.soft }}
        >
          {colorMeta.code}·{card.count}·{SHADING_SYMBOL[card.shading]}·{SHAPE_SYMBOL[card.shape]}
        </span>
      )}
      <div className="set-card-symbols">
        {Array.from({ length: card.count }).map((_, i) => (
          <ShapeSvg
            key={i}
            shape={card.shape}
            color={colorMeta.main}
            shading={card.shading}
            patternId={`pat_${uid}_${i}`}
          />
        ))}
      </div>
    </button>
  );
};
