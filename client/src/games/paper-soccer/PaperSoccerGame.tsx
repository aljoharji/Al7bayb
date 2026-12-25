import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Eye,
  EyeOff,
  LogOut,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  QUICK_REACTIONS,
  type ChatMessage,
  type GridPoint,
  type PaperSoccerAction,
  type PaperSoccerState,
  type QuickReaction,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { PaperSoccerBoard } from './PaperSoccerBoard';
import { PaperSoccerQuickGuide } from './PaperSoccerQuickGuide';
import '../../styles/paper-soccer.css';

export interface PaperSoccerGameProps {
  mode: 'online' | 'local';
  state: PaperSoccerState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: PaperSoccerAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

export const PaperSoccerGame: React.FC<PaperSoccerGameProps> = ({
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
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';

  const [guideOpen, setGuideOpen] = useState(false);
  const [showHints, setShowHints] = useState<boolean>(state.rules.showHintsByDefault);
  const [chatText, setChatText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const activePlayer = state.players[state.currentTurnSeat];
  const isMyTurn =
    state.phase === 'playing' &&
    (mode === 'local' || activePlayer?.id === viewerPlayerId);

  // Sync default hints when a fresh match starts
  useEffect(() => {
    if (state.moveCount === 0) {
      setShowHints(state.rules.showHintsByDefault);
    }
  }, [state.moveCount, state.rules.showHintsByDefault]);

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

  const handleMove = (to: GridPoint) => {
    if (!isMyTurn) return;
    onAction({ type: 'move', to });
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed || !onSendChat) return;
    onSendChat(trimmed);
    setChatText('');
  };

  const bonusLabel = useMemo(() => {
    if (!state.hasBonusMove) return null;
    if (state.bonusReason === 'wall') {
      return isAr ? 'حركة إضافية (ارتداد جدار)' : 'Bonus Move (Wall Bounce)';
    }
    if (state.bonusReason === 'cross') {
      return isAr ? 'حركة إضافية (تقاطع X)' : 'Bonus Move (Diagonal Cross)';
    }
    return isAr ? 'حركة إضافية (نقطة مستخدمة)' : 'Bonus Move (Visited Node)';
  }, [state.hasBonusMove, state.bonusReason, isAr]);

  const winnerNames = state.winnerSeats
    .map((s) => state.players[s]?.name)
    .filter(Boolean)
    .join(isAr ? ' و ' : ' & ');

  const team0Players = state.players.filter((p) => p.teamIndex === 0);
  const team1Players = state.players.filter((p) => p.teamIndex === 1);

  return (
    <main className="ps-shell">
      <div className="container">
        <div className="ps-layout">
          {/* Main Board Column */}
          <section className="ps-board-card">
            <div className="ps-topbar">
              <div className="ps-turn-group">
                <div className="ps-turn-pill">
                  <span
                    className="ps-turn-dot"
                    style={{
                      background: activePlayer
                        ? state.teamColors[activePlayer.teamIndex]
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
                      {isAr ? 'انتهت المباراة!' : 'Match Finished!'}
                    </span>
                  )}
                </div>

                {state.phase === 'playing' && bonusLabel && (
                  <span className="ps-bonus-badge">
                    <Sparkles size={14} />
                    <span>{bonusLabel}</span>
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="game-tag">
                  {state.cols}×{state.rows}
                </span>
                {secondsLeft !== null && state.phase === 'playing' && (
                  <span className={`ps-timer-badge ${secondsLeft <= 5 ? 'urgent' : ''}`}>
                    <Clock size={15} />
                    <span>{secondsLeft}s</span>
                  </span>
                )}
              </div>
            </div>

            {/* Undo approval banner (online) */}
            {undoRequest && (
              <div className="ps-confirm-bar">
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

            {/* Interactive Graph-Paper Pitch */}
            <PaperSoccerBoard
              state={state}
              canInteract={isMyTurn}
              showHints={showHints}
              isAr={isAr}
              onMove={handleMove}
            />

            {/* Finished Banner */}
            {state.phase === 'finished' && (
              <div className="ps-finish-banner">
                <Trophy size={28} style={{ color: 'var(--accent)' }} />
                <h3 style={{ margin: 0 }}>
                  {state.winnerTeamIndex !== null
                    ? isAr
                      ? `فاز الفريق ${state.winnerTeamIndex + 1} (${winnerNames})!`
                      : `Team ${state.winnerTeamIndex + 1} (${winnerNames}) Wins!`
                    : isAr
                      ? `فاز ${winnerNames}!`
                      : `${winnerNames} Wins!`}
                </h3>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                  {state.winReason === 'goal'
                    ? isAr
                      ? 'هدف حاسم في مرمى الخصم!'
                      : 'Winning goal scored!'
                    : isAr
                      ? 'حوصر الخصم بلا أي حركة قانونية متاحة!'
                      : 'Opponent trapped with no legal moves!'}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                  {(mode === 'local' || isHost) && (
                    <button
                      id="ps-play-again-btn"
                      type="button"
                      className="btn btn-primary"
                      onClick={onPlayAgain}
                    >
                      <Play size={16} />
                      <span>{t.playAgain}</span>
                    </button>
                  )}
                  <button
                    id="ps-return-lobby-btn"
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
            <div className="ps-actions-row">
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  id="ps-toggle-hints-btn"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowHints((v) => !v)}
                >
                  {showHints ? <EyeOff size={15} /> : <Eye size={15} />}
                  <span>
                    {showHints
                      ? isAr
                        ? 'إخفاء التلميحات'
                        : 'Hide Hints'
                      : isAr
                        ? 'إظهار التلميحات'
                        : 'Show Hints'}
                  </span>
                </button>

                <button
                  id="ps-rules-guide-btn"
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setGuideOpen(true)}
                >
                  <BookOpen size={15} />
                  <span>{isAr ? 'القوانين والشرح' : 'Rules & Guide'}</span>
                </button>

                {state.rules.allowUndo && (
                  <button
                    id="ps-undo-btn"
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

          {/* Sidebar: Teams, Rules Summary, Reactions, Chat */}
          <aside className="ps-sidebar">
            <div className="ps-panel">
              <h4 className="ps-panel-title">
                <span>{isAr ? 'الفرق والألوان' : 'Teams & Ink Colors'}</span>
                <span className="game-tag">
                  {state.moveCount} {isAr ? 'حركة' : 'moves'}
                </span>
              </h4>

              <div className="ps-team-list">
                {[
                  {
                    teamIndex: 0,
                    label: isAr ? 'الفريق 1 (يهاجم الأسفل)' : 'Team 1 (Attacks Bottom)',
                    color: state.teamColors[0],
                    members: team0Players,
                  },
                  {
                    teamIndex: 1,
                    label: isAr ? 'الفريق 2 (يهاجم الأعلى)' : 'Team 2 (Attacks Top)',
                    color: state.teamColors[1],
                    members: team1Players,
                  },
                ].map((team) => {
                  const isTeamTurn =
                    state.phase === 'playing' && activePlayer?.teamIndex === team.teamIndex;
                  return (
                    <div
                      key={team.teamIndex}
                      className={`ps-team-card ${isTeamTurn ? 'active' : ''}`}
                    >
                      <div className="ps-team-header">
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span
                            className="ps-turn-dot"
                            style={{ background: team.color }}
                          />
                          <span>{team.label}</span>
                        </span>
                      </div>
                      {team.members.map((p) => (
                        <div
                          key={p.id}
                          className={`ps-player-row ${
                            state.phase === 'playing' && activePlayer?.id === p.id ? 'is-turn' : ''
                          }`}
                        >
                          <span>
                            {p.avatar} {p.name}
                          </span>
                          {state.phase === 'playing' && activePlayer?.id === p.id && (
                            <span style={{ color: team.color }}>
                              {isAr ? 'يلعب الآن' : 'Playing'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>

            {mode === 'online' && onSendReaction && (
              <div className="ps-panel">
                <h4 className="ps-panel-title">
                  <span>{isAr ? 'ردود سريعة' : 'Quick Reactions'}</span>
                </h4>
                <div className="ps-reactions-row">
                  {QUICK_REACTIONS.map((rx) => (
                    <button
                      key={rx.id}
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onSendReaction(rx.id)}
                    >
                      <span>{rx.emoji}</span>
                    </button>
                  ))}
                </div>
                {reactions.length > 0 && (
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                    {reactions.slice(-3).map((r) => (
                      <div key={r.id}>
                        {r.playerName}: {r.emoji}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {mode === 'online' && onSendChat && (
              <div className="ps-panel">
                <h4 className="ps-panel-title">
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <MessageSquare size={15} />
                    <span>{isAr ? 'الدردشة' : 'Chat'}</span>
                  </span>
                </h4>
                <div className="ps-chat-log">
                  {chat.length === 0 ? (
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {isAr ? 'لا توجد رسائل بعد' : 'No messages yet'}
                    </span>
                  ) : (
                    chat.slice(-20).map((msg) => (
                      <div key={msg.id} className="ps-chat-item">
                        <strong>{msg.playerName}:</strong> {msg.text}
                      </div>
                    ))
                  )}
                </div>
                <form className="ps-chat-form" onSubmit={handleChatSubmit}>
                  <input
                    className="input"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder={isAr ? 'اكتب رسالة...' : 'Type a message...'}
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

      <PaperSoccerQuickGuide open={guideOpen} onClose={() => setGuideOpen(false)} />
    </main>
  );
};
