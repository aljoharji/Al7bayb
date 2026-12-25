import React, { useEffect, useState } from 'react';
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
  INITIAL_NUMBERS,
  QUICK_REACTIONS,
  getPlayerColorHex,
  type BlackHoleAction,
  type BlackHoleState,
  type ChatMessage,
  type QuickReaction,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { BlackHoleBoard } from './BlackHoleBoard';
import { BlackHoleQuickGuide } from './BlackHoleQuickGuide';
import '../../styles/black-hole.css';

export interface BlackHoleGameProps {
  mode: 'online' | 'local';
  state: BlackHoleState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: BlackHoleAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

export const BlackHoleGame: React.FC<BlackHoleGameProps> = ({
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
  const [selectedValue, setSelectedValue] = useState<number | null>(null);
  const [pendingCellIndex, setPendingCellIndex] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const activePlayer = state.players[state.currentTurnSeat];
  const isMyTurn =
    state.phase === 'playing' &&
    (mode === 'local' || activePlayer?.id === viewerPlayerId);

  const activeColorHex = activePlayer
    ? getPlayerColorHex(activePlayer.color, activePlayer.seatIndex)
    : '#2563EB';

  // Reset pending cell and auto-select next available number when turn changes
  useEffect(() => {
    setPendingCellIndex(null);
    if (state.phase === 'playing' && activePlayer) {
      setSelectedValue(activePlayer.remainingNumbers[0] ?? null);
    } else {
      setSelectedValue(null);
    }
  }, [state.turnNumber, state.currentTurnSeat, state.phase, activePlayer]);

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

  const effectiveValue =
    state.rules.orderMode === 'sequential'
      ? activePlayer?.remainingNumbers[0] ?? null
      : selectedValue;

  const handleSelectCell = (cellIndex: number) => {
    if (!isMyTurn || effectiveValue === null) return;
    if (state.rules.confirmPlacement) {
      setPendingCellIndex(cellIndex);
    } else {
      onAction({ type: 'place_number', cellIndex, value: effectiveValue });
    }
  };

  const handleConfirmPending = () => {
    if (pendingCellIndex === null || !isMyTurn || effectiveValue === null) return;
    onAction({ type: 'place_number', cellIndex: pendingCellIndex, value: effectiveValue });
    setPendingCellIndex(null);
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
    <main className="bh-shell">
      <div className="container">
        <div className="bh-layout">
          {/* Main Board Column */}
          <section className="bh-board-card">
            <div className="bh-topbar">
              <div className="bh-turn-pill">
                <span className="bh-turn-dot" style={{ background: activeColorHex }} />
                {state.phase === 'playing' ? (
                  <span>
                    {isAr ? `دور ${activePlayer?.name}` : `${activePlayer?.name}'s Turn`}
                    {effectiveValue !== null && (
                      <strong style={{ marginInlineStart: '6px', color: activeColorHex }}>
                        (#{effectiveValue})
                      </strong>
                    )}
                  </span>
                ) : (
                  <span>{isAr ? 'انتهت الجولة' : 'Round Finished'}</span>
                )}
              </div>

              <div className="bh-topbar-actions">
                {secondsLeft !== null && (
                  <span className={`bh-timer-badge ${secondsLeft <= 7 ? 'urgent' : ''}`}>
                    <Clock size={14} />
                    <span>{secondsLeft}s</span>
                  </span>
                )}

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setGuideOpen(true)}
                >
                  <BookOpen size={15} />
                  <span>{isAr ? 'القوانين' : 'Rules'}</span>
                </button>

                {state.rules.allowUndo && canUndo && state.phase === 'playing' && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={onUndo}>
                    <RotateCcw size={15} />
                    <span>{isAr ? 'تراجع' : 'Undo'}</span>
                  </button>
                )}

                <button type="button" className="btn btn-secondary btn-sm" onClick={onReturnToLobby}>
                  <LogOut size={15} />
                  <span>{mode === 'local' ? (isAr ? 'الرئيسية' : 'Home') : t.returnToLobby}</span>
                </button>
              </div>
            </div>

            {/* Pyramid Board */}
            <BlackHoleBoard
              state={state}
              canInteract={isMyTurn}
              selectedValue={effectiveValue}
              pendingCellIndex={pendingCellIndex}
              onSelectCell={handleSelectCell}
            />

            {/* Pending Placement Confirmation Bar */}
            {state.phase === 'playing' && isMyTurn && pendingCellIndex !== null && (
              <div className="bh-confirm-bar">
                <span>
                  {isAr
                    ? `تأكيد وضع الرقم ${effectiveValue} في هذه الخانة؟`
                    : `Confirm placing ${effectiveValue} in this cell?`}
                </span>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleConfirmPending}>
                    <Check size={15} />
                    <span>{isAr ? 'تأكيد' : 'Confirm'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setPendingCellIndex(null)}
                  >
                    <X size={15} />
                    <span>{isAr ? 'إلغاء' : 'Cancel'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* Active Player Number Tray */}
            {state.phase === 'playing' && activePlayer && (
              <div className="bh-tray">
                <div className="bh-tray-header">
                  <span>
                    {state.rules.orderMode === 'sequential'
                      ? isAr
                        ? `الوضع التسلسلي — الرقم التالي: ${effectiveValue}`
                        : `Sequential Mode — Next Number: ${effectiveValue}`
                      : isAr
                        ? `اختر رقماً من أرقام ${activePlayer.name} المتبقية:`
                        : `Choose a remaining number for ${activePlayer.name}:`}
                  </span>
                  <span>
                    {activePlayer.remainingNumbers.length} / 10
                  </span>
                </div>
                <div className="bh-number-grid">
                  {INITIAL_NUMBERS.map((num) => {
                    const isAvailable = activePlayer.remainingNumbers.includes(num);
                    const isSelected = effectiveValue === num;
                    const canClick =
                      isMyTurn && state.rules.orderMode === 'free' && isAvailable;

                    return (
                      <button
                        key={num}
                        type="button"
                        disabled={!canClick}
                        onClick={() => {
                          if (canClick) {
                            setSelectedValue(num);
                            setPendingCellIndex(null);
                          }
                        }}
                        className={`bh-num-chip ${canClick ? 'clickable' : ''} ${
                          isSelected ? 'selected' : ''
                        } ${!isAvailable ? 'used' : ''}`}
                        style={
                          isSelected
                            ? { background: activeColorHex, borderColor: activeColorHex }
                            : undefined
                        }
                      >
                        {num}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* End-of-Round Results & Breakdown */}
            {state.phase === 'finished' && (
              <div className="bh-result-banner">
                <div className="bh-result-title">
                  <Trophy size={22} style={{ color: 'var(--accent)' }} />
                  <span>
                    {state.isDraw
                      ? isAr
                        ? 'تعادل حول الثقب الأسود!'
                        : 'Draw around the Black Hole!'
                      : isAr
                        ? `الفائز: ${winnerNames}`
                        : `Winner: ${winnerNames}`}
                  </span>
                </div>
                <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                  {state.rules.winCondition === 'highest'
                    ? isAr
                      ? 'شرط الفوز: صاحب المجموع الأعلى للأرقام المجاورة للثقب الأسود'
                      : 'Win condition: Highest sum of numbers adjacent to the Black Hole'
                    : isAr
                      ? 'شرط الفوز: صاحب المجموع الأقل للأرقام المجاورة للثقب الأسود'
                      : 'Win condition: Lowest sum of numbers adjacent to the Black Hole'}
                </div>

                <div className="bh-breakdown-grid">
                  {state.players.map((p) => {
                    const pHex = getPlayerColorHex(p.color, p.seatIndex);
                    const isWinner = state.winnerSeats.includes(p.seatIndex);
                    const eqText =
                      p.adjacentNumbers.length > 0
                        ? `${p.adjacentNumbers.join(' + ')} = ${p.score}`
                        : '0';

                    return (
                      <div
                        key={p.id}
                        className={`bh-breakdown-card ${isWinner ? 'winner' : ''}`}
                        style={isWinner ? { borderColor: pHex } : undefined}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}>
                            <span className="bh-turn-dot" style={{ background: pHex }} />
                            <span>{p.avatar} {p.name}</span>
                          </span>
                          {isWinner && (
                            <span style={{ color: pHex, fontWeight: 800, fontSize: '0.82rem' }}>
                              {isAr ? 'الفائز' : 'Winner'}
                            </span>
                          )}
                        </div>
                        <div className="bh-breakdown-eq" style={{ color: pHex }}>
                          {eqText}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                  {(mode === 'local' || isHost) && (
                    <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
                      <Play size={16} />
                      <span>{t.playAgain}</span>
                    </button>
                  )}
                  <button type="button" className="btn btn-secondary" onClick={onReturnToLobby}>
                    <LogOut size={16} />
                    <span>{mode === 'local' ? (isAr ? 'الرئيسية' : 'Home') : t.returnToLobby}</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Sidebar Column */}
          <aside className="bh-sidebar">
            {/* Players & Remaining Numbers */}
            <div className="bh-side-card">
              <h3 style={{ margin: 0, fontSize: '1rem' }}>{isAr ? 'اللاعبون' : 'Players'}</h3>
              {state.players.map((p) => {
                const pHex = getPlayerColorHex(p.color, p.seatIndex);
                const isTurn = state.phase === 'playing' && state.currentTurnSeat === p.seatIndex;
                return (
                  <div
                    key={p.id}
                    className={`bh-player-row ${isTurn ? 'active' : ''}`}
                    style={isTurn ? { borderColor: pHex } : undefined}
                  >
                    <div className="bh-player-head">
                      <span className="bh-player-ident">
                        <span className="bh-turn-dot" style={{ background: pHex }} />
                        <span>{p.avatar}</span>
                        <span>{p.name}</span>
                      </span>
                      <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                        {state.phase === 'finished'
                          ? `${isAr ? 'المجموع' : 'Sum'}: ${p.score}`
                          : `${p.remainingNumbers.length}/10`}
                      </span>
                    </div>
                    <div className="bh-mini-nums">
                      {INITIAL_NUMBERS.map((num) => {
                        const hasNum = p.remainingNumbers.includes(num);
                        return (
                          <span
                            key={num}
                            className={`bh-mini-num ${!hasNum ? 'used' : ''}`}
                            style={hasNum ? { borderColor: pHex, color: pHex } : undefined}
                          >
                            {num}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Undo Request Banner */}
            {undoRequest && onRespondUndo && (
              <div className="bh-side-card">
                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                  {isAr
                    ? `طلب ${undoRequest.requesterName} التراجع عن آخر حركة`
                    : `${undoRequest.requesterName} requested an undo`}
                </div>
                {undoRequest.requesterId !== viewerPlayerId && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => onRespondUndo(true)}
                    >
                      <Check size={14} />
                      <span>{isAr ? 'موافقة' : 'Approve'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onRespondUndo(false)}
                    >
                      <X size={14} />
                      <span>{isAr ? 'رفض' : 'Decline'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Online Reactions & Chat */}
            {mode === 'online' && (
              <div className="bh-side-card">
                {onSendReaction && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {QUICK_REACTIONS.map((rx) => (
                      <button
                        key={rx.id}
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => onSendReaction(rx.id)}
                        title={loc(rx.label)}
                      >
                        {rx.emoji}
                      </button>
                    ))}
                  </div>
                )}

                {reactions.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', fontSize: '0.82rem' }}>
                    {reactions.slice(-4).map((r) => (
                      <span key={r.id} className="game-tag">
                        {r.playerName}: {r.emoji}
                      </span>
                    ))}
                  </div>
                )}

                {onSendChat && (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 700, fontSize: '0.88rem' }}>
                      <MessageSquare size={15} />
                      <span>{isAr ? 'الدردشة' : 'Chat'}</span>
                    </div>
                    <div style={{ maxHeight: '140px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '4px', fontSize: '0.83rem' }}>
                      {chat.slice(-20).map((m) => (
                        <div key={m.id}>
                          <strong>{m.playerName}:</strong> {m.text}
                        </div>
                      ))}
                    </div>
                    <form onSubmit={handleChatSubmit} style={{ display: 'flex', gap: '6px' }}>
                      <input
                        type="text"
                        className="input"
                        value={chatText}
                        onChange={(e) => setChatText(e.target.value)}
                        placeholder={t.chatPlaceholder}
                        style={{ flex: 1 }}
                      />
                      <button type="submit" className="btn btn-primary btn-sm" aria-label="Send">
                        <Send size={14} />
                      </button>
                    </form>
                  </>
                )}
              </div>
            )}
          </aside>
        </div>
      </div>

      <BlackHoleQuickGuide open={guideOpen} onClose={() => setGuideOpen(false)} />
    </main>
  );
};
