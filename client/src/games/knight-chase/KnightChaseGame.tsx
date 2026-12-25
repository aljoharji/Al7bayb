import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Eye,
  EyeOff,
  LogOut,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  QUICK_REACTIONS,
  getLegalMovesForSeat,
  getPlayerColorHex,
  type ChatMessage,
  type KnightChaseAction,
  type KnightChaseState,
  type QuickReaction,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import { KnightChaseBoard } from './KnightChaseBoard';
import '../../styles/knight-chase.css';

export interface KnightChaseGameProps {
  mode: 'online' | 'local';
  state: KnightChaseState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: KnightChaseAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

export const KnightChaseGame: React.FC<KnightChaseGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  isHost,
  turnDeadline,
  undoRequest,
  canUndo,
  chat,
  reactions,
  onAction,
  onUndo,
  onRespondUndo,
  onSendReaction,
  onSendChat,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { t, loc, lang } = useI18n();
  const isAr = lang === 'ar';

  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [localShowHints, setLocalShowHints] = useState<boolean>(state.rules.showMoveHints);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [chatText, setChatText] = useState('');

  useEffect(() => {
    setLocalShowHints(state.rules.showMoveHints);
  }, [state.rules.showMoveHints]);

  useEffect(() => {
    if (!turnDeadline || state.phase !== 'playing') {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      setSecondsLeft(Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000)));
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [turnDeadline, state.phase]);

  const activePlayer = state.players[state.currentTurnSeat];
  const isMyTurn =
    state.phase === 'playing' &&
    (mode === 'local' || activePlayer?.id === viewerPlayerId);

  const legalMoves = useMemo(
    () =>
      state.phase === 'playing' && activePlayer
        ? getLegalMovesForSeat(state, activePlayer.seatIndex)
        : [],
    [state, activePlayer]
  );

  const handleToggleMute = () => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  };

  const handleSelectCell = (row: number, col: number) => {
    if (!isMyTurn) return;
    onAction({ type: 'move', row, col });
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed || !onSendChat) return;
    onSendChat(trimmed);
    setChatText('');
  };

  const activeColorHex = activePlayer
    ? getPlayerColorHex(activePlayer.color, activePlayer.seatIndex)
    : '#d97706';

  return (
    <main className="lobby-main">
      <div className="container">
        <div className="kc-layout">
          {/* Main Board Column */}
          <section className="surface kc-board-panel">
            {/* Top Bar */}
            <div className="kc-topbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                {state.phase === 'playing' && activePlayer && (
                  <div className="kc-turn-pill" style={{ borderColor: activeColorHex }}>
                    <span className="kc-turn-dot" style={{ background: activeColorHex }} />
                    <span>
                      {mode === 'local'
                        ? `${isAr ? 'دور' : 'Turn:'} ${activePlayer.name}`
                        : isMyTurn
                          ? t.yourTurn
                          : `${t.waitingTurn} ${activePlayer.name}`}
                    </span>
                  </div>
                )}

                {state.rules.bestOfRounds > 1 && (
                  <span className="game-tag">
                    {t.roundLabel} {state.roundNumber} / {state.rules.bestOfRounds}
                  </span>
                )}

                <span className="game-tag">
                  {state.rules.gridSize}×{state.rules.gridSize}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {secondsLeft !== null && state.phase === 'playing' && (
                  <span className={`kc-timer-badge ${secondsLeft <= 5 ? 'urgent' : ''}`}>
                    <Clock size={15} />
                    <span>{secondsLeft}s</span>
                  </span>
                )}

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setLocalShowHints((v) => !v)}
                  title={isAr ? 'إظهار/إخفاء التلميحات' : 'Toggle Jump Hints'}
                >
                  {localShowHints ? <Eye size={15} /> : <EyeOff size={15} />}
                  <span>{isAr ? 'تلميحات' : 'Hints'}</span>
                </button>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleToggleMute}
                  title={muted ? t.soundOff : t.soundOn}
                >
                  {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                </button>

                {canUndo && state.phase === 'playing' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={onUndo}
                  >
                    <RotateCcw size={15} />
                    <span>{mode === 'local' ? t.undoBtn : t.requestUndo}</span>
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onReturnToLobby}
                >
                  <LogOut size={15} />
                  <span>{t.returnToLobby}</span>
                </button>
              </div>
            </div>

            {/* Undo Request Banner (Online) */}
            {undoRequest && onRespondUndo && (
              <div className="kc-banner">
                <span>
                  <strong>{undoRequest.requesterName}</strong> {t.undoRequestedBy}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onRespondUndo(true)}
                  >
                    <Check size={14} /> {t.approveUndo}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onRespondUndo(false)}
                  >
                    <X size={14} /> {t.rejectUndo}
                  </button>
                </div>
              </div>
            )}

            {/* Round Over / Match Finished Banner */}
            {(state.phase === 'round_over' || state.phase === 'finished') && (
              <div className="kc-banner">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Trophy size={22} style={{ color: 'var(--accent)' }} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>
                      {state.phase === 'finished'
                        ? t.winnerTitle
                        : isAr
                          ? `انتهت الجولة ${state.roundNumber}!`
                          : `Round ${state.roundNumber} Complete!`}
                    </div>
                    {state.roundWinReason && (
                      <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                        {loc(state.roundWinReason)}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {state.phase === 'round_over' && (mode === 'local' || isHost) && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onAction({ type: 'next_round' })}
                    >
                      <Play size={15} />
                      <span>{isAr ? 'الجولة التالية' : 'Next Round'}</span>
                    </button>
                  )}
                  {state.phase === 'finished' && (mode === 'local' || isHost) && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={onPlayAgain}
                    >
                      <Play size={15} />
                      <span>{t.playAgain}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={onReturnToLobby}
                  >
                    <span>{t.returnToLobby}</span>
                  </button>
                </div>
              </div>
            )}

            {/* The Knight Chase Board */}
            <KnightChaseBoard
              state={state}
              legalMoves={legalMoves}
              canInteract={isMyTurn}
              showHints={localShowHints}
              onSelectCell={handleSelectCell}
            />

            {/* Floating Reactions */}
            {reactions.length > 0 && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {reactions.slice(-4).map((r) => (
                  <span key={r.id} className="game-tag">
                    {r.emoji} {r.playerName}: {loc(r.label)}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Right Sidebar: Players, Quick Reactions, Chat */}
          <aside style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Players & Move Counters */}
            <section className="surface panel-card">
              <h3 className="panel-title">{t.playersTitle}</h3>
              <div className="kc-players-list">
                {state.players.map((p) => {
                  const colorHex = getPlayerColorHex(p.color, p.seatIndex);
                  const isActive =
                    state.phase === 'playing' && p.seatIndex === state.currentTurnSeat;
                  return (
                    <div
                      key={p.id}
                      className={`kc-player-card ${isActive ? 'active' : ''} ${
                        !p.alive ? 'eliminated' : ''
                      }`}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        <span
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: '50%',
                            background: colorHex,
                            color: '#fff',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '0.95rem',
                            flexShrink: 0,
                          }}
                        >
                          {p.alive ? '♞' : '✕'}
                        </span>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>
                            {p.avatar} {p.name}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {state.teamCount > 0 ? `${t.teamLabel} ${p.teamIndex + 1} · ` : ''}
                            {isAr ? `حركات: ${p.moveCount}` : `Moves: ${p.moveCount}`}
                            {!p.alive
                              ? ` · ${
                                  p.eliminatedReason === 'trapped'
                                    ? isAr
                                      ? 'محاصر'
                                      : 'Trapped'
                                    : isAr
                                      ? 'مصيود'
                                      : 'Caught'
                                }`
                              : ''}
                          </div>
                        </div>
                      </div>

                      {state.rules.bestOfRounds > 1 && (
                        <span className="game-tag">
                          🏆 {state.teamCount > 0 ? state.teamRoundWins[p.teamIndex] : p.roundWins}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Quick Reactions */}
            {onSendReaction && (
              <section className="surface panel-card">
                <h3 className="panel-title">{t.reactionsTitle}</h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {QUICK_REACTIONS.map((rx) => (
                    <button
                      key={rx.id}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onSendReaction(rx.id)}
                    >
                      <span>{rx.emoji}</span>
                      <span>{loc(rx.label)}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Room Chat (Online) */}
            {mode === 'online' && onSendChat && (
              <section className="surface panel-card">
                <h3 className="panel-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <MessageSquare size={16} />
                    <span>{t.chatTitle}</span>
                  </span>
                </h3>
                <div
                  style={{
                    maxHeight: 180,
                    overflowY: 'auto',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    marginBottom: 10,
                  }}
                >
                  {chat.map((m) => (
                    <div key={m.id} style={{ fontSize: '0.84rem' }}>
                      <strong>
                        {m.avatar} {m.playerName}:
                      </strong>{' '}
                      <span>{m.text}</span>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleChatSubmit} style={{ display: 'flex', gap: 6 }}>
                  <input
                    className="input"
                    style={{ flex: 1, padding: '6px 10px' }}
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder={t.chatPlaceholder}
                  />
                  <button type="submit" className="btn btn-primary btn-sm" aria-label={t.send}>
                    <Send size={14} />
                  </button>
                </form>
              </section>
            )}
          </aside>
        </div>
      </div>
    </main>
  );
};
