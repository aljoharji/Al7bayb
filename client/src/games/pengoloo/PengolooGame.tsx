import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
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
  canPlayerPickPenguin,
  getPlayerColorHex,
  isStealingAllowed,
  type ChatMessage,
  type EggColor,
  type PengolooAction,
  type PengolooState,
  type QuickReaction,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import { ColorDice } from './ColorDice';
import { PenguinTile } from './PenguinTile';
import { pengolooAudio } from './pengolooAudio';
import '../../styles/pengoloo.css';

export interface PengolooGameProps {
  mode: 'online' | 'local';
  state: PengolooState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: PengolooAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

export const PengolooGame: React.FC<PengolooGameProps> = ({
  mode,
  state,
  viewerPlayerId,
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
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [diceRollingAnim, setDiceRollingAnim] = useState(false);
  const [muted, setMuted] = useState(() => soundEngine.isMuted());

  const activePlayer = state.players[state.currentTurnSeat];
  const isMyTurn =
    state.phase !== 'finished' &&
    (mode === 'local' || activePlayer?.id === viewerPlayerId);

  const activeColorHex = activePlayer
    ? getPlayerColorHex(activePlayer.color, activePlayer.seatIndex)
    : '#0284C7';

  // Play sound effects on state transitions
  const prevPhaseRef = useRef(state.phase);
  const prevPicksLenRef = useRef(state.picks.length);

  useEffect(() => {
    const prevPhase = prevPhaseRef.current;
    const prevPicks = prevPicksLenRef.current;

    if (prevPhase === 'rolling' && state.phase === 'picking_first') {
      pengolooAudio.playDiceRoll();
      setDiceRollingAnim(true);
      const t = window.setTimeout(() => setDiceRollingAnim(false), 440);
      prevPhaseRef.current = state.phase;
      prevPicksLenRef.current = state.picks.length;
      return () => window.clearTimeout(t);
    }

    if (state.picks.length > prevPicks && state.phase !== 'resolving') {
      pengolooAudio.playPenguinLift();
    }

    if (prevPhase !== 'resolving' && state.phase === 'resolving' && state.resolutionPreview) {
      pengolooAudio.playPenguinLift();
      const preview = state.resolutionPreview;
      const timer = window.setTimeout(() => {
        if (preview.stolenIds.length > 0) {
          pengolooAudio.playSteal();
        } else if (preview.matchedIds.length === 2) {
          pengolooAudio.playDoubleMatch();
        } else if (preview.matchedIds.length === 1) {
          pengolooAudio.playMatchSuccess();
        } else {
          pengolooAudio.playMismatch();
        }
      }, 220);
      prevPhaseRef.current = state.phase;
      prevPicksLenRef.current = state.picks.length;
      return () => window.clearTimeout(timer);
    }

    if (prevPhase !== 'finished' && state.phase === 'finished') {
      pengolooAudio.playWin();
    }

    prevPhaseRef.current = state.phase;
    prevPicksLenRef.current = state.picks.length;
  }, [state.phase, state.picks.length, state.resolutionPreview]);

  // Auto-resolve after revealDurationMs
  useEffect(() => {
    if (state.phase !== 'resolving') return;
    if (!isMyTurn) return;

    const timer = window.setTimeout(() => {
      onAction({ type: 'resolve_turn' });
    }, state.rules.revealDurationMs);

    return () => window.clearTimeout(timer);
  }, [state.phase, state.turnNumber, state.rules.revealDurationMs, isMyTurn, onAction]);

  // Turn countdown timer
  useEffect(() => {
    if (!turnDeadline || state.phase === 'finished') {
      setSecondsLeft(null);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    tick();
    const iv = window.setInterval(tick, 250);
    return () => window.clearInterval(iv);
  }, [turnDeadline, state.phase]);

  const centerPenguinsBySlot = useMemo(() => {
    const map = new Map<number, (typeof state.penguins)[number]>();
    for (const p of state.penguins) {
      if (p.location === 'center') {
        map.set(p.slotIndex, p);
      }
    }
    return map;
  }, [state.penguins]);

  const centerCount = useMemo(
    () => state.penguins.filter((p) => p.location === 'center').length,
    [state.penguins]
  );

  const stealingActive = isStealingAllowed(state);
  const canPickNow =
    isMyTurn && (state.phase === 'picking_first' || state.phase === 'picking_second');

  const matchedColors = useMemo<EggColor[]>(() => {
    if (!state.resolutionPreview) return [];
    return state.resolutionPreview.matchedIds
      .map((id) => state.penguins.find((p) => p.id === id)?.eggColor)
      .filter((c): c is EggColor => Boolean(c));
  }, [state.resolutionPreview, state.penguins]);

  const getResolutionStatus = (
    penguinId: string
  ): 'matched' | 'mismatched' | 'stolen' | null => {
    if (state.phase !== 'resolving' || !state.resolutionPreview) return null;
    if (state.resolutionPreview.stolenIds.includes(penguinId)) return 'stolen';
    if (state.resolutionPreview.matchedIds.includes(penguinId)) return 'matched';
    if (state.resolutionPreview.mismatchedIds.includes(penguinId)) return 'mismatched';
    return null;
  };

  const handleToggleMute = () => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim() || !onSendChat) return;
    onSendChat(chatText.trim());
    setChatText('');
  };

  const promptText = useMemo(() => {
    if (state.phase === 'finished') {
      return isAr ? 'انتهت الجولة!' : 'Game Finished!';
    }
    if (state.phase === 'resolving' && state.lastActionSummary) {
      return isAr ? state.lastActionSummary.ar : state.lastActionSummary.en;
    }
    if (!activePlayer) return '';
    if (state.phase === 'rolling') {
      return isMyTurn
        ? isAr
          ? 'دورك! ارمِ نردي الألوان'
          : 'Your turn! Roll the color dice'
        : isAr
          ? `بانتظار ${activePlayer.name} لرمي النرد...`
          : `Waiting for ${activePlayer.name} to roll...`;
    }
    if (state.phase === 'picking_first') {
      return isMyTurn
        ? stealingActive
          ? isAr
            ? 'اكشف البطريق الأول (من الوسط أو من لوح خصم)'
            : 'Pick 1st penguin (center or steal from a rival)'
          : isAr
            ? 'اكشف البطريق الأول من الساحة الوسطى'
            : 'Pick 1st penguin from the center ice floe'
        : isAr
          ? `${activePlayer.name} يختار البطريق الأول...`
          : `${activePlayer.name} is picking 1st penguin...`;
    }
    if (state.phase === 'picking_second') {
      return isMyTurn
        ? isAr
          ? 'الآن اكشف البطريق الثاني'
          : 'Now pick the 2nd penguin'
        : isAr
          ? `${activePlayer.name} يختار البطريق الثاني...`
          : `${activePlayer.name} is picking 2nd penguin...`;
    }
    return '';
  }, [state.phase, state.lastActionSummary, activePlayer, isMyTurn, isAr, stealingActive]);

  const winTargetLabel =
    state.rules.winTarget > 0
      ? isAr
        ? `الهدف: ${state.rules.winTarget} بطاريق`
        : `Target: ${state.rules.winTarget}`
      : isAr
        ? 'حتى نفاد الوسط'
        : 'Until Center Empties';

  return (
    <div className="pg-shell" dir={isAr ? 'rtl' : 'ltr'}>
      <div className="pg-snow-bg" aria-hidden="true" />

      {/* Top Bar */}
      <header className="pg-topbar">
        <div className="pg-topbar-left">
          <span className="pg-title-badge">
            <span aria-hidden="true">🐧</span>
            <span>{isAr ? 'لعبة الذاكرة' : 'Pengoloo'}</span>
          </span>

          {activePlayer && state.phase !== 'finished' && (
            <div
              className="pg-turn-pill"
              style={{ '--turn-color': activeColorHex } as React.CSSProperties}
            >
              <span>{activePlayer.avatar}</span>
              <span>{activePlayer.name}</span>
              {secondsLeft !== null && (
                <span
                  className={`pg-timer-badge ${secondsLeft <= 6 ? 'pg-timer-badge--urgent' : ''}`}
                >
                  <Clock size={13} />
                  {secondsLeft}s
                </span>
              )}
            </div>
          )}
        </div>

        <div className="pg-topbar-right">
          <button
            type="button"
            className="pg-icon-btn"
            onClick={handleToggleMute}
            title={isAr ? (muted ? 'تشغيل الصوت' : 'كتم الصوت') : muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          {canUndo && state.phase !== 'finished' && (
            <button type="button" className="pg-icon-btn" onClick={onUndo}>
              <RotateCcw size={15} />
              <span>{isAr ? 'تراجع' : 'Undo'}</span>
            </button>
          )}

          {mode === 'online' && onSendChat && (
            <button
              type="button"
              className="pg-icon-btn"
              onClick={() => setChatOpen((v) => !v)}
            >
              <MessageSquare size={15} />
              <span>{isAr ? 'دردشة' : 'Chat'}</span>
            </button>
          )}

          <button type="button" className="pg-icon-btn" onClick={() => setGuideOpen(true)}>
            <BookOpen size={15} />
            <span>{isAr ? 'القوانين' : 'Rules'}</span>
          </button>

          <button type="button" className="pg-icon-btn" onClick={onReturnToLobby}>
            <LogOut size={15} />
            <span>{isAr ? 'خروج' : 'Lobby'}</span>
          </button>
        </div>
      </header>

      {/* Undo Request Banner */}
      {undoRequest && undoRequest.requesterId !== viewerPlayerId && onRespondUndo && (
        <div className="pg-main" style={{ paddingBottom: 0 }}>
          <div className="pg-status-banner">
            <span className="pg-status-text">
              {isAr
                ? `${undoRequest.requesterName} يطلب التراجع عن آخر خطوة`
                : `${undoRequest.requesterName} requested an undo`}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="pg-continue-btn"
                onClick={() => onRespondUndo(true)}
              >
                {isAr ? 'موافقة' : 'Approve'}
              </button>
              <button
                type="button"
                className="pg-icon-btn"
                onClick={() => onRespondUndo(false)}
              >
                {isAr ? 'رفض' : 'Decline'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Arena */}
      <main className="pg-main">
        {/* Turn Prompt & Color Dice */}
        <section className="pg-status-banner">
          <div>
            <div className="pg-status-text">{promptText}</div>
            <div style={{ fontSize: '0.78rem', color: '#0369a1', marginTop: 4 }}>
              {winTargetLabel} •{' '}
              {stealingActive
                ? isAr
                  ? 'السرقة من الخصوم مفعّلة ⚡'
                  : 'Stealing enabled ⚡'
                : state.rules.stealRule === 'late'
                  ? isAr
                    ? 'السرقة تُفتح عند بقاء 4 بطاريق بالوسط'
                    : 'Stealing unlocks at ≤4 center penguins'
                  : isAr
                    ? 'بدون سرقة'
                    : 'No stealing'}
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <ColorDice
              dice={state.dice}
              rolling={diceRollingAnim}
              canRoll={isMyTurn && state.phase === 'rolling'}
              isAr={isAr}
              matchedColors={matchedColors}
              onRoll={() => onAction({ type: 'roll_dice' })}
            />
            {state.phase === 'resolving' && isMyTurn && (
              <button
                type="button"
                className="pg-continue-btn"
                onClick={() => onAction({ type: 'resolve_turn' })}
              >
                {isAr ? 'متابعة ⏭' : 'Continue ⏭'}
              </button>
            )}
          </div>
        </section>

        {/* Center Ice Floe (12 Penguins) */}
        <section className="pg-center-floe" aria-label={isAr ? 'الساحة الجليدية' : 'Center Ice Floe'}>
          <div className="pg-floe-header">
            <span>
              {isAr
                ? `الساحة الجليدية الوسطى (${centerCount} / 12)`
                : `Center Ice Floe (${centerCount} / 12)`}
            </span>
            <span>
              {isAr ? `الجولة #${state.turnNumber}` : `Turn #${state.turnNumber}`}
            </span>
          </div>

          <div className="pg-center-grid">
            {Array.from({ length: 12 }, (_, slot) => {
              const piece = centerPenguinsBySlot.get(slot);
              if (!piece) {
                return (
                  <div key={slot} className="pg-empty-slot" aria-hidden="true">
                    🐾
                  </div>
                );
              }
              const revealed = state.picks.includes(piece.id) || state.phase === 'finished';
              const selectable =
                canPickNow && canPlayerPickPenguin(state, activePlayer.id, piece.id);

              return (
                <PenguinTile
                  key={piece.id}
                  id={piece.id}
                  eggColor={piece.eggColor}
                  revealed={revealed}
                  selectable={selectable}
                  resolutionStatus={getResolutionStatus(piece.id)}
                  isAr={isAr}
                  onClick={() => onAction({ type: 'pick_penguin', penguinId: piece.id })}
                />
              );
            })}
          </div>
        </section>

        {/* Players' Ice Boards */}
        <section
          className="pg-players-grid"
          aria-label={isAr ? 'ألواح اللاعبين الجليدية' : 'Player Ice Boards'}
        >
          {state.players.map((player) => {
            const isActive =
              state.phase !== 'finished' && player.seatIndex === state.currentTurnSeat;
            const pColor = getPlayerColorHex(player.color, player.seatIndex);
            const ownedPenguins = state.penguins
              .filter((p) => p.location === player.id)
              .sort((a, b) => a.slotIndex - b.slotIndex);

            return (
              <div
                key={player.id}
                className={`pg-player-floe ${isActive ? 'pg-player-floe--active' : ''}`}
                style={{ '--player-color': pColor } as React.CSSProperties}
              >
                <div className="pg-player-head">
                  <div className="pg-player-id">
                    <span>{player.avatar}</span>
                    <span className="pg-player-name">{player.name}</span>
                    {state.teamCount > 0 && (
                      <span
                        style={{
                          fontSize: '0.72rem',
                          padding: '2px 7px',
                          borderRadius: 999,
                          background: '#f1f5f9',
                          color: '#334155',
                          fontWeight: 700,
                        }}
                      >
                        {isAr ? `فريق ${player.teamIndex + 1}` : `T${player.teamIndex + 1}`}
                      </span>
                    )}
                  </div>
                  <span className="pg-score-pill">
                    🐧 {player.score}
                    {state.rules.winTarget > 0 && state.teamCount === 0
                      ? ` / ${state.rules.winTarget}`
                      : ''}
                  </span>
                </div>

                <div className="pg-player-penguins">
                  {ownedPenguins.length === 0 ? (
                    <span className="pg-player-empty">
                      {isAr ? 'لا توجد بطاريق بعد' : 'No penguins yet'}
                    </span>
                  ) : (
                    ownedPenguins.map((piece) => {
                      const revealed =
                        state.picks.includes(piece.id) || state.phase === 'finished';
                      const selectable =
                        canPickNow &&
                        canPlayerPickPenguin(state, activePlayer.id, piece.id);

                      return (
                        <PenguinTile
                          key={piece.id}
                          id={piece.id}
                          eggColor={piece.eggColor}
                          revealed={revealed}
                          selectable={selectable}
                          isStealable={selectable}
                          compact
                          resolutionStatus={getResolutionStatus(piece.id)}
                          isAr={isAr}
                          onClick={() =>
                            onAction({ type: 'pick_penguin', penguinId: piece.id })
                          }
                        />
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* Online Reactions */}
        {mode === 'online' && onSendReaction && (
          <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
            {QUICK_REACTIONS.map((r) => (
              <button
                key={r.id}
                type="button"
                className="pg-icon-btn"
                onClick={() => onSendReaction(r.id)}
              >
                <span>{r.emoji}</span>
              </button>
            ))}
            {reactions.slice(-3).map((r) => (
              <span
                key={r.id}
                style={{
                  fontSize: '0.8rem',
                  padding: '4px 10px',
                  borderRadius: 999,
                  background: 'rgba(255,255,255,0.85)',
                }}
              >
                {r.playerName}: {r.emoji}
              </span>
            ))}
          </div>
        )}
      </main>

      {/* Online Chat Drawer */}
      {mode === 'online' && chatOpen && onSendChat && (
        <div className="pg-modal-backdrop" onClick={() => setChatOpen(false)}>
          <div className="pg-modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <strong>{isAr ? 'الدردشة' : 'Room Chat'}</strong>
              <button type="button" className="pg-icon-btn" onClick={() => setChatOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <div
              style={{
                maxHeight: 240,
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                marginBottom: 12,
              }}
            >
              {chat.map((m) => (
                <div key={m.id} style={{ fontSize: '0.86rem' }}>
                  <strong>{m.playerName}:</strong> {m.text}
                </div>
              ))}
            </div>
            <form onSubmit={handleSendChat} style={{ display: 'flex', gap: 8 }}>
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={isAr ? 'اكتب رسالة...' : 'Type a message...'}
                style={{
                  flex: 1,
                  padding: '8px 12px',
                  borderRadius: 10,
                  border: '1px solid #cbd5e1',
                }}
              />
              <button type="submit" className="pg-continue-btn">
                <Send size={15} />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Rules Guide Modal */}
      {guideOpen && (
        <div className="pg-modal-backdrop" onClick={() => setGuideOpen(false)}>
          <div className="pg-modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontWeight: 800 }}>
                {isAr ? 'قوانين لعبة الذاكرة 🐧' : 'Pengoloo Rules 🐧'}
              </h3>
              <button type="button" className="pg-icon-btn" onClick={() => setGuideOpen(false)}>
                <X size={15} />
              </button>
            </div>
            <ul style={{ paddingInlineStart: 20, lineHeight: 1.8, fontSize: '0.92rem' }}>
              <li>
                {isAr
                  ? 'تختبئ تحت البطاريق الـ 12 بيضات ملونة (بيضتان من كل لون: أحمر، أزرق، أصفر، أخضر، برتقالي، بنفسجي).'
                  : '12 penguins hide colored eggs underneath (2 of each of 6 colors).'}
              </li>
              <li>
                {isAr
                  ? 'في دورك، ارمِ نردي الألوان ثم اكشف بطريقين بالتتالي.'
                  : 'On your turn, roll both color dice and lift 2 penguins sequentially.'}
              </li>
              <li>
                {isAr
                  ? 'إذا طابقت لوناً واحداً تأخذ البطريق المطابق؛ وإذا طابقت اللونين معاً تأخذهما وتحصل على دور إضافي!'
                  : 'Match 1 color to claim that penguin; match both to claim both and earn an extra turn!'}
              </li>
              <li>
                {isAr
                  ? 'يمكنك سرقة بطاريق الخصوم بكشفها إذا ظننت أنها تخفي اللون المطلوب (حسب إعدادات السرقة).'
                  : 'You can peek and steal from opponents’ ice floes if stealing is enabled.'}
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Winner Modal */}
      {state.phase === 'finished' && (
        <div className="pg-modal-backdrop">
          <div className="pg-modal-card" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2.6rem', marginBottom: 8 }}>🏆🐧</div>
            <h2 style={{ margin: '0 0 8px', fontWeight: 900 }}>
              {isAr ? 'انتهت اللعبة!' : 'Game Over!'}
            </h2>
            <p style={{ margin: '0 0 16px', color: '#0369a1', fontWeight: 700 }}>
              {isAr
                ? `الفائز: ${state.players
                    .filter((p) => state.winnerIds.includes(p.id))
                    .map((p) => p.name)
                    .join(' و ')}`
                : `Winner: ${state.players
                    .filter((p) => state.winnerIds.includes(p.id))
                    .map((p) => p.name)
                    .join(' & ')}`}
            </p>

            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
                marginBottom: 18,
                textAlign: isAr ? 'right' : 'left',
              }}
            >
              {state.players
                .slice()
                .sort((a, b) => b.score - a.score)
                .map((p) => {
                  const isWin = state.winnerIds.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 12px',
                        borderRadius: 12,
                        background: isWin ? '#fef9c3' : '#f1f5f9',
                        fontWeight: isWin ? 800 : 600,
                      }}
                    >
                      <span>
                        {isWin && <Trophy size={14} style={{ marginInlineEnd: 6 }} />}
                        {p.avatar} {p.name}
                      </span>
                      <span>
                        🐧 {p.score}
                        {p.stealsCount > 0 ? ` • ⚡${p.stealsCount}` : ''}
                      </span>
                    </div>
                  );
                })}
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <button type="button" className="pg-roll-btn" onClick={onPlayAgain}>
                <Play size={16} />
                <span>{isAr ? 'العب مجدداً' : 'Play Again'}</span>
              </button>
              <button type="button" className="pg-icon-btn" onClick={onReturnToLobby}>
                <LogOut size={16} />
                <span>{isAr ? 'اللوبي' : 'Lobby'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
