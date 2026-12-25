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

  const width = compact ? 86 : 112;
  const height = compact ? 122 : 158;

  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      title={loc(meta.description)}
      style={{
        width,
        height,
        borderRadius: 14,
        border: selected ? `3px solid ${meta.accentColor}` : `2px solid ${meta.accentColor}55`,
        background: meta.bgTint,
        padding: compact ? '6px 5px' : '9px 7px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        cursor: onClick && !disabled ? 'pointer' : 'default',
        transform: selected ? 'translateY(-10px) scale(1.04)' : 'none',
        boxShadow: selected
          ? `0 12px 24px ${meta.accentColor}38`
          : '0 4px 10px rgba(0,0,0,0.08)',
        transition: 'transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease',
        opacity: disabled ? 0.55 : 1,
        flexShrink: 0,
        position: 'relative',
        color: '#1f2937',
      }}
    >
      <span
        style={{
          fontSize: compact ? '0.62rem' : '0.68rem',
          fontWeight: 800,
          padding: '2px 7px',
          borderRadius: 999,
          background: meta.accentColor,
          color: '#fff',
          letterSpacing: '0.02em',
        }}
      >
        {loc(meta.shortTag)}
      </span>

      <CardArtwork type={card.type} size={compact ? 48 : 66} />

      <div style={{ textAlign: 'center', width: '100%' }}>
        <div
          style={{
            fontSize: compact ? '0.72rem' : '0.82rem',
            fontWeight: 800,
            lineHeight: 1.15,
            color: '#111827',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {loc(meta.title)}
        </div>
      </div>
    </button>
  );
};
