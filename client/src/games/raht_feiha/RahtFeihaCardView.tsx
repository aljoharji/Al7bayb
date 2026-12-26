import React from 'react';
import { RAHT_FEIHA_CARD_META, type RahtFeihaCard } from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { CardArtwork } from './CardArtwork';

interface RahtFeihaCardViewProps {
  card: RahtFeihaCard;
  selected?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

export const RahtFeihaCardView: React.FC<RahtFeihaCardViewProps> = ({
  card,
  selected = false,
  disabled = false,
  compact = false,
  onClick,
}) => {
  const { loc } = useI18n();
  const meta = RAHT_FEIHA_CARD_META[card.type];
  const isDarkHazard = card.type === 'raht_feiha';

  const width = compact ? 92 : 120;
  const height = compact ? 132 : 172;

  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      title={loc(meta.description)}
      style={{
        width,
        height,
        borderRadius: 12,
        border: selected
          ? `3px solid ${isDarkHazard ? '#facc15' : meta.accentColor}`
          : `2.5px solid ${isDarkHazard ? '#27272a' : meta.accentColor}`,
        background: isDarkHazard ? '#18181b' : '#ffffff',
        padding: compact ? '6px 5px' : '8px 7px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        cursor: onClick && !disabled ? 'pointer' : 'default',
        transform: selected ? 'translateY(-10px) scale(1.04)' : 'none',
        boxShadow: selected
          ? `0 12px 24px ${meta.accentColor}44`
          : '0 4px 12px rgba(0,0,0,0.14)',
        transition: 'transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease',
        opacity: disabled ? 0.55 : 1,
        flexShrink: 0,
        position: 'relative',
        color: isDarkHazard ? '#facc15' : '#111827',
        overflow: 'hidden',
      }}
    >
      {/* Top header matching real physical cards */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 4,
          paddingInline: 2,
        }}
      >
        <span
          style={{
            fontSize: compact ? '0.68rem' : '0.82rem',
            fontWeight: 900,
            color: isDarkHazard ? '#facc15' : '#111827',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {loc(meta.title)}
        </span>
        <span
          style={{
            fontSize: compact ? '0.52rem' : '0.58rem',
            fontWeight: 800,
            padding: '2px 5px',
            borderRadius: 999,
            background: meta.accentColor,
            color: '#fff',
            flexShrink: 0,
          }}
        >
          {loc(meta.shortTag)}
        </span>
      </div>

      {/* Central Authentic Cartoon Illustration */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          overflow: 'hidden',
        }}
      >
        <CardArtwork type={card.type} size={compact ? 74 : 98} />
      </div>

      {/* Bottom mirrored corner label */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          justifyContent: 'flex-end',
          paddingInline: 2,
        }}
      >
        <span
          style={{
            fontSize: compact ? '0.56rem' : '0.64rem',
            fontWeight: 800,
            color: isDarkHazard ? '#facc15' : meta.accentColor,
            opacity: 0.9,
          }}
        >
          {loc(meta.title)}
        </span>
      </div>
    </button>
  );
};
