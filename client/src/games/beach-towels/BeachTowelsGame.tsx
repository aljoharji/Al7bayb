import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpDown,
  BookOpen,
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
  getLegalPlacements,
  getPlayerColorHex,
  type BeachTowelsAction,
  type BeachTowelsState,
  type ChatMessage,
  type QuickReaction,
  type TowelOrientation,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { BeachTowelsBoard } from './BeachTowelsBoard';
import '../../styles/beach-towels.css';

export interface BeachTowelsGameProps {
  mode: 'online' | 'local';
  state: BeachTowelsState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: BeachTowelsAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

export const BeachTowelsGame: React.FC<BeachTowelsGameProps> = ({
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
  const [pendingAnchor, setPendingAnchor] = useState<{ row: number; col: number } | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const activePlayer = state.players[state.currentTurnSeat];
  const viewerPlayer = state.players.find((p) => p.id === viewerPlayerId) ?? null;

  const isMyTurn =
    state.phase === 'playing' &&
    (mode === 'local' || activePlayer?.id === viewerPlayerId);

  const activeColorHex = activePlayer
    ? getPlayerColorHex(activePlayer.color, activePlayer.seatIndex)
    : '#2563EB';

  const legalCount = useMemo(() => {
    if (state.phase !== 'playing' || !activePlayer?.currentDirection) return 0;
    return getLegalPlacements(
      state.board,
      state.rules.gridSize,
      activePlayer.currentDirection
    ).length;
  }, [state.phase, state.board, state.rules.gridSize, activePlayer]);

  // Reset pending anchor on turn change
  useEffect(() => {
    setPendingAnchor(null);
  }, [state.turnNumber, state.currentTurnSeat, state.phase]);

  // Live countdown timer
  useEffect(() => {
    if (!turnDeadline || state.phase === 'finished') {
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

  const choosingPlayer =
    state.phase === 'choosing_directions'
      ? mode === 'local'
        ? state.players.find((p) => p.initialDirection === null) ?? null
        : viewerPlayer && viewerPlayer.initialDirection === null
          ? viewerPlayer
          : null
      : null;

  const winnerPlayers = state.players.filter((p) => state.winnerIds.includes(p.id));

  const formatDir = (dir: TowelOrientation | null) => {
    if (!dir) return isAr ? 'لم يختَر' : 'Pending';
    return dir === 'vertical'
      ? isAr
        ? 'عمودي ↕'
        : 'Vertical ↕'
      : isAr
        ? 'أفقي ↔'
        : 'Horizontal ↔';
  };

  return (
    <div className="bt-shell">
      <div className="container bt-layout">
        {/* Main Board Column */}
        <div className="bt-board-card">
          <div className="bt-topbar">
            <div className="bt-turn-pill">
              <span
                className="bt-turn-dot"
                style={{ background: activeColorHex }}
              />
              {state.phase === 'finished' ? (
                <span>
                  {isAr ? 'انتهت المباراة!' : 'Match Finished!'}
                </span>
              ) : state.phase === 'choosing_directions' ? (
                <span>
                  {isAr ? 'اختيار الاتجاهات قبل البدء' : 'Choose Starting Directions'}
                </span>
              ) : (
                <>
                  <span>
                    {isAr ? `دور: ${activePlayer?.name}` : `Turn: ${activePlayer?.name}`}
                  </span>
                  {activePlayer?.currentDirection && (
                    <span
                      className="bt-dir-badge"
                      style={{ color: activeColorHex }}
                    >
                      {activePlayer.currentDirection === 'vertical' ? (
                        <ArrowUpDown size={14} />
                      ) : (
                        <ArrowLeftRight size={14} />
                      )}
                      {formatDir(activePlayer.currentDirection)}
                    </span>
                  )}
                </>
              )}
            </div>

            <div className="bt-topbar-actions">
              {secondsLeft !== null && state.phase !== 'finished' && (
                <span className={`bt-timer-badge ${secondsLeft <= 5 ? 'urgent' : ''}`}>
                  <Clock size={14} />
                  {secondsLeft}s
                </span>
              )}

              {canUndo && state.phase === 'playing' && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onUndo}
                  title={isAr ? 'تراجع' : 'Undo'}
                >
                  <RotateCcw size={15} />
                  <span>{isAr ? 'تراجع' : 'Undo'}</span>
                </button>
              )}

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setGuideOpen(true)}
                title={isAr ? 'طريقة اللعب' : 'How to play'}
              >
                <BookOpen size={15} />
                <span>{isAr ? 'القوانين' : 'Rules'}</span>
              </button>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onReturnToLobby}
              >
                <LogOut size={15} />
                <span>{isAr ? 'خروج' : 'Leave'}</span>
              </button>
            </div>
          </div>

          {/* Undo Request Banner */}
          {undoRequest && onRespondUndo && (
            <div className="bt-winner-banner">
              <div>
                {isAr
                  ? `${undoRequest.requesterName} يطلب التراجع عن آخر حركة`
                  : `${undoRequest.requesterName} requested to undo the last move`}
              </div>
              <div className="bt-winner-actions">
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
            </div>
          )}

          {/* Free Choice Phase */}
          {state.phase === 'choosing_directions' && (
            <div className="bt-direction-picker">
              {choosingPlayer ? (
                <>
                  <strong>
                    {isAr
                      ? `${choosingPlayer.name}: اختر اتجاه مناشفك طوال المباراة`
                      : `${choosingPlayer.name}: Choose your towel direction for the match`}
                  </strong>
                  <div className="bt-direction-choices">
                    <button
                      type="button"
                      className="bt-dir-choice-btn"
                      style={{ color: getPlayerColorHex(choosingPlayer.color, choosingPlayer.seatIndex) }}
                      onClick={() =>
                        onAction({ type: 'choose_direction', orientation: 'vertical' })
                      }
                    >
                      <span className="bt-dir-glyph vertical" />
                      <span>{isAr ? 'عمودي ↕' : 'Vertical ↕'}</span>
                    </button>
                    <button
                      type="button"
                      className="bt-dir-choice-btn"
                      style={{ color: getPlayerColorHex(choosingPlayer.color, choosingPlayer.seatIndex) }}
                      onClick={() =>
                        onAction({ type: 'choose_direction', orientation: 'horizontal' })
                      }
                    >
                      <span className="bt-dir-glyph horizontal" />
                      <span>{isAr ? 'أفقي ↔' : 'Horizontal ↔'}</span>
                    </button>
                  </div>
                </>
              ) : (
                <span>
                  {isAr
                    ? 'بانتظار بقية اللاعبين لاختيار اتجاهاتهم...'
                    : 'Waiting for other players to choose their directions...'}
                </span>
              )}
            </div>
          )}

          {/* Finished Banner */}
          {state.phase === 'finished' && (
            <div className="bt-winner-banner">
              <Trophy size={28} />
              <strong>
                {winnerPlayers.length > 0
                  ? isAr
                    ? `الفائز: ${winnerPlayers.map((w) => w.name).join('، ')}!`
                    : `Winner: ${winnerPlayers.map((w) => w.name).join(', ')}!`
                  : isAr
                    ? 'انتهت المباراة!'
                    : 'Match Over!'}
              </strong>
              <div className="bt-winner-actions">
                {(mode === 'local' || isHost) && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={onPlayAgain}
                  >
                    <Play size={14} />
                    <span>{isAr ? 'العب مرة أخرى' : 'Play Again'}</span>
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onReturnToLobby}
                >
                  {isAr ? 'العودة للوبي' : 'Back to Lobby'}
                </button>
              </div>
            </div>
          )}

          {/* Board */}
          <BeachTowelsBoard
            state={state}
            isMyTurn={isMyTurn}
            activeColorHex={activeColorHex}
            activeDirection={activePlayer?.currentDirection ?? null}
            pendingAnchor={pendingAnchor}
            onSetPendingAnchor={setPendingAnchor}
            onPlaceTowel={(row, col) =>
              onAction({ type: 'place_towel', row, col })
            }
          />

          {/* Subtle status footer */}
          {state.phase === 'playing' && (
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '0.84rem',
                color: 'var(--text-muted)',
              }}
            >
              <span>
                {isAr
                  ? `الجولة ${state.roundNumber} • اللوحة ${state.rules.gridSize}×${state.rules.gridSize}`
                  : `Round ${state.roundNumber} • ${state.rules.gridSize}×${state.rules.gridSize} Grid`}
              </span>
              <span>
                {isAr
                  ? `الأماكن القانونية المتاحة: ${legalCount}`
                  : `Legal spots left: ${legalCount}`}
              </span>
            </div>
          )}
        </div>

        {/* Side Column: Players, Reactions, Chat */}
        <aside className="bt-side">
          <div className="bt-card">
            <div className="bt-card-title">
              <span>{isAr ? 'اللاعبون' : 'Players'}</span>
              <span>
                {state.towels.length} {isAr ? 'منشفة' : 'towels'}
              </span>
            </div>
            <div className="bt-players-list">
              {state.players.map((p) => {
                const pColor = getPlayerColorHex(p.color, p.seatIndex);
                const isTurn =
                  state.phase === 'playing' && state.currentTurnSeat === p.seatIndex;
                return (
                  <div
                    key={p.id}
                    className={`bt-player-row ${isTurn ? 'active' : ''} ${p.eliminated ? 'eliminated' : ''}`}
                    style={{ '--player-color': pColor } as React.CSSProperties}
                  >
                    <div className="bt-player-info">
                      <span
                        className="bt-player-swatch"
                        style={{ background: pColor }}
                      />
                      <span>{p.avatar}</span>
                      <span className="bt-player-name">{p.name}</span>
                    </div>
                    <div className="bt-player-meta">
                      {p.eliminated ? (
                        <span>{isAr ? 'مُقصى' : 'Out'}</span>
                      ) : (
                        <>
                          <span>{formatDir(p.currentDirection)}</span>
                          <span>• {p.towelsPlaced}</span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {onSendReaction && (
            <div className="bt-card">
              <div className="bt-card-title">
                <span>{isAr ? 'ردود سريعة' : 'Quick Reactions'}</span>
              </div>
              <div className="bt-reactions-row">
                {QUICK_REACTIONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => onSendReaction(r.id)}
                  >
                    {r.emoji}
                  </button>
                ))}
              </div>
              {reactions.length > 0 && (
                <div style={{ marginTop: 8, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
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
            <div className="bt-card">
              <div className="bt-card-title">
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <MessageSquare size={14} />
                  {isAr ? 'الدردشة' : 'Chat'}
                </span>
              </div>
              <div className="bt-chat-list">
                {chat.map((m) => (
                  <div key={m.id}>
                    <strong>{m.playerName}: </strong>
                    <span>{m.text}</span>
                  </div>
                ))}
              </div>
              <form
                className="bt-chat-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!chatText.trim()) return;
                  onSendChat(chatText.trim());
                  setChatText('');
                }}
              >
                <input
                  type="text"
                  className="input"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder={isAr ? 'اكتب رسالة...' : 'Say something...'}
                />
                <button type="submit" className="btn btn-primary btn-sm">
                  <Send size={14} />
                </button>
              </form>
            </div>
          )}
        </aside>
      </div>

      {/* Quick Guide Modal */}
      {guideOpen && (
        <div className="modal-backdrop" onClick={() => setGuideOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{isAr ? 'قوانين مناشف الشاطئ' : 'Beach Towels Rules'}</h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setGuideOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'grid', gap: 10, fontSize: '0.93rem' }}>
              <p>
                {isAr
                  ? '1. في دورك ضع منشفة (1×2) على خانتين فارغتين متجاورتين حسب اتجاهك الموضح في أعلى اللوحة (عمودي ↕ أو أفقي ↔).'
                  : '1. On your turn, place a 1×2 towel across two empty adjacent cells matching your direction (Vertical ↕ or Horizontal ↔).'}
              </p>
              <p>
                {isAr
                  ? '2. لا يمكن وضع المنشفة فوق خانة مشغولة أو خارج حدود الشبكة.'
                  : '2. Towels cannot overlap existing towels or go outside the grid.'}
              </p>
              <p>
                {isAr
                  ? '3. إذا حل دورك ولم تجد أي مكان قانوني باتجاهك، تُقصى فوراً وتستمر البقية حتى يتبقى فائز واحد!'
                  : '3. If you have no legal placement on your turn, you are eliminated — the last player standing wins!'}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
