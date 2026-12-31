import React, { useState } from 'react';
import { Copy, Check, LogOut, Play, Crown, Users, Share2, Shield } from 'lucide-react';
import {
  ALL_GAME_CARDS,
  PLAYER_COLOR_PALETTE,
  getGamePlugin,
  getPlayerColorHex,
  type ControlMode,
  type RoomSnapshot,
} from '@al7bayb/shared';
import { useI18n } from '../i18n';
import { RulesConfigurator } from '../components/RulesConfigurator';
import { SessionScoreboard } from '../components/SessionScoreboard';
import { buildRoomInviteUrl, buildShortRoomMessage, shareOrCopyText } from '../lib/share';

interface LobbyPageProps {
  room: RoomSnapshot;
  myPlayerId: string;
  onSelectSeat: (seatIndex: number | null) => void;
  onSelectColor: (color: string, targetPlayerId?: string) => void;
  onUpdateConfig: (patch: {
    gameId?: string;
    modeId?: string;
    rules?: Record<string, unknown>;
    controlMode?: ControlMode;
    gameControlOverrides?: Record<string, ControlMode>;
  }) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
  onNotify: (msg: string) => void;
}

export const LobbyPage: React.FC<LobbyPageProps> = ({
  room,
  myPlayerId,
  onSelectSeat,
  onSelectColor,
  onUpdateConfig,
  onStartGame,
  onLeaveRoom,
  onNotify,
}) => {
  const { t, loc, lang } = useI18n();
  const [copied, setCopied] = useState(false);

  const isHost = room.hostId === myPlayerId;
  const plugin = getGamePlugin(room.gameId);
  const mode = plugin?.modes.find((m) => m.id === room.modeId) ?? plugin?.modes[0];

  if (!plugin || !mode) return null;

  const seatedPlayers = room.players.filter((p) => p.seatIndex !== null);
  const canStart = isHost && seatedPlayers.length === mode.playerCount;

  const inviteUrl = buildRoomInviteUrl(room.code);
  const shortInviteText = buildShortRoomMessage(room.code, inviteUrl, lang);

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      onNotify(t.copied);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify(inviteUrl);
    }
  };

  const handleShareInvite = async () => {
    const result = await shareOrCopyText(shortInviteText, t.brand);
    if (result === 'copied') {
      onNotify(t.inviteCopied);
    }
  };

  return (
    <main className="lobby-main">
      <div className="container">
        {/* Room Header Strip */}
        <section className="surface lobby-header">
          <div className="room-code-block">
            <div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t.roomCode}</div>
              <div id="lobby-room-code" className="room-code-value">
                {room.code}
              </div>
            </div>

            <div className="invite-actions-group">
              <button
                id="copy-invite-btn"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleCopyInvite}
              >
                {copied ? <Check size={15} /> : <Copy size={15} />}
                <span>{copied ? t.copied : t.copyInviteLink}</span>
              </button>

              <button
                id="lobby-invite-share-btn"
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleShareInvite}
              >
                <Share2 size={15} />
                <span>{t.inviteBtn}</span>
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {isHost ? (
              <button
                id="start-online-game-btn"
                type="button"
                className="btn btn-primary"
                disabled={!canStart}
                onClick={onStartGame}
              >
                <Play size={16} />
                <span>{t.startGame}</span>
              </button>
            ) : (
              <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                {t.waitingForHost}
              </span>
            )}

            <button
              id="leave-room-btn"
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onLeaveRoom}
            >
              <LogOut size={15} />
              <span>{t.leaveRoom}</span>
            </button>
          </div>
        </section>

        <div className="lobby-grid">
          {/* Left Column: Game Switcher, Mode, Seats, Session Scoreboard */}
          <div className="lobby-column">
            {/* Switch game inside room without kicking friends */}
            <section className="surface panel-card">
              <h2 className="panel-title">{t.gameInRoom}</h2>
              <div className="game-switch-strip">
                {ALL_GAME_CARDS.map((card) => {
                  const isActive = card.id === room.gameId;
                  const playable = card.status === 'playable';
                  return (
                    <button
                      key={card.id}
                      type="button"
                      disabled={!isHost || !playable}
                      className={`game-switch-pill ${isActive ? 'active' : ''}`}
                      onClick={() => onUpdateConfig({ gameId: card.id })}
                    >
                      {loc(card.title)} {!playable ? `· ${t.comingSoonBadge}` : ''}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Mode & Player Count */}
            <section className="surface panel-card">
              <h2 className="panel-title">{t.modeAndPlayers}</h2>
              <div className="modes-grid">
                {plugin.modes.map((m) => (
                  <button
                    key={m.id}
                    id={`lobby-mode-${m.id}`}
                    type="button"
                    disabled={!isHost}
                    className={`mode-tile ${m.id === mode.id ? 'active' : ''}`}
                    onClick={() => onUpdateConfig({ modeId: m.id })}
                  >
                    <span className="mode-tile-title">{loc(m.label)}</span>
                    <span className="mode-tile-desc">{loc(m.description)}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Seats & Teams */}
            <section className="surface panel-card">
              <h2 className="panel-title">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Users size={17} style={{ color: 'var(--accent)' }} />
                  <span>{t.seatsTitle}</span>
                </span>
                <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {seatedPlayers.length} / {mode.playerCount}
                </span>
              </h2>

              <div className="seats-grid">
                {Array.from({ length: mode.playerCount }, (_, seatIdx) => {
                  const occupant = room.players.find((p) => p.seatIndex === seatIdx);
                  const isMine = occupant?.id === myPlayerId;
                  const teamIdx = mode.seatTeams[seatIdx];
                  const teamText =
                    mode.teamCount > 0 ? `${t.teamLabel} ${teamIdx + 1}` : t.soloLabel;
                  const canClick = !occupant || (isHost && !isMine);
                  const canEditColor = Boolean(occupant && (isMine || isHost));
                  const seatColorHex = getPlayerColorHex(occupant?.color, seatIdx);

                  return (
                    <div key={seatIdx} className={`seat-card ${isMine ? 'mine' : ''}`} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
                      <button
                        id={`seat-slot-${seatIdx}`}
                        type="button"
                        disabled={!canClick}
                        onClick={() => onSelectSeat(seatIdx)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          width: '100%',
                          background: 'none',
                          border: 'none',
                          padding: 0,
                          color: 'inherit',
                          textAlign: 'inherit',
                          cursor: canClick ? 'pointer' : 'default',
                        }}
                      >
                        <div className="seat-info">
                          <div
                            className="seat-avatar"
                            style={{ borderColor: seatColorHex, boxShadow: `0 0 0 2px ${seatColorHex}33` }}
                          >
                            {occupant ? occupant.avatar : '+'}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div className="seat-name" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              {occupant && (
                                <span
                                  style={{
                                    width: 10,
                                    height: 10,
                                    borderRadius: '50%',
                                    background: seatColorHex,
                                    display: 'inline-block',
                                    flexShrink: 0,
                                  }}
                                />
                              )}
                              <span>{occupant ? occupant.name : t.seatEmpty}</span>
                            </div>
                            <div className="seat-meta">
                              {teamText}
                              {occupant?.isHost ? ` · ${t.hostBadge}` : ''}
                              {isMine ? ` · ${t.youBadge}` : ''}
                              {occupant && !occupant.connected ? ` · ${t.offlineBadge}` : ''}
                            </div>
                          </div>
                        </div>
                        {occupant?.isHost && <Crown size={15} style={{ color: 'var(--accent)', flexShrink: 0 }} />}
                      </button>

                      {canEditColor && occupant && (
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            paddingTop: 6,
                            borderTop: '1px solid var(--border-subtle, rgba(128,128,128,0.16))',
                            flexWrap: 'wrap',
                          }}
                        >
                          {PLAYER_COLOR_PALETTE.map((c) => {
                            const activeColor = (occupant.color ?? PLAYER_COLOR_PALETTE[seatIdx % PLAYER_COLOR_PALETTE.length].id) === c.id;
                            const takenByOther = room.players.some(
                              (p) => p.id !== occupant.id && p.seatIndex !== null && p.color === c.id
                            );
                            return (
                              <button
                                key={c.id}
                                type="button"
                                title={loc(c.label)}
                                aria-label={loc(c.label)}
                                onClick={() => onSelectColor(c.id, occupant.id)}
                                style={{
                                  width: 20,
                                  height: 20,
                                  borderRadius: '50%',
                                  background: c.hex,
                                  border: activeColor ? '2.5px solid var(--text-primary, #fff)' : '2px solid transparent',
                                  outline: activeColor ? `2px solid ${c.hex}` : 'none',
                                  opacity: takenByOther && !activeColor ? 0.35 : 1,
                                  cursor: 'pointer',
                                  padding: 0,
                                  transition: 'transform 0.12s ease',
                                }}
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!canStart && isHost && (
                <p style={{ margin: '12px 0 0', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {t.needMorePlayers}
                </p>
              )}
            </section>

            {/* Tonight's Session Scoreboard */}
            <SessionScoreboard stats={room.sessionStats} />
          </div>

          {/* Right Column: Control Mode & Full Rules Configurator */}
          <div className="lobby-column">
            <section className="surface panel-card" style={{ marginBottom: 16 }}>
              <h2 className="panel-title">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Shield size={17} style={{ color: 'var(--accent)' }} />
                  <span>{lang === 'ar' ? 'التحكم والتحكيم' : 'Game & Judge Control'}</span>
                </span>
              </h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
                    {lang === 'ar' ? 'الإعداد العام للغرفة:' : 'Room Default:'}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {(['host', 'all'] as const).map((cm) => {
                      const active = (room.controlMode ?? 'host') === cm;
                      return (
                        <button
                          key={cm}
                          type="button"
                          disabled={!isHost}
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ flex: 1 }}
                          onClick={() => onUpdateConfig({ controlMode: cm })}
                        >
                          {cm === 'host'
                            ? lang === 'ar' ? 'المضيف فقط' : 'Host Only'
                            : lang === 'ar' ? 'الجميع' : 'Everyone'}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
                    {lang === 'ar' ? 'تخصيص لهذه اللعبة:' : 'Override for this game:'}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    {(['default', 'host', 'all'] as const).map((ov) => {
                      const currentOv = room.gameControlOverrides?.[room.gameId];
                      const active = ov === 'default' ? !currentOv : currentOv === ov;
                      return (
                        <button
                          key={ov}
                          type="button"
                          disabled={!isHost}
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                          style={{ flex: 1, fontSize: '0.8rem' }}
                          onClick={() => {
                            const next = { ...(room.gameControlOverrides ?? {}) };
                            if (ov === 'default') delete next[room.gameId];
                            else next[room.gameId] = ov;
                            onUpdateConfig({ gameControlOverrides: next });
                          }}
                        >
                          {ov === 'default'
                            ? lang === 'ar' ? 'عام' : 'Default'
                            : ov === 'host'
                              ? lang === 'ar' ? 'المضيف' : 'Host'
                              : lang === 'ar' ? 'الكل' : 'All'}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            <section className="surface panel-card">
              <h2 className="panel-title">{t.rulesTitle}</h2>
              <RulesConfigurator
                plugin={plugin}
                mode={mode}
                rules={room.rules}
                disabled={!isHost}
                onChangeRules={(nextRules) => onUpdateConfig({ rules: nextRules })}
                onNotify={onNotify}
              />
            </section>
          </div>
        </div>
      </div>
    </main>
  );
};
