import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Grid3x3,
  LogOut,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  QUICK_REACTIONS,
  type ChatMessage,
  type DoubleBingoAction,
  type DoubleBingoState,
  type QuickReaction,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import { DoubleBingoBoard } from './DoubleBingoBoard';
import { DoubleBingoQuickGuide } from './DoubleBingoQuickGuide';
import '../../styles/double-bingo.css';

export interface DoubleBingoGameProps {
  mode: 'online' | 'local';
  state: DoubleBingoState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: DoubleBingoAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

const ALL_NUMBERS = Array.from({ length: 25 }, (_, i) => i + 1);

export const DoubleBingoGame: React.FC<DoubleBingoGameProps> = ({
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
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [guideOpen, setGuideOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [showRefGrid, setShowRefGrid] = useState(false);
  const [manualHidden, setManualHidden] = useState(false);
  const [revealedTurnKey, setRevealedTurnKey] = useState<string>('');
  const [bingoBanner, setBingoBanner] = useState<{ name: string; color: string; count: number } | null>(null);

  const activePlayer = state.players[state.currentTurnSeat];
  const currentTurnKey = `${state.turnNumber}-${state.currentTurnSeat}`;

  // In local mode, viewer is always the active turn player; in online mode, viewer is the logged-in seat
  const viewerPlayer =
    mode === 'local'
      ? activePlayer
      : state.players.find((p) => p.id === viewerPlayerId) ?? state.players[0];

  const isMyTurn =
    state.phase === 'playing' &&
    (mode === 'local' || activePlayer?.id === viewerPlayerId);

  const showPrivacyCurtain =
    mode === 'local' &&
    state.phase === 'playing' &&
    state.rules.privacyMode === 'curtain' &&
    revealedTurnKey !== currentTurnKey;

  const isBoardHidden =
    state.phase === 'playing' &&
    mode === 'local' &&
    state.rules.privacyMode === 'manual' &&
    manualHidden;

  // Track BINGO 1 & Win sound/celebrations
  const prevBingoCountRef = useRef<number>(0);
  const prevPhaseRef = useRef<string>(state.phase);

  useEffect(() => {
    const totalLines = state.players[0].completedLines.length + state.players[1].completedLines.length;
    if (state.phase === 'playing' && totalLines > prevBingoCountRef.current) {
      const scorer =
        state.players[0].completedLines.length > 0 &&
        state.firstBingoAnnouncedSeats[state.firstBingoAnnouncedSeats.length - 1] === 0
          ? state.players[0]
          : state.players[1];
      if (scorer.completedLines.length >= 1) {
        soundEngine.play('safe');
        setBingoBanner({
          name: scorer.name,
          color: scorer.color,
          count: scorer.completedLines.length,
        });
        const timer = setTimeout(() => setBingoBanner(null), 3200);
        prevBingoCountRef.current = totalLines;
        return () => clearTimeout(timer);
      }
    }
    prevBingoCountRef.current = totalLines;
  }, [
    state.players[0].completedLines.length,
    state.players[1].completedLines.length,
    state.phase,
    state.firstBingoAnnouncedSeats,
    state.players,
  ]);

  useEffect(() => {
    if (prevPhaseRef.current !== 'finished' && state.phase === 'finished') {
      soundEngine.play('win');
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase]);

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

  const handlePickNumber = (num: number) => {
    if (!isMyTurn || showPrivacyCurtain || isBoardHidden) return;
    soundEngine.play('marble');
    onAction({ type: 'pick_number', number: num });
  };

  const handleReshuffle = () => {
    soundEngine.play('card');
    onAction({ type: 'reshuffle_board' });
  };

  const handleConfirmBoard = () => {
    soundEngine.play('safe');
    onAction({ type: 'confirm_board' });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatText.trim();
    if (!trimmed || !onSendChat) return;
    onSendChat(trimmed);
    setChatText('');
  };

  const canReshuffle =
    state.phase === 'playing' &&
    !viewerPlayer.boardLocked &&
    !viewerPlayer.hasPickedOnce &&
    (mode === 'online' || isMyTurn) &&
    !showPrivacyCurtain;

  const needsP2Confirm =
    state.phase === 'playing' &&
    viewerPlayer.seatIndex === 1 &&
    !viewerPlayer.boardLocked &&
    isMyTurn;

  const canPickOnBoard =
    isMyTurn &&
    !showPrivacyCurtain &&
    !isBoardHidden &&
    !(viewerPlayer.seatIndex === 1 && !viewerPlayer.boardLocked);

  const pickedSet = new Set(state.pickedNumbers);
  const winnerPlayer =
    state.winnerSeat !== null ? state.players[state.winnerSeat] : null;

  return (
    <div className="db-shell">
      <div className="container db-layout">
        {/* Main Game Stage */}
        <section className="db-main-card">
          {/* Topbar */}
          <div className="db-topbar">
            <div className="db-turn-pill">
              <span
                className="db-turn-dot"
                style={{
                  background:
                    state.phase === 'finished'
                      ? winnerPlayer?.color ?? 'var(--accent)'
                      : activePlayer.color,
                }}
              />
              {state.phase === 'playing' ? (
                <span>
                  {isMyTurn
                    ? isAr
                      ? `دورك الآن (${activePlayer.name})`
                      : `Your Turn (${activePlayer.name})`
                    : isAr
                    ? `بانتظار ${activePlayer.name}...`
                    : `Waiting for ${activePlayer.name}...`}
                </span>
              ) : state.isDraw ? (
                <span>{isAr ? 'تعادل في نفس اللحظة!' : 'Simultaneous Draw!'}</span>
              ) : (
                <span>
                  {isAr
                    ? `🏆 الفائز: ${winnerPlayer?.name ?? ''}`
                    : `🏆 Winner: ${winnerPlayer?.name ?? ''}`}
                </span>
              )}
            </div>

            <div className="db-topbar-actions">
              {secondsLeft !== null && state.phase === 'playing' && (
                <span className={`db-timer-badge ${secondsLeft <= 5 ? 'urgent' : ''}`}>
                  <Clock size={14} />
                  {secondsLeft}s
                </span>
              )}

              {mode === 'local' &&
                state.phase === 'playing' &&
                state.rules.privacyMode === 'manual' && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setManualHidden((prev) => !prev)}
                  >
                    {manualHidden ? <Eye size={15} /> : <EyeOff size={15} />}
                    <span>
                      {manualHidden
                        ? isAr
                          ? 'إظهار اللوحة'
                          : 'Show Board'
                        : isAr
                        ? 'إخفاء اللوحة'
                        : 'Hide Board'}
                    </span>
                  </button>
                )}

              {state.rules.allowUndo && canUndo && state.phase === 'playing' && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={onUndo}
                  title={isAr ? 'تراجع' : 'Undo'}
                >
                  <RotateCcw size={15} />
                  <span>{isAr ? 'تراجع' : 'Undo'}</span>
                </button>
              )}

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setGuideOpen(true)}
              >
                <BookOpen size={15} />
                <span>{isAr ? 'القوانين' : 'Rules'}</span>
              </button>
            </div>
          </div>

          {/* Undo Request Banner */}
          {undoRequest && onRespondUndo && (
            <div className="db-undo-banner">
              <span>
                {isAr
                  ? `${undoRequest.requesterName} يطلب التراجع عن آخر رقم`
                  : `${undoRequest.requesterName} requested an Undo`}
              </span>
              {undoRequest.requesterId !== viewerPlayerId && (
                <div className="db-undo-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onRespondUndo(true)}
                  >
                    {isAr ? 'موافقة' : 'Approve'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onRespondUndo(false)}
                  >
                    {isAr ? 'رفض' : 'Decline'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* BINGO 1 Celebration Banner */}
          {bingoBanner && state.phase === 'playing' && (
            <div
              className="db-bingo-toast"
              role="status"
              style={{ '--db-toast-color': bingoBanner.color } as React.CSSProperties}
            >
              <Sparkles size={18} />
              <span>
                {isAr
                  ? `🎉 ${bingoBanner.name} حقق بينغو ${bingoBanner.count}!`
                  : `🎉 ${bingoBanner.name} scored BINGO ${bingoBanner.count}!`}
              </span>
            </div>
          )}

          {/* PLAYING PHASE */}
          {state.phase === 'playing' && (
            <>
              {showPrivacyCurtain ? (
                <div className="db-curtain" role="region" aria-label={isAr ? 'ستار الخصوصية' : 'Privacy Curtain'}>
                  <div
                    className="db-curtain-badge"
                    style={{ background: activePlayer.color }}
                  >
                    <ShieldCheck size={28} />
                  </div>
                  <h2 className="db-curtain-title">
                    {isAr ? `دور ${activePlayer.name}` : `${activePlayer.name}'s Turn`}
                  </h2>
                  <p className="db-curtain-desc">
                    {isAr
                      ? 'مرّر الجهاز للاعب التالي وتأكد من عدم نظر الخصم للشاشة قبل كشف اللوحة.'
                      : 'Pass the device to the next player and make sure your opponent cannot see the screen.'}
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg db-curtain-btn"
                    style={{ background: activePlayer.color, borderColor: activePlayer.color }}
                    onClick={() => setRevealedTurnKey(currentTurnKey)}
                  >
                    <Eye size={18} />
                    <span>
                      {isAr ? 'أنا جاهز — اكشف لوحتي' : "I'm Ready — Reveal My Board"}
                    </span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Reshuffle / P2 Confirm Controls */}
                  {(canReshuffle || needsP2Confirm) && (
                    <div className="db-setup-bar">
                      <div className="db-setup-info">
                        <strong>
                          {needsP2Confirm
                            ? isAr
                              ? 'رتّب لوحتك قبل كشف رقم الخصم الأول'
                              : 'Arrange your board before revealing the first pick'
                            : isAr
                            ? 'يمكنك إعادة توزيع الأرقام قبل اختيارك الأول'
                            : 'You can reshuffle your numbers before your first pick'}
                        </strong>
                        {needsP2Confirm && (
                          <span>
                            {isAr
                              ? 'الرقم الذي اختاره اللاعب الأول مخفي حالياً حتى تؤكد لوحتك.'
                              : "Player 1's first pick stays hidden until you confirm your board."}
                          </span>
                        )}
                      </div>
                      <div className="db-setup-actions">
                        {canReshuffle && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={handleReshuffle}
                          >
                            <Shuffle size={15} />
                            <span>{isAr ? 'إعادة توزيع الأرقام' : 'Reshuffle Numbers'}</span>
                          </button>
                        )}
                        {needsP2Confirm && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            style={{
                              background: viewerPlayer.color,
                              borderColor: viewerPlayer.color,
                            }}
                            onClick={handleConfirmBoard}
                          >
                            <CheckCircle2 size={15} />
                            <span>{isAr ? 'تأكيد اللوحة وبدء اللعب' : 'Confirm Board & Start'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Active Player's 5x5 Board */}
                  <div className="db-board-stage">
                    <DoubleBingoBoard
                      board={viewerPlayer.board}
                      pickedNumbers={state.pickedNumbers}
                      completedLines={viewerPlayer.completedLines}
                      winningLines={state.rules.winningLines}
                      playerColor={viewerPlayer.color}
                      playerName={viewerPlayer.name}
                      lastPickedNumber={state.lastPick?.number ?? null}
                      interactive={canPickOnBoard}
                      hidden={isBoardHidden}
                      onPickNumber={handlePickNumber}
                    />
                  </div>

                  {/* Picked Numbers History + 1..25 Reference Grid */}
                  <div className="db-history-card">
                    <div className="db-history-header">
                      <span className="db-history-title">
                        {isAr
                          ? `سجل الأرقام المختارة (${state.pickedNumbers.length}/25)`
                          : `Picked Numbers (${state.pickedNumbers.length}/25)`}
                      </span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-xs"
                        onClick={() => setShowRefGrid((v) => !v)}
                      >
                        <Grid3x3 size={14} />
                        <span>
                          {showRefGrid
                            ? isAr
                              ? 'إخفاء شبكة 1–25'
                              : 'Hide 1–25 Grid'
                            : isAr
                            ? 'شبكة 1–25'
                            : '1–25 Grid'}
                        </span>
                      </button>
                    </div>

                    {state.pickedNumbers.length === 0 ? (
                      <p className="db-history-empty">
                        {isAr
                          ? 'لم يتم اختيار أي رقم بعد — اختر رقماً من لوحتك للبدء!'
                          : 'No numbers picked yet — tap any number on your board to start!'}
                      </p>
                    ) : (
                      <div className="db-history-chips">
                        {state.pickedNumbers.map((num, i) => {
                          const isLatest = i === state.pickedNumbers.length - 1;
                          return (
                            <span
                              key={num}
                              className={`db-history-chip ${isLatest ? 'latest' : ''}`}
                              style={
                                isLatest && state.lastPick
                                  ? {
                                      borderColor: state.players[state.lastPick.bySeat].color,
                                      background: state.players[state.lastPick.bySeat].color,
                                      color: '#fff',
                                    }
                                  : undefined
                              }
                            >
                              {num}
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {showRefGrid && (
                      <div className="db-ref-grid" aria-label={isAr ? 'شبكة الأرقام 1 إلى 25' : 'Numbers 1 to 25 reference'}>
                        {ALL_NUMBERS.map((n) => {
                          const used = pickedSet.has(n);
                          return (
                            <span
                              key={n}
                              className={`db-ref-cell ${used ? 'used' : 'avail'}`}
                            >
                              {n}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {/* FINISHED PHASE — REVEAL BOTH BOARDS */}
          {state.phase === 'finished' && (
            <div className="db-finish-section">
              <div
                className="db-winner-banner"
                style={{
                  '--db-win-color': winnerPlayer?.color ?? 'var(--accent)',
                } as React.CSSProperties}
              >
                <Trophy size={30} />
                <div>
                  <h2>
                    {state.isDraw
                      ? isAr
                        ? 'تعادل! أكمل اللاعبان الخطوط في نفس اللحظة'
                        : 'Draw! Both players completed their lines simultaneously'
                      : isAr
                      ? `🎉 مبروك ${winnerPlayer?.name}! فوز مستحق بالبينغو المزدوج`
                      : `🎉 ${winnerPlayer?.name} Wins Double Bingo!`}
                  </h2>
                  <p>
                    {isAr
                      ? 'تم كشف لوحتي اللاعبين معاً لتوضيح الخطوط المكتملة:'
                      : 'Both secret boards are now revealed side-by-side:'}
                  </p>
                </div>
              </div>

              <div className="db-reveal-grid">
                {state.players.map((p) => {
                  const isWinner = state.winnerSeat === p.seatIndex;
                  return (
                    <div
                      key={p.id}
                      className={`db-reveal-panel ${isWinner ? 'winner' : ''}`}
                      style={{ '--db-player-color': p.color } as React.CSSProperties}
                    >
                      <div className="db-reveal-header">
                        <span className="db-player-id">
                          <span className="db-color-dot" style={{ background: p.color }} />
                          <span>{p.avatar}</span>
                          <strong>{p.name}</strong>
                        </span>
                        {isWinner && (
                          <span className="db-winner-tag">
                            <Trophy size={13} />
                            {isAr ? 'الفائز' : 'Winner'}
                          </span>
                        )}
                      </div>
                      <DoubleBingoBoard
                        board={p.board}
                        pickedNumbers={state.pickedNumbers}
                        completedLines={p.completedLines}
                        winningLines={state.rules.winningLines}
                        playerColor={p.color}
                        playerName={p.name}
                        lastPickedNumber={state.lastPick?.number ?? null}
                        interactive={false}
                        compact
                      />
                    </div>
                  );
                })}
              </div>

              <div className="db-finish-actions">
                {(mode === 'local' || isHost) && (
                  <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
                    <Play size={16} />
                    <span>{isAr ? 'العب مجدداً' : 'Play Again'}</span>
                  </button>
                )}
                <button type="button" className="btn btn-secondary" onClick={onReturnToLobby}>
                  <LogOut size={16} />
                  <span>{isAr ? 'العودة للّوبي' : 'Return to Lobby'}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Sidebar: Players Scoreboard, Reactions, Chat */}
        <aside className="db-sidebar">
          <div className="db-side-card">
            <h3 className="db-side-title">
              {isAr ? 'لوحة اللاعبين' : 'Players'}
            </h3>
            <div className="db-player-list">
              {state.players.map((p) => {
                const isTurn = state.phase === 'playing' && state.currentTurnSeat === p.seatIndex;
                return (
                  <div
                    key={p.id}
                    className={`db-player-row ${isTurn ? 'active' : ''}`}
                    style={{ '--db-player-color': p.color } as React.CSSProperties}
                  >
                    <div className="db-player-meta">
                      <span className="db-color-dot" style={{ background: p.color }} />
                      <span className="db-player-avatar">{p.avatar}</span>
                      <div className="db-player-names">
                        <strong>{p.name}</strong>
                        <small>
                          {p.completedLines.length} / {state.rules.winningLines}{' '}
                          {isAr ? 'بينغو' : 'BINGO'}
                        </small>
                      </div>
                    </div>
                    {isTurn && (
                      <span className="db-turn-chip">
                        {isAr ? 'دوره' : 'Turn'}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Reactions */}
          {mode === 'online' && onSendReaction && (
            <div className="db-side-card">
              <h3 className="db-side-title">{isAr ? 'تفاعلات سريعة' : 'Quick Reactions'}</h3>
              <div className="db-reactions-row">
                {QUICK_REACTIONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="db-reaction-btn"
                    onClick={() => onSendReaction(r.id)}
                    title={isAr ? r.label.ar : r.label.en}
                  >
                    <span>{r.emoji}</span>
                  </button>
                ))}
              </div>
              {reactions.length > 0 && (
                <div className="db-reaction-feed">
                  {reactions.slice(-3).map((rx) => (
                    <div key={rx.id} className="db-reaction-item">
                      <span>{rx.emoji}</span>
                      <strong>{rx.playerName}:</strong>
                      <span>{isAr ? rx.label.ar : rx.label.en}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Chat */}
          {mode === 'online' && onSendChat && (
            <div className="db-side-card db-chat-card">
              <h3 className="db-side-title">
                <MessageSquare size={15} />
                <span>{isAr ? 'الدردشة' : 'Chat'}</span>
              </h3>
              <div className="db-chat-messages">
                {chat.length === 0 ? (
                  <p className="db-chat-empty">{isAr ? 'لا توجد رسائل بعد' : 'No messages yet'}</p>
                ) : (
                  chat.slice(-15).map((m) => (
                    <div key={m.id} className="db-chat-msg">
                      <strong>{m.playerName}:</strong> <span>{m.text}</span>
                    </div>
                  ))
                )}
              </div>
              <form className="db-chat-form" onSubmit={handleSendChat}>
                <input
                  type="text"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={isAr ? 'اكتب رسالة...' : 'Type a message...'}
                  maxLength={140}
                />
                <button type="submit" className="btn btn-primary btn-sm" aria-label={isAr ? 'إرسال' : 'Send'}>
                  <Send size={14} />
                </button>
              </form>
            </div>
          )}

          {state.phase === 'playing' && (
            <button type="button" className="btn btn-secondary" onClick={onReturnToLobby}>
              <LogOut size={16} />
              <span>{isAr ? 'مغادرة للّوبي' : 'Leave to Lobby'}</span>
            </button>
          )}
        </aside>
      </div>

      <DoubleBingoQuickGuide
        open={guideOpen}
        winningLines={state.rules.winningLines}
        onClose={() => setGuideOpen(false)}
      />
    </div>
  );
};
