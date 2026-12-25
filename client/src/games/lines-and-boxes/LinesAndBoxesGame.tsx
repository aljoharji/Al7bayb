import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  LogOut,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
  Trophy,
  X,
} from 'lucide-react';
import {
  QUICK_REACTIONS,
  type ChatMessage,
  type EdgeOrientation,
  type LinesAndBoxesAction,
  type LinesAndBoxesState,
  type QuickReaction,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { LinesAndBoxesBoard, getColorForSeat } from './LinesAndBoxesBoard';
import { RulesQuickGuide } from './RulesQuickGuide';
import '../../styles/lines-and-boxes.css';

export interface LinesAndBoxesGameProps {
  mode: 'online' | 'local';
  state: LinesAndBoxesState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: LinesAndBoxesAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

export const LinesAndBoxesGame: React.FC<LinesAndBoxesGameProps> = ({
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
  const [pendingEdge, setPendingEdge] = useState<{
    orientation: EdgeOrientation;
    row: number;
    col: number;
  } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const activePlayer = state.players[state.currentTurnSeat];
  const isMyTurn =
    state.phase === 'playing' &&
    (mode === 'local' || activePlayer?.id === viewerPlayerId);

  // Clear pending edge whenever turn or state changes
  useEffect(() => {
    setPendingEdge(null);
  }, [state.turnNumber, state.currentTurnSeat, state.phase]);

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

  const totalBoxes = state.gridSize * state.gridSize;
  const claimedBoxes = useMemo(
    () => state.boxes.filter((b) => b !== null).length,
    [state.boxes]
  );

  const teamScores = useMemo(() => {
    if (state.teamCount <= 0) return null;
    const totals = [0, 0];
    for (const p of state.players) {
      totals[p.teamIndex] = (totals[p.teamIndex] ?? 0) + p.score;
    }
    return totals;
  }, [state.players, state.teamCount]);

  const handleSelectEdge = (orientation: EdgeOrientation, row: number, col: number) => {
    if (!isMyTurn) return;
    if (state.rules.confirmLineTap) {
      setPendingEdge({ orientation, row, col });
    } else {
      onAction({ type: 'draw_line', orientation, row, col });
    }
  };

  const handleConfirmPending = () => {
    if (!pendingEdge || !isMyTurn) return;
    onAction({
      type: 'draw_line',
      orientation: pendingEdge.orientation,
      row: pendingEdge.row,
      col: pendingEdge.col,
    });
    setPendingEdge(null);
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed || !onSendChat) return;
    onSendChat(trimmed);
    setChatText('');
  };

  const winnerNames = state.winnerSeats
    .map((s) => state.players[s]?.name)
    .filter(Boolean)
    .join(isAr ? ' و ' : ' & ');

  return (
    <main className="lb-shell">
      <div className="container">
        <div className="lb-layout">
          {/* Main Board Column */}
          <section className="lb-board-card">
            <div className="lb-topbar">
              <div className="lb-turn-pill">
                <span
                  className="lb-turn-dot"
                  style={{
                    background: activePlayer
                      ? getColorForSeat(state, activePlayer.seatIndex)
                      : 'var(--accent)',
                  }}
                />
                {state.phase === 'playing' ? (
                  <span>
                    {activePlayer?.avatar} {isAr ? 'دور:' : 'Turn:'}{' '}
                    <strong>{activePlayer?.name}</strong>
                    {mode === 'online' && isMyTurn && (
                      <span style={{ color: 'var(--accent)', marginInlineStart: 6 }}>
                        ({isAr ? 'دورك!' : 'Your turn!'})
                      </span>
                    )}
                  </span>
                ) : (
                  <span>
                    <Trophy size={16} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
                    {isAr ? 'انتهت الجولة!' : 'Match Finished!'}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="game-tag">
                  {claimedBoxes} / {totalBoxes} {isAr ? 'مربع' : 'boxes'}
                </span>
                {secondsLeft !== null && state.phase === 'playing' && (
                  <span className={`lb-timer-badge ${secondsLeft <= 5 ? 'urgent' : ''}`}>
                    <Clock size={15} />
                    <span>{secondsLeft}s</span>
                  </span>
                )}
              </div>
            </div>

            {/* Undo approval banner (online) */}
            {undoRequest && (
              <div className="lb-confirm-bar">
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
                      {isAr ? 'موافق' : 'Approve'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onRespondUndo(false)}
                    >
                      {isAr ? 'رفض' : 'Decline'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Interactive Board */}
            <LinesAndBoxesBoard
              state={state}
              canInteract={isMyTurn}
              pendingEdge={pendingEdge}
              onSelectEdge={handleSelectEdge}
            />

            {/* Confirm tap bar (when confirmLineTap is enabled) */}
            {pendingEdge && isMyTurn && (
              <div className="lb-confirm-bar">
                <span>
                  {isAr ? 'تأكيد رسم الخط المحدد؟' : 'Confirm drawing the selected line?'}
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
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
                    onClick={() => setPendingEdge(null)}
                  >
                    <X size={15} />
                    <span>{t.cancel}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Finished Banner */}
            {state.phase === 'finished' && (
              <div className="lb-finish-banner">
                <Trophy size={28} style={{ color: 'var(--accent)' }} />
                <h3 style={{ margin: 0 }}>
                  {state.isTie
                    ? isAr
                      ? 'تعادل مشترك!'
                      : 'Shared Tie!'
                    : state.teamCount > 0 && state.winnerTeamIndex !== null
                      ? isAr
                        ? `فاز الفريق ${state.winnerTeamIndex + 1} (${winnerNames})!`
                        : `Team ${state.winnerTeamIndex + 1} (${winnerNames}) Wins!`
                      : isAr
                        ? `فاز ${winnerNames}!`
                        : `${winnerNames} Wins!`}
                </h3>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                  {(mode === 'local' || isHost) && (
                    <button
                      id="lb-play-again-btn"
                      type="button"
                      className="btn btn-primary"
                      onClick={onPlayAgain}
                    >
                      <Play size={16} />
                      <span>{t.playAgain}</span>
                    </button>
                  )}
                  <button
                    id="lb-return-lobby-btn"
                    type="button"
                    className="btn btn-secondary"
                    onClick={onReturnToLobby}
                  >
                    <LogOut size={16} />
                    <span>{mode === 'local' ? (isAr ? 'الرئيسية' : 'Home') : t.returnToLobby}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Bottom Controls */}
            <div className="lb-actions-row">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  id="lb-rules-guide-btn"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setGuideOpen(true)}
                >
                  <BookOpen size={15} />
                  <span>{isAr ? 'القوانين والشرح' : 'Rules & Guide'}</span>
                </button>

                {state.rules.allowUndo && (
                  <button
                    id="lb-undo-btn"
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={!canUndo || state.phase !== 'playing'}
                    onClick={onUndo}
                  >
                    <RotateCcw size={15} />
                    <span>{isAr ? 'تراجع' : 'Undo'}</span>
                  </button>
                )}
              </div>

              {state.phase === 'playing' && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onReturnToLobby}
                >
                  <LogOut size={15} />
                  <span>{mode === 'local' ? (isAr ? 'الرئيسية' : 'Home') : t.returnToLobby}</span>
                </button>
              )}
            </div>
          </section>

          {/* Sidebar: Scores, Reactions, Log, Chat */}
          <aside className="lb-sidebar">
            {/* Scoreboard */}
            <div className="lb-panel">
              <h4 className="lb-panel-title">
                <span>{isAr ? 'النتيجة (المربعات)' : 'Scoreboard (Boxes)'}</span>
                <span className="game-tag">
                  {state.gridSize}×{state.gridSize}
                </span>
              </h4>

              {teamScores && (
                <div className="lb-team-summary">
                  <div className="lb-team-chip">
                    <span style={{ color: getColorForSeat(state, 0) }}>
                      {isAr ? 'الفريق 1' : 'Team 1'}
                    </span>
                    <span>{teamScores[0]}</span>
                  </div>
                  <div className="lb-team-chip">
                    <span style={{ color: getColorForSeat(state, 1) }}>
                      {isAr ? 'الفريق 2' : 'Team 2'}
                    </span>
                    <span>{teamScores[1]}</span>
                  </div>
                </div>
              )}

              <div className="lb-score-list">
                {state.players.map((p) => {
                  const isActive =
                    state.phase === 'playing' && p.seatIndex === state.currentTurnSeat;
                  const color = getColorForSeat(state, p.seatIndex);
                  return (
                    <div
                      key={p.id}
                      className={`lb-score-item ${isActive ? 'active' : ''}`}
                    >
                      <div className="lb-score-player">
                        <span
                          className="lb-score-avatar"
                          style={{ background: `${color}26`, border: `2px solid ${color}` }}
                        >
                          {p.avatar}
                        </span>
                        <span className="lb-score-name">
                          {p.name}
                          {state.teamCount > 0 && (
                            <span
                              style={{
                                fontSize: '0.75rem',
                                color: 'var(--text-muted)',
                                marginInlineStart: 6,
                              }}
                            >
                              ({isAr ? `ف${p.teamIndex + 1}` : `T${p.teamIndex + 1}`})
                            </span>
                          )}
                        </span>
                      </div>
                      <span className="lb-score-val" style={{ color }}>
                        {p.score}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Reactions */}
            {onSendReaction && (
              <div className="lb-panel">
                <h4 className="lb-panel-title">
                  <span>{isAr ? 'ردود سريعة' : 'Quick Reactions'}</span>
                </h4>
                {reactions.length > 0 && (
                  <div className="lb-floating-reactions" style={{ marginBottom: 8 }}>
                    {reactions.map((rx) => (
                      <span key={rx.id} className="lb-reaction-toast">
                        {rx.emoji} <strong>{rx.playerName}:</strong> {loc(rx.label)}
                      </span>
                    ))}
                  </div>
                )}
                <div className="lb-reactions-bar">
                  {QUICK_REACTIONS.map((rx) => (
                    <button
                      key={rx.id}
                      type="button"
                      className="lb-reaction-btn"
                      onClick={() => onSendReaction(rx.id)}
                    >
                      <span>{rx.emoji}</span>
                      <span>{loc(rx.label)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Move Log */}
            <div className="lb-panel">
              <h4 className="lb-panel-title">
                <span>{isAr ? 'سجل اللعب' : 'Move Log'}</span>
              </h4>
              <div className="lb-log-list">
                {state.moveLog.length === 0 ? (
                  <span>{isAr ? 'ابدأ برسم أول خط!' : 'Draw the first line to start!'}</span>
                ) : (
                  state.moveLog.map((entry) => (
                    <div key={entry.id}>• {loc(entry.text)}</div>
                  ))
                )}
              </div>
            </div>

            {/* Online Chat */}
            {mode === 'online' && onSendChat && (
              <div className="lb-panel">
                <h4 className="lb-panel-title">
                  <span>
                    <MessageSquare size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
                    {isAr ? 'دردشة الغرفة' : 'Room Chat'}
                  </span>
                </h4>
                <div className="lb-chat-messages">
                  {chat.length === 0 ? (
                    <span style={{ color: 'var(--text-muted)' }}>
                      {isAr ? 'لا توجد رسائل بعد' : 'No messages yet'}
                    </span>
                  ) : (
                    chat.map((m) => (
                      <div key={m.id}>
                        <strong>{m.playerName}:</strong> {m.text}
                      </div>
                    ))
                  )}
                </div>
                <form className="lb-chat-form" onSubmit={handleChatSubmit}>
                  <input
                    className="input"
                    style={{ flex: 1, padding: '6px 10px', fontSize: '0.86rem' }}
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder={isAr ? 'اكتب رسالة...' : 'Type a message...'}
                    maxLength={140}
                  />
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Send size={14} />
                  </button>
                </form>
              </div>
            )}
          </aside>
        </div>
      </div>

      {guideOpen && (
        <RulesQuickGuide rules={state.rules} onClose={() => setGuideOpen(false)} />
      )}
    </main>
  );
};
