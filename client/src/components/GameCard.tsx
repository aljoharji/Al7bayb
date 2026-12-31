import React, { useState } from 'react';
import {
  Globe,
  Smartphone,
  Heart,
  HelpCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { GameCardMeta } from '@al7bayb/shared';
import { useI18n } from '../i18n';
import { GAME_QUICK_GUIDES } from '../lib/gameQuickGuides';

interface GameCardProps {
  game: GameCardMeta;
  isFavorite?: boolean;
  onToggleFavorite?: (gameId: string) => void;
  isGuideOpen?: boolean;
  onToggleGuide?: (gameId: string) => void;
  onCreateOnline: (gameId: string) => void;
  onStartLocal: (gameId: string) => void;
}

export const GameCard: React.FC<GameCardProps> = ({
  game,
  isFavorite = false,
  onToggleFavorite,
  isGuideOpen = false,
  onToggleGuide,
  onCreateOnline,
  onStartLocal,
}) => {
  const { t, loc } = useI18n();
  const playable = game.status === 'playable';
  const [thumbFailed, setThumbFailed] = useState(false);
  const guideBullets = GAME_QUICK_GUIDES[game.id];

  return (
    <article
      id={`game-card-${game.id}`}
      className={`game-card ${playable ? 'playable' : 'coming-soon'}`}
    >
      {/* Top row: Title + 1-line subtitle + Favorite heart */}
      <div className="game-card-header">
        <div className="game-card-heading">
          <h3 className="game-card-title">{loc(game.title)}</h3>
          <p className="game-card-subtitle">{loc(game.subtitle)}</p>
        </div>

        {onToggleFavorite && (
          <button
            id={`favorite-${game.id}`}
            type="button"
            className={`favorite-btn ${isFavorite ? 'active' : ''}`}
            aria-pressed={isFavorite}
            aria-label={isFavorite ? t.removeFavorite : t.addFavorite}
            title={isFavorite ? t.removeFavorite : t.addFavorite}
            onClick={() => onToggleFavorite(game.id)}
          >
            <Heart size={18} fill={isFavorite ? 'currentColor' : 'none'} />
          </button>
        )}
      </div>

      {/* Large 16:9 board preview image */}
      {playable && !thumbFailed && (
        <div className="game-card-media">
          <img
            src={`${import.meta.env.BASE_URL}thumbnails/${game.id}.webp`}
            alt={loc(game.title)}
            className="game-card-hero-img"
            loading="lazy"
            onError={() => setThumbFailed(true)}
          />
        </div>
      )}

      {/* Bottom stack: always pinned right above buttons on every card */}
      {playable && (
        <div className="game-card-bottom">
          {guideBullets && onToggleGuide && (
            <div className="game-quick-guide-wrap">
              <button
                id={`guide-toggle-${game.id}`}
                type="button"
                className={`game-quick-guide-btn ${isGuideOpen ? 'open' : ''}`}
                aria-expanded={isGuideOpen}
                onClick={() => onToggleGuide(game.id)}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <HelpCircle size={14} />
                  <span>{isGuideOpen ? t.quickGuideHide : t.quickGuideToggle}</span>
                </span>
                {isGuideOpen ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {isGuideOpen && (
                <div className="game-quick-guide-panel" role="region" aria-label={t.quickGuideToggle}>
                  <ul className="game-quick-guide-list">
                    {guideBullets.map((item, idx) => (
                      <li key={idx}>{loc(item)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <div className="game-card-actions">
            <button
              id={`create-online-${game.id}`}
              type="button"
              className="btn btn-primary"
              onClick={() => onCreateOnline(game.id)}
            >
              <Globe size={16} />
              <span>{t.createOnlineRoom}</span>
            </button>
            {!game.onlineOnly && (
              <button
                id={`start-local-${game.id}`}
                type="button"
                className="btn btn-secondary"
                onClick={() => onStartLocal(game.id)}
              >
                <Smartphone size={16} />
                <span>{t.playLocalDevice}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
};
