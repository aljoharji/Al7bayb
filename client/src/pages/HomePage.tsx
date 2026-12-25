import React, { useState } from 'react';
import { ArrowRight, ArrowLeft, X, Play } from 'lucide-react';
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
        {/* Hero + Join Room Bar */}
        <section className="hub-hero">
          <div className="hub-hero-copy">
            <h1 className="hub-title">{t.heroTitle}</h1>
            <p className="hub-subtitle">{t.heroSubtitle}</p>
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

          <div className="games-grid">
            {ALL_GAME_CARDS.map((game) => (
              <GameCard
                key={game.id}
                game={game}
                featured={game.id === 'jackaroo'}
                onCreateOnline={onCreateOnlineRoom}
                onStartLocal={openLocalSetup}
              />
            ))}
          </div>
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
