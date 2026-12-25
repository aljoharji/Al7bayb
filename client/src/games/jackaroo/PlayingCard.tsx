import React from 'react';
import type { Card, Suit } from '@al7bayb/shared';
import { useI18n } from '../../i18n';

const SUIT_SYMBOLS: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

interface PlayingCardProps {
  card: Card;
  selected?: boolean;
  playable?: boolean;
  dimmed?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

export const PlayingCard: React.FC<PlayingCardProps> = ({
  card,
  selected = false,
  playable = false,
  dimmed = false,
  compact = false,
  onClick,
}) => {
  const { t } = useI18n();
  const isRed = card.suit === 'hearts' || card.suit === 'diamonds';
  const symbol = SUIT_SYMBOLS[card.suit];
  const hint = (t.cardHints as Record<string, string | undefined>)[card.rank];

  return (
    <button
      type="button"
      className={`playing-card ${isRed ? 'red' : ''} ${playable ? 'playable' : ''} ${
        selected ? 'selected' : ''
      } ${dimmed ? 'dimmed' : ''}`}
      style={compact ? { width: 58, height: 82, padding: '4px 5px' } : undefined}
      onClick={onClick}
      disabled={!onClick}
      aria-pressed={selected}
      title={`${card.rank} ${symbol}${hint ? ` — ${hint}` : ''}`}
    >
      <div className="card-corner">
        <span className="card-rank" style={compact ? { fontSize: '0.9rem' } : undefined}>
          {card.rank}
        </span>
        <span className="card-suit" style={compact ? { fontSize: '0.75rem' } : undefined}>
          {symbol}
        </span>
      </div>

      <div className="card-center-suit" style={compact ? { fontSize: '1.2rem' } : undefined}>
        {symbol}
      </div>

      {!compact && <div className="card-power-hint">{hint ?? card.rank}</div>}
    </button>
  );
};
