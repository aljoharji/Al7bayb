import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Check,
  Clock,
  Footprints,
  LogOut,
  MessageSquare,
  Play,
  RotateCcw,
  RotateCw,
  Send,
  Shield,
  Trophy,
  X,
} from 'lucide-react';
import {
  QUICK_REACTIONS,
  type ChatMessage,
  type QuickReaction,
  type QuoridorAction,
  type QuoridorGoalEdge,
  type QuoridorState,
  type QuoridorWallOrientation,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { QuoridorBoard, type QuoridorInputMode } from './QuoridorBoard';
import { QuoridorQuickGuide } from './QuoridorQuickGuide';
import '../../styles/quoridor.css';

export interface QuoridorGameProps {
  mode: 'online' | 'local';
  state: QuoridorState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: QuoridorAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

function GoalArrow({ edge }: { edge: QuoridorGoalEdge }) {
  switch (edge) {
    case 'top':
      return <ArrowUp size={13} />;
    case 'bottom':
      return <ArrowDown size={13} />;
    case 'left':
      return <ArrowLeft size={13} />;
    case 'right':
      return <ArrowRight size={13} />;
  }
}

export const QuoridorGame: React.FC<QuoridorGameProps> = ({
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

  const [guideOpen, setGuideOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [inputMode, setInputMode] = useState<QuoridorInputMode>('move');
  const [pendingAction, setPendingAction] = useState<QuoridorAction | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const activePlayer = state.players[state.currentTurnSeat];
  const isMyTurn =
    state.phase === 'playing' &&
    (mode === 'local' || activePlayer?.id === viewerPlayerId);

  // Reset inputMode to 'move' and clear pendingAction on turn change
  useEffect(() => {
    setPendingAction(null);
    setInputMode('move');
  }, [state.turnNumber, state.currentTurnSeat, state.phase]);

  // Keyboard shortcut 'R' to toggle wall orientation H <-> V
  useEffect(() => {
    if (!isMyTurn) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'r' || e.key === 'R') {
        setInputMode((prev) =>
          prev === 'wall_H' ? 'wall_V' : prev === 'wall_V' ? 'wall_H' : prev
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMyTurn]);

  // Live countdown timer
  useEffect(() => {
    if (!turnDeadline || state.phase !== 'playing') {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const rem = Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    update();
    const id = setInterval(update, 250);
    return () => clearInterval(id);
  }, [turnDeadline, state.phase]);

  const handleSelectMove = (row: number, col: number) => {
    if (!isMyTurn) return;
    const action: QuoridorAction = { type: 'move_pawn', row, col };
    if (state.rules.confirmMoveOrWall) {
      setPendingAction(action);
    } else {
      onAction(action);
    }
  };

  const handleSelectWall = (row: number, col: number, orientation: QuoridorWallOrientation) => {
    if (!isMyTurn) return;
    const action: QuoridorAction = { type: 'place_wall', row, col, orientation };
    if (state.rules.confirmMoveOrWall) {
      setPendingAction(action);
    } else {
      onAction(action);
    }
  };

  const handleConfirmPending = () => {
    if (!pendingAction || !isMyTurn) return;
    onAction(pendingAction);
    setPendingAction(null);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed || !onSendChat) return;
    onSendChat(trimmed);
    setChatText('');
  };

  const winnerNames = useMemo(
    () =>
      state.winnerSeats
        .map((s) => state.players[s]?.name)
        .filter(Boolean)
        .join(isAr ? ' و ' : ' & '),
    [state.winnerSeats, state.players, isAr]
  );

  const canPlaceWalls = (activePlayer?.wallsRemaining ?? 0) > 0;

  return (
    <main className="qr-shell">
      <div className="container">
        <div className="qr-layout">
          {/* Main Board Card */}
          <section className="qr-board-card">
            <div className="qr-topbar">
              <div className="qr-turn-pill">
                <span
                  className="qr-turn-dot"
                  style={{ background: activePlayer?.color ?? 'var(--accent)' }}
                />
                {state.phase === 'playing' ? (
                  <span>
                    {activePlayer?.avatar} {isAr ? 'دور:' : 'Turn:'}{' '}
                    <strong>{activePlayer?.name}</strong>
                    {mode === 'online' && isMyTurn && (
                      <span style={{ color: 'var(--accent)', marginInlineStart: 6 }}>
                        ({t.yourTurn})
                      </span>
                    )}
                  </span>
                ) : (
                  <span>
                    <Trophy size={16} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
                    {isAr ? 'انتهت المباراة!' : 'Match Finished!'}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="game-tag">
                  {state.gridSize}×{state.gridSize}
                </span>
                <span className="game-tag">
                  {isAr ? 'دور' : 'Turn'} #{state.turnNumber}
                </span>
                {secondsLeft !== null && state.phase === 'playing' && (
                  <span className={`qr-timer-badge ${secondsLeft <= 5 ? 'urgent' : ''}`}>
                    <Clock size={15} />
                    <span>{secondsLeft}s</span>
                  </span>
                )}
              </div>
            </div>

            {/* Move vs Wall Mode Toggle Bar */}
            {state.phase === 'playing' && (
              <div className="qr-mode-bar">
                <button
                  id="qr-mode-move"
                  type="button"
                  disabled={!isMyTurn}
                  className={`qr-mode-btn ${inputMode === 'move' ? 'active' : ''}`}
                  onClick={() => {
                    setInputMode('move');
                    setPendingAction(null);
                  }}
                >
                  <Footprints size={15} />
                  <span>{isAr ? 'تحريك الجندي' : 'Move Pawn'}</span>
                </button>

                <button
                  id="qr-mode-wall-h"
                  type="button"
                  disabled={!isMyTurn || !canPlaceWalls}
                  className={`qr-mode-btn ${inputMode === 'wall_H' ? 'active' : ''}`}
                  onClick={() => {
                    setInputMode('wall_H');
                    setPendingAction(null);
                  }}
                >
                  <Shield size={15} />
                  <span>
                    {isAr ? 'جدار أفقي (—)' : 'Horizontal Wall (—)'}
                  </span>
                </button>

                <button
                  id="qr-mode-wall-v"
                  type="button"
                  disabled={!isMyTurn || !canPlaceWalls}
                  className={`qr-mode-btn ${inputMode === 'wall_V' ? 'active' : ''}`}
                  onClick={() => {
                    setInputMode('wall_V');
                    setPendingAction(null);
                  }}
                >
                  <Shield size={15} />
                  <span>
                    {isAr ? 'جدار عمودي (|)' : 'Vertical Wall (|)'}
                  </span>
                </button>

                {inputMode !== 'move' && (
                  <button
                    id="qr-rotate-wall"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      setInputMode((m) => (m === 'wall_H' ? 'wall_V' : 'wall_H'))
                    }
                    title={isAr ? 'تدوير الجدار (R)' : 'Rotate Wall (R)'}
                  >
                    <RotateCw size={14} />
                    <span>{isAr ? 'تدوير' : 'Rotate'}</span>
                  </button>
                )}
              </div>
            )}

            {/* Undo Approval Banner (online) */}
            {undoRequest && (
              <div className="qr-confirm-bar" style={{ marginBottom: 12, marginTop: 0 }}>
                <span>
                  {isAr
                    ? `${undoRequest.requesterName} يطلب التراجع عن آخر حركة`
                    : `${undoRequest.requesterName} requested an undo`}
                </span>
                {onRespondUndo && !undoRequest.approvals.includes(viewerPlayerId) && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onRespondUndo(true)}
                    >
                      {t.approveUndo}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onRespondUndo(false)}
                    >
                      {t.rejectUndo}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Interactive 3D Tactile Board */}
            <QuoridorBoard
              state={state}
              canInteract={isMyTurn}
              inputMode={inputMode}
              pendingAction={pendingAction}
              onSelectMove={handleSelectMove}
              onSelectWall={handleSelectWall}
            />

            {/* Confirm Tap Bar */}
            {pendingAction && isMyTurn && (
              <div className="qr-confirm-bar">
                <span>
                  {pendingAction.type === 'move_pawn'
                    ? isAr
                      ? 'تأكيد تحريك الجندي إلى الخانة المحددة؟'
                      : 'Confirm moving pawn to the selected square?'
                    : isAr
                      ? 'تأكيد وضع الجدار في المكان المحدد؟'
                      : 'Confirm placing the wall at the selected spot?'}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    id="qr-confirm-action"
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleConfirmPending}
                  >
                    <Check size={15} />
                    <span>{isAr ? 'تأكيد' : 'Confirm'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setPendingAction(null)}
                  >
                    <X size={15} />
                    <span>{t.cancel}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Floating Quick Reactions */}
            {reactions.length > 0 && (
              <div className="qr-floating-reactions">
                {reactions.map((rx) => (
                  <span key={rx.id} className="qr-floating-rx">
                    <span>{rx.emoji}</span>
                    <strong>{rx.playerName}:</strong>
                    <span>{loc(rx.label)}</span>
                  </span>
                ))}
              </div>
            )}

            {/* Match Finished Banner */}
            {state.phase === 'finished' && (
              <div className="qr-finish-banner">
                <div>
                  <div style={{ fontWeight: 700, fontSize: '1.05rem', marginBottom: 4 }}>
                    <Trophy size={18} style={{ verticalAlign: 'middle', marginInlineEnd: 6, color: 'var(--accent)' }} />
                    {state.teamCount > 0 && state.winnerTeamIndex !== null
                      ? isAr
                        ? `فاز الفريق ${state.winnerTeamIndex + 1} (${winnerNames})!`
                        : `Team ${state.winnerTeamIndex + 1} (${winnerNames}) wins!`
                      : isAr
                        ? `الفائز: ${winnerNames}!`
                        : `Winner: ${winnerNames}!`}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                    {isAr
                      ? `اكتملت الجولة خلال ${state.turnNumber} دوراً`
                      : `Completed in ${state.turnNumber} turns`}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {(mode === 'local' || isHost) && (
                    <button
                      id="qr-play-again"
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={onPlayAgain}
                    >
                      <Play size={15} />
                      <span>{t.playAgain}</span>
                    </button>
                  )}
                  {(mode === 'local' || isHost) && (
                    <button
                      id="qr-return-lobby"
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={onReturnToLobby}
                    >
                      <LogOut size={15} />
                      <span>{t.returnToLobby}</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Sidebar */}
          <aside className="qr-sidebar">
            {/* Players & Remaining Walls */}
            <section className="qr-side-card">
              <h3 className="qr-side-title">
                <span>{t.playersTitle}</span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                  {isAr ? 'الجدران المتبقية' : 'Walls Left'}
                </span>
              </h3>
              {state.players.map((p) => {
                const isActive = state.phase === 'playing' && p.seatIndex === state.currentTurnSeat;
                return (
                  <div
                    key={p.id}
                    className={`qr-player-row ${isActive ? 'active' : ''}`}
                  >
                    <div className="qr-player-left">
                      <span
                        className="qr-player-color-badge"
                        style={{ background: p.color }}
                      />
                      <span style={{ fontSize: '1.1rem' }}>{p.avatar}</span>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontWeight: 600,
                            fontSize: '0.88rem',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {p.name}
                          {p.finished ? ' ✓' : ''}
                        </div>
                        <div
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <GoalArrow edge={p.goalEdge} />
                          <span>
                            {state.teamCount > 0
                              ? `${t.teamLabel} ${p.teamIndex + 1}`
                              : isAr
                                ? 'الهدف'
                                : 'Goal'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className="qr-walls-pill"
                      style={{ color: p.color, border: `1px solid ${p.color}44` }}
                    >
                      <Shield size={13} />
                      <span>{p.wallsRemaining}</span>
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Controls */}
            <section className="qr-side-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setGuideOpen(true)}
              >
                <BookOpen size={15} />
                <span>{isAr ? 'قوانين الحواجز' : 'Game Rules'}</span>
              </button>

              {state.phase === 'playing' && state.rules.allowUndo && (
                <button
                  id="qr-undo-btn"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={!canUndo}
                  onClick={onUndo}
                >
                  <RotateCcw size={15} />
                  <span>{mode === 'online' ? t.requestUndo : t.undoBtn}</span>
                </button>
              )}

              {(mode === 'local' || isHost) && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onReturnToLobby}
                >
                  <LogOut size={15} />
                  <span>{t.returnToLobby}</span>
                </button>
              )}
            </section>

            {/* Quick Reactions */}
            {onSendReaction && (
              <section className="qr-side-card">
                <h3 className="qr-side-title">{t.reactionsTitle}</h3>
                <div className="qr-reactions-row">
                  {QUICK_REACTIONS.map((rx) => (
                    <button
                      key={rx.id}
                      type="button"
                      className="qr-reaction-chip"
                      onClick={() => onSendReaction(rx.id)}
                    >
                      <span>{rx.emoji}</span>
                      <span>{loc(rx.label)}</span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Action Log */}
            <section className="qr-side-card">
              <h3 className="qr-side-title">{isAr ? 'سجل الحركات' : 'Move Log'}</h3>
              <div className="qr-log-list">
                {state.actionLog
                  .slice()
                  .reverse()
                  .map((entry, idx) => (
                    <div key={idx}>• {loc(entry)}</div>
                  ))}
              </div>
            </section>

            {/* Room Chat (online) */}
            {mode === 'online' && onSendChat && (
              <section className="qr-side-card">
                <h3 className="qr-side-title">
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <MessageSquare size={15} />
                    <span>{t.chatTitle}</span>
                  </span>
                </h3>
                <div className="qr-chat-messages">
                  {chat.length === 0 ? (
                    <div style={{ color: 'var(--text-muted)' }}>
                      {isAr ? 'لا توجد رسائل بعد' : 'No messages yet'}
                    </div>
                  ) : (
                    chat.map((msg) => (
                      <div key={msg.id}>
                        <strong>
                          {msg.avatar} {msg.playerName}:
                        </strong>{' '}
                        <span>{msg.text}</span>
                      </div>
                    ))
                  )}
                </div>
                <form className="qr-chat-form" onSubmit={handleChatSubmit}>
                  <input
                    className="input"
                    style={{ flex: 1, padding: '7px 10px', fontSize: '0.84rem' }}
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

      {guideOpen && <QuoridorQuickGuide onClose={() => setGuideOpen(false)} />}
    </main>
  );
};
