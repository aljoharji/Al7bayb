import React from 'react';
import { CRITTER_META, type CritterType } from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { CockroachCardArtwork, CockroachCardBackArtwork } from './CockroachCardArtwork';

interface CockroachPokerCardViewProps {
  critter?: CritterType | null;
  faceDown?: boolean;
  selected?: boolean;
  size?: 'sm' | 'md' | 'lg';
  badge?: string | number;
  danger?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}

export const CockroachPokerCardView: React.FC<CockroachPokerCardViewProps> = ({
  critter,
  faceDown = false,
  selected = false,
  size = 'md',
  badge,
  danger = false,
  onClick,
  disabled = false,
}) => {
  const { loc } = useI18n();

  const artSize = size === 'sm' ? 44 : size === 'lg' ? 92 : 66;
  const backSize = size === 'sm' ? 48 : size === 'lg' ? 104 : 76;

  if (faceDown || !critter) {
    return (
      <div
        className={`cp-card cp-card--back cp-card--${size} ${onClick && !disabled ? 'cp-card--clickable' : ''}`}
        onClick={!disabled ? onClick : undefined}
        role={onClick ? 'button' : undefined}
        tabIndex={onClick && !disabled ? 0 : undefined}
      >
        <CockroachCardBackArtwork size={backSize} />
      </div>
    );
  }

  const meta = CRITTER_META[critter];

  const classNames = [
    'cp-card',
    `cp-card--${size}`,
    selected ? 'cp-card--selected' : '',
    danger ? 'cp-card--danger' : '',
    onClick && !disabled ? 'cp-card--clickable' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const cardStyle = {
    '--cp-accent': meta.accent,
    '--cp-tint': meta.bgTint,
  } as React.CSSProperties;

  const inner = (
    <>
      {badge !== undefined && <span className="cp-card-badge">{badge}</span>}
      <div className="cp-card-art">
        <CockroachCardArtwork critter={critter} size={artSize} />
      </div>
      <div className="cp-card-label">{loc(meta.label)}</div>
    </>
  );

  if (!onClick) {
    return (
      <div className={classNames} style={cardStyle}>
        {inner}
      </div>
    );
  }

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={classNames}
      style={cardStyle}
    >
      {inner}
    </button>
  );
};
