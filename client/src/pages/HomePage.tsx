import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, ArrowLeft, X, Play, Search, Heart, Share2, MessageCircle } from 'lucide-react';
import {
  ALL_GAME_CARDS,
  AVATAR_OPTIONS,
  PLAYER_COLOR_PALETTE,
  getGamePlugin,
  getPlayerColorHex,
  type GamePlugin,
} from '@al7bayb/shared';
import { useI18n } from '../i18n';
import { GameCard } from '../components/GameCard';
import { RulesConfigurator } from '../components/RulesConfigurator';
import { loadFavoriteGames, saveFavoriteGames } from '../lib/storage';
import { PwaInstallBanner } from '../components/PwaInstallBanner';
import { buildWhatsAppUrl, shareOrCopyText } from '../lib/share';

export interface LocalGameConfig {
  gameId: string;
  modeId: string;
  rules: Record<string, unknown>;
  players: Array<{ id: string; name: string; avatar: string; seatIndex: number; teamIndex: number; color?: string }>;
  useHandoffPrivacy: boolean;
}

interface HomePageProps {
  onCreateOnlineRoom: (gameId: string) => void;
  onJoinRoomByCode: (code: string) => void;
  onLaunchLocalGame: (config: LocalGameConfig) => void;
  onNotify: (msg: string) => void;
}

type GameCategory = 'cards' | 'board' | 'party' | 'words' | 'speed' | 'family';
type CategoryFilter = 'all' | 'favorites' | GameCategory;
type DurationFilter = 'any' | 'quick' | 'medium' | 'long';

const GAME_CATEGORIES: Record<string, GameCategory[]> = {
  jackaroo: ['board', 'cards'],
  raht_feiha: ['party'],
  'lines-and-boxes': ['board', 'family'],
  uno: ['cards', 'family'],
  'knight-chase': ['board'],
  quoridor: ['board'],
  'paper-soccer': ['board', 'speed'],
  'black-hole': ['board'],
  'fastest-tap': ['speed', 'family'],
  'number-race': ['speed', 'family'],
  'beach-towels': ['board', 'family'],
  'double-bingo': ['family', 'speed'],
  'guess-who': ['party', 'family'],
  pengoloo: ['family'],
  'shape-hunt': ['speed', 'family'],
  'al-talmeeh': ['words', 'party'],
  spyfall: ['party', 'words'],
  'cockroach-poker': ['party', 'cards'],
  coup: ['party', 'cards'],
  'speed-cups': ['speed', 'family'],
  'insan-hayawan': ['words', 'family'],
  baloot: ['cards'],
  ludo: ['board', 'family'],
  set: ['cards', 'speed', 'family'],
  'family-feud': ['family', 'party', 'words'],
  'kalimat-al-sir': ['words', 'party', 'family'],
  'osloub-sah': ['party', 'words', 'family'],
  'khammen-al-jawab': ['speed', 'words', 'party', 'family'],
  'thirty-seconds': ['speed', 'words', 'party', 'family'],
};

const CATEGORY_ORDER: GameCategory[] = ['cards', 'board', 'party', 'words', 'speed', 'family'];

function maxEstimatedMinutes(estimated: string): number {
  const numbers = estimated.match(/\d+/g)?.map(Number) ?? [];
  return numbers.length ? Math.max(...numbers) : 0;
}

const DEFAULT_LOCAL_NAMES_AR = ['سالم', 'فهد', 'خالد', 'نواف', 'عمر', 'طلال'];
const DEFAULT_LOCAL_NAMES_EN = ['Salem', 'Fahad', 'Khalid', 'Nawaf', 'Omar', 'Talal'];

export const HomePage: React.FC<HomePageProps> = ({
  onCreateOnlineRoom,
  onJoinRoomByCode,
  onLaunchLocalGame,
  onNotify,
}) => {
  const { t, loc, lang, dir } = useI18n();
  const [joinCode, setJoinCode] = useState('');
  const [localModalPlugin, setLocalModalPlugin] = useState<GamePlugin | null>(null);
  const [localModeId, setLocalModeId] = useState<string>('4p_2v2');
  const [localRules, setLocalRules] = useState<Record<string, unknown>>({});
  const [localNames, setLocalNames] = useState<string[]>([]);
  const [localColors, setLocalColors] = useState<string[]>(PLAYER_COLOR_PALETTE.map((c) => c.id));
  const [useHandoffPrivacy, setUseHandoffPrivacy] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [playersFilter, setPlayersFilter] = useState<'any' | number>('any');
  const [durationFilter, setDurationFilter] = useState<DurationFilter>('any');
  const [favoriteGames, setFavoriteGames] = useState<string[]>(() => loadFavoriteGames());
  const [openGuideGameId, setOpenGuideGameId] = useState<string | null>(null);

  const siteUrl =
    typeof window !== 'undefined'
      ? (() => {
          const u = new URL('./', window.location.href);
          u.search = '';
          u.hash = '';
          return u.toString();
        })()
      : '';
  const siteWhatsAppUrl = buildWhatsAppUrl(siteUrl);

  const handleToggleGuide = (gameId: string) => {
    setOpenGuideGameId((prev) => (prev === gameId ? null : gameId));
  };

  const handleShareSite = async () => {
    const result = await shareOrCopyText(siteUrl, t.brand);
    if (result === 'copied') {
      onNotify(t.inviteCopied);
    }
  };

  useEffect(() => {
    saveFavoriteGames(favoriteGames);
  }, [favoriteGames]);

  const toggleFavorite = (gameId: string) => {
    setFavoriteGames((prev) =>
      prev.includes(gameId) ? prev.filter((id) => id !== gameId) : [...prev, gameId]
    );
  };

  const visibleGames = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const filtered = ALL_GAME_CARDS.filter((game) => {
      if (categoryFilter === 'favorites' && !favoriteGames.includes(game.id)) return false;
      if (
        categoryFilter !== 'all' &&
        categoryFilter !== 'favorites' &&
        !(GAME_CATEGORIES[game.id] ?? []).includes(categoryFilter)
      ) {
        return false;
      }
      if (playersFilter !== 'any' && (playersFilter < game.minPlayers || playersFilter > game.maxPlayers)) {
        return false;
      }
      const minutes = maxEstimatedMinutes(game.estimatedMinutes);
      if (durationFilter === 'quick' && minutes > 10) return false;
      if (durationFilter === 'medium' && (minutes <= 10 || minutes > 20)) return false;
      if (durationFilter === 'long' && minutes <= 20) return false;
      if (!query) return true;
      const haystack = [
        game.title.ar,
        game.title.en,
        game.subtitle.ar,
        game.subtitle.en,
        game.description.ar,
        game.description.en,
        ...game.tags.flatMap((tag) => [tag.ar, tag.en]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
    // Favorites first, then the featured game, then the original order.
    return filtered
      .map((game, index) => ({ game, index }))
      .sort((a, b) => {
        const favDiff =
          Number(favoriteGames.includes(b.game.id)) - Number(favoriteGames.includes(a.game.id));
        if (favDiff !== 0) return favDiff;
        const featuredDiff = Number(b.game.id === 'jackaroo') - Number(a.game.id === 'jackaroo');
        if (featuredDiff !== 0) return featuredDiff;
        return a.index - b.index;
      })
      .map(({ game }) => game);
  }, [searchQuery, categoryFilter, playersFilter, durationFilter, favoriteGames]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'all' ||
    playersFilter !== 'any' ||
    durationFilter !== 'any';

  const clearFilters = () => {
    setSearchQuery('');
    setCategoryFilter('all');
    setPlayersFilter('any');
    setDurationFilter('any');
  };

  const openLocalSetup = (gameId: string) => {
    const plugin = getGamePlugin(gameId);
    if (!plugin) return;
    setLocalModalPlugin(plugin);
    setLocalModeId(plugin.defaultModeId);
    setLocalRules(plugin.getDefaultRules() as Record<string, unknown>);
    const defaults = lang === 'ar' ? DEFAULT_LOCAL_NAMES_AR : DEFAULT_LOCAL_NAMES_EN;
    setLocalNames([...defaults]);
    setLocalColors(PLAYER_COLOR_PALETTE.map((c) => c.id));
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    onJoinRoomByCode(cleaned);
  };

  const activeLocalMode =
    localModalPlugin?.modes.find((m) => m.id === localModeId) ?? localModalPlugin?.modes[0];

  const handleSelectLocalColor = (playerIdx: number, colorId: string) => {
    setLocalColors((prev) => {
      const next = [...prev];
      const existingIdx = next.findIndex((c, idx) => idx !== playerIdx && c === colorId);
      if (existingIdx !== -1) {
        next[existingIdx] = next[playerIdx];
      }
      next[playerIdx] = colorId;
      return next;
    });
  };

  const handleStartLocal = () => {
    if (!localModalPlugin || !activeLocalMode) return;
    const defaults = lang === 'ar' ? DEFAULT_LOCAL_NAMES_AR : DEFAULT_LOCAL_NAMES_EN;
    const players = Array.from({ length: activeLocalMode.playerCount }, (_, i) => ({
      id: `local_p${i}`,
      name: (localNames[i] || defaults[i]).trim() || `${t.playerNameLabel} ${i + 1}`,
      avatar: AVATAR_OPTIONS[i % AVATAR_OPTIONS.length],
      seatIndex: i,
      teamIndex: activeLocalMode.seatTeams[i] ?? i,
      color: localColors[i] ?? PLAYER_COLOR_PALETTE[i % PLAYER_COLOR_PALETTE.length].id,
    }));

    onLaunchLocalGame({
      gameId: localModalPlugin.meta.id,
      modeId: activeLocalMode.id,
      rules: localModalPlugin.normalizeRules(localRules) as Record<string, unknown>,
      players,
      useHandoffPrivacy,
    });
    setLocalModalPlugin(null);
  };

  return (
    <main className="hub-main">
      <div className="container">
        <PwaInstallBanner />

        {/* Hero + Join Room Bar */}
        <section className="hub-hero">
          <div className="hub-hero-copy">
            <h1 className="hub-title">{t.heroTitle}</h1>
            <p className="hub-subtitle">{t.heroSubtitle}</p>
            <div className="home-share-row">
              <button
                id="home-invite-share-btn"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleShareSite}
              >
                <Share2 size={14} />
                <span>{t.inviteBtn}</span>
              </button>
              <a
                id="home-whatsapp-share-btn"
                href={siteWhatsAppUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm whatsapp-btn"
              >
                <MessageCircle size={14} />
                <span>{t.whatsappShare}</span>
              </a>
            </div>
          </div>

          <form className="join-bar" onSubmit={handleJoinSubmit}>
            <input
              id="join-room-input"
              className="join-code-input"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              maxLength={8}
              placeholder={t.joinRoomPlaceholder}
              aria-label={t.joinRoomPlaceholder}
            />
            <button
              id="join-room-submit"
              type="submit"
              className="btn btn-secondary btn-sm"
              disabled={joinCode.trim().length < 4}
            >
              <span>{t.joinBtn}</span>
              {dir === 'rtl' ? <ArrowLeft size={15} /> : <ArrowRight size={15} />}
            </button>
          </form>
        </section>

        {/* Game Cards Hub */}
        <section aria-labelledby="games-heading">
          <div className="section-header">
            <h2 id="games-heading" className="section-title">
              {t.gamesSectionTitle}
            </h2>
            <p className="section-hint">{t.gamesSectionHint}</p>
          </div>

          <div className="games-toolbar">
            <label className="games-search">
              <Search size={17} aria-hidden="true" />
              <input
                id="games-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchGamesPlaceholder}
                aria-label={t.searchGamesPlaceholder}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="games-search-clear"
                  aria-label={t.clearFilters}
                  onClick={() => setSearchQuery('')}
                >
                  <X size={15} />
                </button>
              )}
            </label>

            <div className="games-filter-row">
              <div className="filter-chips" role="group" aria-label={t.gamesSectionTitle}>
                <button
                  type="button"
                  className={`filter-chip ${categoryFilter === 'all' ? 'active' : ''}`}
                  aria-pressed={categoryFilter === 'all'}
                  onClick={() => setCategoryFilter('all')}
                >
                  {t.filterAll}
                </button>
                <button
                  type="button"
                  className={`filter-chip ${categoryFilter === 'favorites' ? 'active' : ''}`}
                  aria-pressed={categoryFilter === 'favorites'}
                  onClick={() => setCategoryFilter('favorites')}
                >
                  <Heart size={14} fill={categoryFilter === 'favorites' ? 'currentColor' : 'none'} />
                  {t.filterFavorites}
                  {favoriteGames.length > 0 && <span className="filter-chip-count">{favoriteGames.length}</span>}
                </button>
                {CATEGORY_ORDER.map((category) => (
                  <button
                    key={category}
                    type="button"
                    className={`filter-chip ${categoryFilter === category ? 'active' : ''}`}
                    aria-pressed={categoryFilter === category}
                    onClick={() => setCategoryFilter(category)}
                  >
                    {t.gameCategories[category]}
                  </button>
                ))}
              </div>

              <div className="games-selects">
                <select
                  id="games-players-filter"
                  className="games-select"
                  value={playersFilter}
                  aria-label={t.playersFilterAny}
                  onChange={(e) =>
                    setPlayersFilter(e.target.value === 'any' ? 'any' : Number(e.target.value))
                  }
                >
                  <option value="any">{t.playersFilterAny}</option>
                  {[2, 3, 4, 5, 6, 7, 8].map((count) => (
                    <option key={count} value={count}>
                      {t.playersFilterLabel.replace('{count}', String(count))}
                    </option>
                  ))}
                </select>
                <select
                  id="games-duration-filter"
                  className="games-select"
                  value={durationFilter}
                  aria-label={t.durationAny}
                  onChange={(e) => setDurationFilter(e.target.value as DurationFilter)}
                >
                  <option value="any">{t.durationAny}</option>
                  <option value="quick">{t.durationQuick}</option>
                  <option value="medium">{t.durationMedium}</option>
                  <option value="long">{t.durationLong}</option>
                </select>
              </div>
            </div>

            <p className="games-results-count" aria-live="polite">
              {t.gamesFound.replace('{count}', String(visibleGames.length))}
            </p>
          </div>

          {visibleGames.length > 0 ? (
            <div className="games-grid">
              {visibleGames.map((game) => (
                <GameCard
                  key={game.id}
                  game={game}
                  isFavorite={favoriteGames.includes(game.id)}
                  onToggleFavorite={toggleFavorite}
                  isGuideOpen={openGuideGameId === game.id}
                  onToggleGuide={handleToggleGuide}
                  onCreateOnline={onCreateOnlineRoom}
                  onStartLocal={openLocalSetup}
                />
              ))}
            </div>
          ) : (
            <div className="games-empty">
              <Heart size={28} aria-hidden="true" />
              <h3>
                {categoryFilter === 'favorites' && favoriteGames.length === 0
                  ? t.noFavoritesYet
                  : t.noGamesFound}
              </h3>
              <p>
                {categoryFilter === 'favorites' && favoriteGames.length === 0
                  ? t.noFavoritesHint
                  : t.noGamesFoundHint}
              </p>
              <button type="button" className="btn btn-secondary btn-sm" onClick={clearFilters}>
                {t.clearFilters}
              </button>
            </div>
          )}
        </section>

        <footer className="hub-footer-note">
          <span>{t.footerLeft}</span>
          <span>{t.footerRight}</span>
        </footer>
      </div>

      {/* Same-Device Local Game Setup Modal */}
      {localModalPlugin && activeLocalMode && (
        <div className="modal-backdrop" onClick={() => setLocalModalPlugin(null)}>
          <div
            className="modal-panel"
            style={{ maxWidth: 640 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h2 className="modal-title">
                {t.localSetupTitle} — {loc(localModalPlugin.meta.title)}
              </h2>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setLocalModalPlugin(null)}
                aria-label={t.close}
              >
                <X size={18} />
              </button>
            </div>

            {/* Mode picker */}
            <h4 className="rule-group-title">{t.modeAndPlayers}</h4>
            <div className="modes-grid">
              {localModalPlugin.modes.map((m) => (
                <button
                  key={m.id}
                  id={`local-mode-${m.id}`}
                  type="button"
                  className={`mode-tile ${m.id === activeLocalMode.id ? 'active' : ''}`}
                  onClick={() => setLocalModeId(m.id)}
                >
                  <span className="mode-tile-title">{loc(m.label)}</span>
                  <span className="mode-tile-desc">{loc(m.description)}</span>
                </button>
              ))}
            </div>

            {/* Player Names */}
            <div style={{ marginBottom: 18 }}>
              <h4 className="rule-group-title">{t.seatsTitle}</h4>
              {Array.from({ length: activeLocalMode.playerCount }, (_, i) => {
                const teamIdx = activeLocalMode.seatTeams[i];
                const teamText =
                  activeLocalMode.teamCount > 0 ? `${t.teamLabel} ${teamIdx + 1}` : t.soloLabel;
                const playerColorId = localColors[i] ?? PLAYER_COLOR_PALETTE[i % PLAYER_COLOR_PALETTE.length].id;
                const playerColorHex = getPlayerColorHex(playerColorId, i);
                return (
                  <div key={i} style={{ marginBottom: 10 }}>
                    <div className="local-player-row" style={{ marginBottom: 6 }}>
                      <span className="seat-dot" style={{ background: playerColorHex }} />
                      <input
                        id={`local-player-name-${i}`}
                        className="input"
                        style={{ flex: 1, padding: '8px 12px' }}
                        value={localNames[i] ?? ''}
                        onChange={(e) => {
                          const next = [...localNames];
                          next[i] = e.target.value;
                          setLocalNames(next);
                        }}
                        placeholder={`${t.playerNameLabel} ${i + 1}`}
                      />
                      <span
                        className="game-tag"
                        style={{ minWidth: 68, textAlign: 'center', flexShrink: 0 }}
                      >
                        {teamText}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingInlineStart: 22, flexWrap: 'wrap' }}>
                      {PLAYER_COLOR_PALETTE.map((c) => {
                        const isSelected = playerColorId === c.id;
                        const takenByOther = localColors.slice(0, activeLocalMode.playerCount).some(
                          (col, idx) => idx !== i && col === c.id
                        );
                        return (
                          <button
                            key={c.id}
                            type="button"
                            title={loc(c.label)}
                            aria-label={loc(c.label)}
                            onClick={() => handleSelectLocalColor(i, c.id)}
                            style={{
                              width: 18,
                              height: 18,
                              borderRadius: '50%',
                              background: c.hex,
                              border: isSelected ? '2px solid var(--text-primary, #fff)' : '2px solid transparent',
                              outline: isSelected ? `2px solid ${c.hex}` : 'none',
                              opacity: takenByOther && !isSelected ? 0.35 : 1,
                              cursor: 'pointer',
                              padding: 0,
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Privacy handoff switch */}
            <div className="rule-row" style={{ marginBottom: 16 }}>
              <div>
                <span className="rule-label">{t.localPrivacyToggle}</span>
                <span className="rule-desc">{t.localPrivacyDesc}</span>
              </div>
              <button
                id="local-privacy-switch"
                type="button"
                role="switch"
                aria-checked={useHandoffPrivacy}
                className={`switch ${useHandoffPrivacy ? 'checked' : ''}`}
                onClick={() => setUseHandoffPrivacy((v) => !v)}
              >
                <span className="switch-knob" />
              </button>
            </div>

            {/* Full Game Rules */}
            <div
              className="surface-elevated"
              style={{ padding: 16, marginBottom: 20 }}
            >
              <h4 className="rule-group-title" style={{ marginBottom: 12 }}>
                {t.rulesTitle}
              </h4>
              <RulesConfigurator
                plugin={localModalPlugin}
                mode={activeLocalMode}
                rules={localRules}
                onChangeRules={setLocalRules}
                onNotify={onNotify}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setLocalModalPlugin(null)}
              >
                {t.cancel}
              </button>
              <button
                id="launch-local-game-btn"
                type="button"
                className="btn btn-primary"
                onClick={handleStartLocal}
              >
                <Play size={16} />
                <span>{t.startLocalGame}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
