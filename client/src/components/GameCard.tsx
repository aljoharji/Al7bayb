import React, { useState } from 'react';
import {
  Globe,
  Smartphone,
  Spade,
  Layers,
  Dices,
  Eye,
  Compass,
  Flame,
  Crown,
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
  featured?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (gameId: string) => void;
  isGuideOpen?: boolean;
  onToggleGuide?: (gameId: string) => void;
  onCreateOnline: (gameId: string) => void;
  onStartLocal: (gameId: string) => void;
}

function renderGameIcon(iconKey: GameCardMeta['iconKey']) {
  switch (iconKey) {
    case 'coup':
      return <Crown size={24} />;
    case 'insan-hayawan':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.8" />
          <path d="M7 8H17M7 12H14M7 16H11" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <circle cx="16.5" cy="15.5" r="2.2" fill="currentColor" />
        </svg>
      );
    case 'jackaroo':
      return <Compass size={24} />;
    case 'raht_feiha':
      return <Flame size={24} />;
    case 'lines-and-boxes':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" fillOpacity="0.16" />
          <path d="M5 5H19M5 5V19M19 5V19M5 19H19" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="5" cy="5" r="2.2" fill="currentColor" />
          <circle cx="19" cy="5" r="2.2" fill="currentColor" />
          <circle cx="5" cy="19" r="2.2" fill="currentColor" />
          <circle cx="19" cy="19" r="2.2" fill="currentColor" />
        </svg>
      );
    case 'baloot':
      return <Spade size={24} />;
    case 'uno':
      return <Layers size={24} />;
    case 'ludo':
      return <Dices size={24} />;
    case 'knight-chase':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="2" />
          <path d="M7 7L10 10M10 7L7 10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M14 14L17 17M17 14L14 17" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <path d="M8.5 14.5V16.5H12.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'spyfall':
      return <Eye size={24} />;
    case 'paper-soccer':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4" y="4" width="16" height="16" rx="2" stroke="currentColor" strokeWidth="2" />
          <path d="M9 4V2H15V4M9 20V22H15V20" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M12 12L16 8M12 12L8 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
        </svg>
      );
    case 'quoridor':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.6" />
          <path d="M9 3V21M15 3V21M3 9H21M3 15H21" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
          <path d="M8.5 9H15.5" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="12" cy="18" r="2.2" fill="currentColor" />
          <circle cx="12" cy="6" r="2.2" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case 'black-hole':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="12" cy="5.5" r="2.2" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="9.2" cy="11.5" r="2.2" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="14.8" cy="11.5" r="2.2" fill="currentColor" />
          <circle cx="6.4" cy="17.5" r="2.2" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="12" cy="17.5" r="2.2" stroke="currentColor" strokeWidth="1.7" />
          <circle cx="17.6" cy="17.5" r="2.2" stroke="currentColor" strokeWidth="1.7" />
        </svg>
      );
    case 'beach-towels':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="1.8" />
          <path d="M9 3V21M15 3V21M3 9H21M3 15H21" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2" />
          <rect x="4.5" y="4.5" width="3" height="9" rx="1.2" fill="currentColor" fillOpacity="0.8" />
          <rect x="10.5" y="10.5" width="9" height="3" rx="1.2" stroke="currentColor" strokeWidth="1.8" fill="currentColor" fillOpacity="0.25" />
        </svg>
      );
    case 'fastest-tap':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="8" height="8" rx="2" stroke="currentColor" strokeWidth="1.8" />
          <rect x="13" y="3" width="8" height="8" rx="2" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.8" />
          <rect x="3" y="13" width="8" height="8" rx="2" stroke="currentColor" strokeWidth="1.8" />
          <rect x="13" y="13" width="8" height="8" rx="2" stroke="currentColor" strokeWidth="1.8" />
          <path d="M15.5 6.5L17 8L19.5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'number-race':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="2.5" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3 9H21M3 15H21M9 3V21M15 3V21" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.2" />
          <path d="M5 5L8 8M8 5L5 8" stroke="#c93b3b" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M16 16L19 19M19 16L16 19" stroke="#2563eb" strokeWidth="1.9" strokeLinecap="round" />
          <text x="12" y="14" textAnchor="middle" fill="currentColor" fontSize="6.5" fontWeight="800">25</text>
        </svg>
      );
    case 'double-bingo':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="3" stroke="currentColor" strokeWidth="1.8" />
          <path d="M3 9H21M3 15H21M9 3V21M15 3V21" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.2" />
          <path d="M4.5 6H19.5" stroke="#2563EB" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M6 4.5V19.5" stroke="#E11D48" strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
        </svg>
      );
    case 'guess-who':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="9.5" r="3" stroke="currentColor" strokeWidth="1.8" />
          <path d="M7.5 18c0-2.5 2-4 4.5-4s4.5 1.5 4.5 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M17.5 6.5h2M18.5 5.5v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'pengoloo':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M6 15c0-5 2.5-9 6-9s6 4 6 9c0 3-2 4.5-6 4.5S6 18 6 15Z" fill="currentColor" fillOpacity="0.18" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="10" cy="10.5" r="1" fill="currentColor" />
          <circle cx="14" cy="10.5" r="1" fill="currentColor" />
          <path d="M10.5 12.5h3l-1.5 1.6-1.5-1.6Z" fill="#F59E0B" />
          <ellipse cx="17.5" cy="17.5" rx="2.5" ry="3.2" fill="#3B82F6" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case 'shape-hunt':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="2.5" y="2.5" width="19" height="19" rx="3" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="7.5" cy="7.5" r="2.6" fill="#EF4444" />
          <polygon points="16.5,4.8 19.3,10.2 13.7,10.2" fill="#2563EB" />
          <polygon points="7.5,13.5 8.6,15.7 11,16 9.2,17.7 9.6,20.1 7.5,18.9 5.4,20.1 5.8,17.7 4,16 6.4,15.7" fill="#EAB308" />
          <polygon points="16.5,13.5 19.5,16.5 16.5,19.5 13.5,16.5" fill="#16A34A" />
        </svg>
      );
    case 'al-talmeeh':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <rect x="4" y="3" width="16" height="18" rx="3" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="1.8" />
          <path d="M8 8h8M8 12h5M8 16h8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="17.5" cy="12" r="2.2" fill="#EAB308" />
        </svg>
      );
    case 'cockroach-poker':
      return (
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <ellipse cx="12" cy="14" rx="5" ry="6.5" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="6.8" r="2.5" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10 5L7 2.5M14 5L17 2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M7 11L4 9M7 14L3.5 14M7.5 17L4.5 19.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M17 11L20 9M17 14L20.5 14M16.5 17L19.5 19.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
  }
}

export const GameCard: React.FC<GameCardProps> = ({
  game,
  featured = false,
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
      className={`game-card ${playable ? 'playable' : 'coming-soon'} ${featured ? 'featured' : ''}`}
    >
      <div>
        <div className="game-card-top">
          <div className="game-card-identity">
            <div className="game-icon-box" aria-hidden="true">
              {renderGameIcon(game.iconKey)}
            </div>
            {playable && !thumbFailed && (
              <div className="game-card-thumb-wrap">
                <img
                  src={`/thumbnails/${game.id}.webp`}
                  alt={loc(game.title)}
                  className="game-card-thumb"
                  loading="lazy"
                  onError={() => setThumbFailed(true)}
                />
              </div>
            )}
          </div>
          <div className="game-card-top-actions">
            <span className={`game-status-tag ${playable ? 'live' : ''}`}>
              {playable ? t.playableBadge : t.comingSoonBadge}
            </span>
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
                <Heart size={17} fill={isFavorite ? 'currentColor' : 'none'} />
              </button>
            )}
          </div>
        </div>

        <h3 className="game-card-title">{loc(game.title)}</h3>
        <p className="game-card-subtitle">{loc(game.subtitle)}</p>
        <p className="game-card-desc">{loc(game.description)}</p>

        <div className="game-tags-row">
          {game.tags.map((tag, idx) => (
            <span key={idx} className="game-tag">
              {loc(tag)}
            </span>
          ))}
          <span className="game-tag">
            {game.estimatedMinutes} {t.minutes}
          </span>
        </div>

        {playable && guideBullets && onToggleGuide && (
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
      </div>

      {playable && (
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
      )}
    </article>
  );
};
