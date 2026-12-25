import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Crown,
  Eye,
  EyeOff,
  Filter,
  HelpCircle,
  LogOut,
  MessageSquare,
  RotateCcw,
  Send,
  Shuffle,
  Sparkles,
  Target,
  Trophy,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import {
  GUESS_WHO_CHARACTER_MAP,
  GUESS_WHO_CHARACTERS,
  QUICK_REACTIONS,
  type ChatMessage,
  type GuessWhoAction,
  type QuickReaction,
  type SanitizedGuessWhoState,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { RingDiagram } from './RingDiagram';
import { getPortraitUrl } from './portraits';
import '../../styles/guess-who.css';

export interface GuessWhoGameProps {
  mode: 'online' | 'local';
  state: SanitizedGuessWhoState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  canUndo?: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  showHandoff?: { playerName: string; avatar: string; onReveal: () => void } | null;
  onAction: (action: GuessWhoAction) => void;
  onUndo?: () => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

export const GuessWhoGame: React.FC<GuessWhoGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  turnDeadline,
  canUndo,
  chat,
  reactions,
  showHandoff,
  onAction,
  onUndo,
  onSendReaction,
  onSendChat,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { lang, loc } = useI18n();
  const isAr = lang === 'ar';

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showSecret, setShowSecret] = useState(false);
  const [filterMode, setFilterMode] = useState(true);
  const [pendingSecretId, setPendingSecretId] = useState<string | null>(null);
  const [pendingGuessId, setPendingGuessId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');

  const guessDialogRef = useRef<HTMLDialogElement | null>(null);
  const guideDialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    if (!turnDeadline) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [turnDeadline]);

  // Hide secret character whenever the local viewer changes
  useEffect(() => {
    setShowSecret(false);
    setPendingSecretId(null);
    setPendingGuessId(null);
  }, [viewerPlayerId, state.phase]);

  const secondsLeft = turnDeadline ? Math.max(0, Math.ceil((turnDeadline - nowMs) / 1000)) : null;

  const characters = useMemo(
    () =>
      state.characterIds
        .map((id) => GUESS_WHO_CHARACTER_MAP.get(id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c)),
    [state.characterIds]
  );

  const viewerPlayer = useMemo(
    () => state.players.find((p) => p.id === viewerPlayerId) ?? state.players[0],
    [state.players, viewerPlayerId]
  );

  const currentTurnPlayer = state.players[state.currentTurnSeat] ?? state.players[0];
  const targetPlayer = viewerPlayer ? state.players[viewerPlayer.targetSeatIndex] : null;
  const isMyTurn =
    state.phase === 'playing' &&
    viewerPlayer &&
    viewerPlayer.status === 'active' &&
    state.currentTurnSeat === viewerPlayer.seatIndex;

  const eliminatedSet = useMemo(
    () => new Set(viewerPlayer?.eliminatedCardIds ?? []),
    [viewerPlayer?.eliminatedCardIds]
  );

  const secretCharacter = viewerPlayer?.secretCharacterId
    ? GUESS_WHO_CHARACTER_MAP.get(viewerPlayer.secretCharacterId) ?? null
    : null;

  const openGuessDialog = () => {
    setPendingGuessId(null);
    guessDialogRef.current?.showModal();
  };

  const closeGuessDialog = () => {
    guessDialogRef.current?.close();
    setPendingGuessId(null);
  };

  const handleConfirmGuess = () => {
    if (!pendingGuessId) return;
    onAction({ type: 'guess_character', characterId: pendingGuessId, playerId: viewerPlayer?.id });
    closeGuessDialog();
  };

  const handleRandomSecret = () => {
    if (characters.length === 0) return;
    const pick = characters[Math.floor(Math.random() * characters.length)];
    setPendingSecretId(pick.id);
  };

  const handleConfirmSecret = () => {
    if (!pendingSecretId || !viewerPlayer) return;
    onAction({ type: 'select_character', characterId: pendingSecretId, playerId: viewerPlayer.id });
    setPendingSecretId(null);
  };

  const handleSendChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendChat) return;
    onSendChat(trimmed);
    setChatInput('');
  };

  // Pass-and-Play Privacy Handoff Screen (local mode)
  if (showHandoff) {
    const handoffColor = viewerPlayer?.colorHex ?? '#2563EB';
    return (
      <div
        className="gw-handoff-shell"
        style={{ '--seat-color': handoffColor } as React.CSSProperties}
      >
        <div className="gw-handoff-card">
          <div className="gw-handoff-badge">
            {state.phase === 'selecting'
              ? isAr
                ? 'مرحلة اختيار الشخصية السرية'
                : 'Secret Character Selection'
              : isAr
                ? 'تمرير الجهاز للّاعب التالي'
                : 'Pass Device to Next Player'}
          </div>
          <div className="gw-handoff-avatar">{showHandoff.avatar}</div>
          <h2 className="gw-handoff-title">
            {isAr ? `دور ${showHandoff.playerName}` : `${showHandoff.playerName}'s Turn`}
          </h2>
          <p className="gw-handoff-desc">
            {state.phase === 'selecting'
              ? isAr
                ? 'تأكد أن لا أحد ينظر إلى الشاشة ثم اضغط «إظهار» لاختيار شخصيتك السرية.'
                : 'Make sure nobody else is looking, then tap Reveal to choose your secret character.'
              : isAr
                ? 'لوحتك وشخصيتك السرية مخفية الآن. اضغط «إظهار» لعرض قائمتك واللعب.'
                : 'Your board and secret character are hidden. Tap Reveal to view your board.'}
          </p>
          <button
            type="button"
            className="gw-btn gw-btn-reveal"
            onClick={showHandoff.onReveal}
          >
            <Eye size={20} />
            <span>{isAr ? 'إظهار قائمتي' : 'Show My Board'}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="gw-shell"
      style={{ '--seat-color': viewerPlayer?.colorHex ?? '#2563EB' } as React.CSSProperties}
    >
      {/* Top Toolbar */}
      <header className="gw-toolbar">
        <div className="gw-toolbar-group">
          <span className="gw-game-badge">
            <Sparkles size={16} />
            {isAr ? 'خمّن الشخصية' : 'Guess the Character'}
          </span>

          {state.phase === 'playing' && currentTurnPlayer && (
            <span
              className="gw-turn-pill"
              style={{ '--turn-color': currentTurnPlayer.colorHex } as React.CSSProperties}
            >
              <span className="gw-turn-dot" />
              {isMyTurn
                ? isAr
                  ? 'دورك الآن!'
                  : 'Your Turn!'
                : isAr
                  ? `الدور: ${currentTurnPlayer.name}`
                  : `Turn: ${currentTurnPlayer.name}`}
            </span>
          )}

          {secondsLeft !== null && state.phase !== 'finished' && (
            <span className={`gw-timer-pill ${secondsLeft <= 10 ? 'urgent' : ''}`}>
              <Clock size={14} />
              <span>{secondsLeft}s</span>
            </span>
          )}
        </div>

        <div className="gw-toolbar-group">
          {canUndo && onUndo && state.phase === 'playing' && (
            <button type="button" className="gw-icon-btn" onClick={onUndo} title={isAr ? 'تراجع' : 'Undo'}>
              <Undo2 size={16} />
            </button>
          )}
          <button
            type="button"
            className="gw-icon-btn"
            onClick={() => guideDialogRef.current?.showModal()}
            title={isAr ? 'طريقة اللعب' : 'How to Play'}
          >
            <BookOpen size={16} />
          </button>
          {mode === 'online' && onSendChat && (
            <button
              type="button"
              className={`gw-icon-btn ${chatOpen ? 'active' : ''}`}
              onClick={() => setChatOpen((v) => !v)}
              title={isAr ? 'الشات' : 'Chat'}
            >
              <MessageSquare size={16} />
            </button>
          )}
          <button
            type="button"
            className="gw-icon-btn danger"
            onClick={onReturnToLobby}
            title={isAr ? 'العودة للغرفة' : 'Return to Lobby'}
          >
            <LogOut size={16} />
          </button>
        </div>
      </header>

      {/* Live reactions strip */}
      {reactions.length > 0 && (
        <div className="gw-reactions-toast" aria-live="polite">
          {reactions.slice(-3).map((r) => (
            <span key={r.id} className="gw-reaction-chip">
              {r.emoji} <strong>{r.playerName}</strong>
            </span>
          ))}
        </div>
      )}

      {/* Last action status bar */}
      {state.lastActionSummary && (
        <div className="gw-event-banner" role="status">
          {loc(state.lastActionSummary)}
        </div>
      )}

      {/* PHASE 1: SECRET CHARACTER SELECTION */}
      {state.phase === 'selecting' && viewerPlayer && (
        <section className="gw-selecting-stage">
          <div className="gw-selecting-header">
            <div>
              <h2 className="gw-stage-title">
                {viewerPlayer.hasSelectedSecret
                  ? isAr
                    ? 'تم حفظ شخصيتك السرية! بانتظار بقية اللاعبين...'
                    : 'Your secret character is locked in! Waiting for others...'
                  : isAr
                    ? `${viewerPlayer.name} — اختر شخصيتك السرية`
                    : `${viewerPlayer.name} — Choose Your Secret Character`}
              </h2>
              <p className="gw-stage-sub">
                {isAr
                  ? 'ستبقى شخصيتك مخفية عن الجميع، واللاعب الذي قبلك في الدائرة سيحاول تخمينها.'
                  : 'Your character stays hidden from everyone while another player in the ring tries to guess it.'}
              </p>
            </div>

            {!viewerPlayer.hasSelectedSecret && (
              <div className="gw-selecting-actions">
                <button type="button" className="gw-btn gw-btn-secondary" onClick={handleRandomSecret}>
                  <Shuffle size={16} />
                  <span>{isAr ? 'اختيار عشوائي' : 'Random Pick'}</span>
                </button>
                <button
                  type="button"
                  className="gw-btn gw-btn-primary"
                  disabled={!pendingSecretId}
                  onClick={handleConfirmSecret}
                >
                  <Check size={16} />
                  <span>{isAr ? 'تأكيد شخصيتي' : 'Lock In Character'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Selection progress pills */}
          <div className="gw-progress-strip">
            {state.players.map((p) => (
              <span
                key={p.id}
                className={`gw-progress-chip ${p.hasSelectedSecret ? 'ready' : ''}`}
                style={{ '--seat-color': p.colorHex } as React.CSSProperties}
              >
                <span className="gw-chip-dot" />
                <span>{p.avatar} {p.name}</span>
                {p.hasSelectedSecret ? <Check size={14} /> : <Clock size={13} />}
              </span>
            ))}
          </div>

          {!viewerPlayer.hasSelectedSecret && (
            <div className={`gw-board-tray cols-${characters.length === 20 ? 5 : 6}`}>
              {characters.map((ch) => {
                const isSelected = pendingSecretId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`gw-char-card ${isSelected ? 'selected' : ''}`}
                    onClick={() => setPendingSecretId(ch.id)}
                  >
                    <div className="gw-char-img-wrap">
                      <img src={getPortraitUrl(ch.id, ch.image)} alt={loc(ch.name)} loading="eager" />
                      {isSelected && (
                        <span className="gw-selected-badge">
                          <Check size={16} />
                        </span>
                      )}
                    </div>
                    <span className="gw-char-name">{loc(ch.name)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* PHASE 2: PLAYING */}
      {state.phase === 'playing' && viewerPlayer && (
        <div className="gw-play-layout">
          {/* Control Panel & Ring Diagram */}
          <aside className="gw-sidebar">
            {/* Player Secret & Controls Card */}
            <div className="gw-control-card">
              <div className="gw-player-banner">
                <span className="gw-player-avatar">{viewerPlayer.avatar}</span>
                <div className="gw-player-info">
                  <strong>{viewerPlayer.name}</strong>
                  <span>
                    {isAr
                      ? `المقعد ${viewerPlayer.seatIndex + 1} • الأسئلة: ${viewerPlayer.questionsAsked}`
                      : `Seat ${viewerPlayer.seatIndex + 1} • Questions: ${viewerPlayer.questionsAsked}`}
                  </span>
                </div>
                <span className="gw-remaining-pill">
                  {viewerPlayer.remainingCardCount}/{characters.length}
                </span>
              </div>

              {/* Secret Character Box */}
              <div className="gw-secret-box">
                <div className="gw-secret-top">
                  <span className="gw-secret-label">
                    {isAr ? 'شخصيتك السرية' : 'Your Secret Character'}
                  </span>
                  <button
                    type="button"
                    className="gw-mini-btn"
                    onClick={() => setShowSecret((v) => !v)}
                  >
                    {showSecret ? <EyeOff size={14} /> : <Eye size={14} />}
                    <span>
                      {showSecret
                        ? isAr
                          ? 'أخفِ شخصيتي'
                          : 'Hide'
                        : isAr
                          ? 'اعرض شخصيتي'
                          : 'Show'}
                    </span>
                  </button>
                </div>

                {showSecret && secretCharacter ? (
                  <div className="gw-secret-revealed">
                    <img src={getPortraitUrl(secretCharacter.id, secretCharacter.image)} alt={loc(secretCharacter.name)} />
                    <div>
                      <strong>{loc(secretCharacter.name)}</strong>
                      <small>{isAr ? 'لا تدع أحداً يراها!' : 'Keep it secret!'}</small>
                    </div>
                  </div>
                ) : (
                  <div className="gw-secret-masked">
                    <EyeOff size={22} />
                    <span>{isAr ? 'مخفية لحماية سريتها' : 'Hidden for privacy'}</span>
                  </div>
                )}
              </div>

              {/* Current Target Box */}
              {targetPlayer && (
                <div
                  className="gw-target-box"
                  style={{ '--target-color': targetPlayer.colorHex } as React.CSSProperties}
                >
                  <Target size={18} />
                  <div>
                    <small>{isAr ? 'أنت تخمّن شخصية:' : 'You are guessing:'}</small>
                    <strong>
                      {targetPlayer.avatar} {targetPlayer.name}
                    </strong>
                  </div>
                </div>
              )}

              {/* Status or Turn Action Buttons */}
              {viewerPlayer.status === 'won' ? (
                <div className="gw-status-notice won">
                  <Trophy size={18} />
                  <span>
                    {isAr
                      ? `أحسنت! حققت المركز #${viewerPlayer.rank} — بانتظار البقية`
                      : `Nice! You finished #${viewerPlayer.rank} — waiting for others`}
                  </span>
                </div>
              ) : viewerPlayer.status === 'eliminated' ? (
                <div className="gw-status-notice eliminated">
                  <XCircle size={18} />
                  <span>
                    {isAr
                      ? 'تم استبعادك بسبب تخمين خاطئ — شخصيتك السرية لا تزال هدفاً!'
                      : 'Eliminated on a wrong guess — your secret character is still in play!'}
                  </span>
                </div>
              ) : (
                <div className="gw-action-stack">
                  <button
                    type="button"
                    className="gw-btn gw-btn-primary"
                    disabled={!isMyTurn}
                    onClick={() =>
                      onAction({ type: 'ask_question', playerId: viewerPlayer.id })
                    }
                  >
                    <HelpCircle size={17} />
                    <span>
                      {isMyTurn
                        ? isAr
                          ? 'سألت السؤال — إنهاء الدور'
                          : 'Asked Question — End Turn'
                        : isAr
                          ? `بانتظار دور ${currentTurnPlayer?.name ?? ''}`
                          : `Waiting for ${currentTurnPlayer?.name ?? ''}`}
                    </span>
                  </button>

                  <div className="gw-action-row">
                    <button
                      type="button"
                      className={`gw-btn gw-btn-secondary ${filterMode ? 'is-active' : ''}`}
                      onClick={() => setFilterMode((v) => !v)}
                    >
                      <Filter size={15} />
                      <span>{isAr ? 'استبعاد / تصفية' : 'Eliminate / Filter'}</span>
                    </button>

                    <button
                      type="button"
                      className="gw-btn gw-btn-guess"
                      disabled={!isMyTurn}
                      onClick={openGuessDialog}
                    >
                      <Target size={15} />
                      <span>{isAr ? 'خمّن الآن!' : 'Guess Now!'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Guessing Ring Diagram */}
            <RingDiagram
              players={state.players}
              currentTurnSeat={state.currentTurnSeat}
              viewerSeatIndex={viewerPlayer.seatIndex}
              totalCards={characters.length}
              isAr={isAr}
            />

            {/* Quick Reactions */}
            {onSendReaction && (
              <div className="gw-reactions-bar">
                {QUICK_REACTIONS.slice(0, 6).map((rx) => (
                  <button
                    key={rx.id}
                    type="button"
                    className="gw-rx-btn"
                    onClick={() => onSendReaction(rx.id)}
                    title={loc(rx.label)}
                  >
                    {rx.emoji}
                  </button>
                ))}
              </div>
            )}
          </aside>

          {/* Main Classic Board Tray */}
          <main className="gw-board-area">
            <div className="gw-board-header">
              <div>
                <h2 className="gw-board-title">
                  {isAr
                    ? `لوحة ${viewerPlayer.name} — انقر على أي شخصية لاستبعادها`
                    : `${viewerPlayer.name}'s Board — Tap any card to flip down`}
                </h2>
                <p className="gw-board-sub">
                  {isAr
                    ? `المتبقي ${viewerPlayer.remainingCardCount} من ${characters.length} شخصية • اسأل ${targetPlayer?.name ?? ''} بصوت عالٍ ثم صفِّ الخيارات`
                    : `${viewerPlayer.remainingCardCount} of ${characters.length} remaining • Ask ${targetPlayer?.name ?? ''} out loud then flip cards`}
                </p>
              </div>
              {viewerPlayer.eliminatedCardIds.length > 0 && viewerPlayer.status === 'active' && (
                <button
                  type="button"
                  className="gw-mini-btn"
                  onClick={() => onAction({ type: 'reset_board', playerId: viewerPlayer.id })}
                >
                  <RotateCcw size={14} />
                  <span>{isAr ? 'إعادة الكل' : 'Reset All'}</span>
                </button>
              )}
            </div>

            <div className={`gw-board-tray cols-${characters.length === 20 ? 5 : 6}`}>
              {characters.map((ch) => {
                const isEliminated = eliminatedSet.has(ch.id);
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`gw-char-card ${isEliminated ? 'eliminated' : ''} ${filterMode ? 'filter-ready' : ''}`}
                    disabled={viewerPlayer.status !== 'active' || !filterMode}
                    aria-pressed={isEliminated}
                    onClick={() =>
                      onAction({
                        type: 'toggle_card',
                        characterId: ch.id,
                        playerId: viewerPlayer.id,
                      })
                    }
                  >
                    <div className="gw-char-img-wrap">
                      <img src={getPortraitUrl(ch.id, ch.image)} alt={loc(ch.name)} loading="lazy" />
                      {isEliminated && (
                        <span className="gw-elim-overlay" aria-hidden="true">
                          <X size={42} strokeWidth={3} />
                        </span>
                      )}
                    </div>
                    <span className="gw-char-name">{loc(ch.name)}</span>
                  </button>
                );
              })}
            </div>
          </main>
        </div>
      )}

      {/* PHASE 3: FINISHED / FINAL RESULTS */}
      {state.phase === 'finished' && (
        <section className="gw-results-stage">
          <div className="gw-results-hero">
            <Trophy size={42} className="gw-trophy-icon" />
            <h2>{isAr ? 'النتائج النهائية — خمّن الشخصية' : 'Final Results — Guess the Character'}</h2>
            <p>
              {isAr
                ? 'تم الكشف عن جميع الشخصيات السرية وترتيب الفائزين!'
                : 'All secret characters revealed & final rankings!'}
            </p>
          </div>

          <div className="gw-results-grid">
            {[...state.players]
              .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
              .map((p) => {
                const secret = p.secretCharacterId
                  ? GUESS_WHO_CHARACTER_MAP.get(p.secretCharacterId)
                  : null;
                const target = state.players[p.targetSeatIndex];
                const wrongChar = p.wrongGuessCharacterId
                  ? GUESS_WHO_CHARACTER_MAP.get(p.wrongGuessCharacterId)
                  : null;

                return (
                  <article
                    key={p.id}
                    className={`gw-result-card rank-${p.rank ?? 9}`}
                    style={{ '--seat-color': p.colorHex } as React.CSSProperties}
                  >
                    <div className="gw-result-rank">
                      {p.rank === 1 ? <Crown size={20} /> : `#${p.rank}`}
                    </div>
                    <div className="gw-result-player">
                      <span className="gw-result-avatar">{p.avatar}</span>
                      <div>
                        <h3>{p.name}</h3>
                        <span className={`gw-result-status ${p.status}`}>
                          {p.status === 'won'
                            ? isAr
                              ? `خمّن شخصية ${target?.name ?? ''} بنجاح!`
                              : `Guessed ${target?.name ?? ''} correctly!`
                            : p.status === 'eliminated'
                              ? isAr
                                ? `تخمين خاطئ (${wrongChar ? loc(wrongChar.name) : ''})`
                                : `Wrong guess (${wrongChar ? loc(wrongChar.name) : ''})`
                              : isAr
                                ? 'آخر لاعب متبقٍ'
                                : 'Last standing'}
                        </span>
                        <small>
                          {isAr ? `عدد الأسئلة: ${p.questionsAsked}` : `Questions asked: ${p.questionsAsked}`}
                        </small>
                      </div>
                    </div>
                    {secret && (
                      <div className="gw-result-secret">
                        <img src={getPortraitUrl(secret.id, secret.image)} alt={loc(secret.name)} />
                        <span>
                          <small>{isAr ? 'شخصيته السرية' : 'Secret'}</small>
                          <strong>{loc(secret.name)}</strong>
                        </span>
                      </div>
                    )}
                  </article>
                );
              })}
          </div>

          <div className="gw-results-actions">
            <button type="button" className="gw-btn gw-btn-primary" onClick={onPlayAgain}>
              <RotateCcw size={16} />
              <span>{isAr ? 'جولة جديدة' : 'Play Again'}</span>
            </button>
            <button type="button" className="gw-btn gw-btn-secondary" onClick={onReturnToLobby}>
              <LogOut size={16} />
              <span>{isAr ? 'العودة للغرفة' : 'Return to Lobby'}</span>
            </button>
          </div>
        </section>
      )}

      {/* Online Chat Drawer */}
      {mode === 'online' && chatOpen && onSendChat && (
        <aside className="gw-chat-drawer">
          <div className="gw-chat-head">
            <strong>{isAr ? 'دردشة الغرفة' : 'Room Chat'}</strong>
            <button type="button" className="gw-icon-btn" onClick={() => setChatOpen(false)}>
              <X size={16} />
            </button>
          </div>
          <div className="gw-chat-messages">
            {chat.map((m) => (
              <div key={m.id} className="gw-chat-msg">
                <strong>{m.playerName}: </strong>
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <form className="gw-chat-form" onSubmit={handleSendChatSubmit}>
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={isAr ? 'اكتب رسالة...' : 'Type a message...'}
            />
            <button type="submit" className="gw-icon-btn">
              <Send size={15} />
            </button>
          </form>
        </aside>
      )}

      {/* Native Modal Dialog: Guess Character Now */}
      <dialog
        ref={guessDialogRef}
        className="gw-dialog"
        aria-labelledby="gw-guess-dialog-title"
      >
        <div className="gw-dialog-head">
          <h1 id="gw-guess-dialog-title" className="gw-dialog-title">
            {isAr
              ? `خمّن شخصية ${targetPlayer?.name ?? ''}`
              : `Guess ${targetPlayer?.name ?? ''}'s Character`}
          </h1>
          <button
            type="button"
            className="gw-icon-btn"
            onClick={closeGuessDialog}
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X size={16} />
          </button>
        </div>

        <p className="gw-dialog-warning">
          {isAr
            ? '⚠️ تنبيه: التخمين الصحيح يمنحك الفوز فوراً، أما التخمين الخاطئ فيُخرجك من المنافسة!'
            : '⚠️ Warning: A correct guess wins immediately, while a wrong guess eliminates you!'}
        </p>

        <div className="gw-dialog-grid">
          {characters.map((ch) => {
            const isElim = eliminatedSet.has(ch.id);
            const isPicked = pendingGuessId === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                className={`gw-dialog-char ${isPicked ? 'picked' : ''} ${isElim ? 'dimmed' : ''}`}
                onClick={() => setPendingGuessId(ch.id)}
              >
                <img src={getPortraitUrl(ch.id, ch.image)} alt={loc(ch.name)} />
                <span>{loc(ch.name)}</span>
              </button>
            );
          })}
        </div>

        <div className="gw-dialog-footer">
          <button
            type="button"
            className="gw-btn gw-btn-secondary"
            autoFocus
            onClick={closeGuessDialog}
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            className="gw-btn gw-btn-guess"
            disabled={!pendingGuessId}
            onClick={handleConfirmGuess}
          >
            <Target size={16} />
            <span>
              {pendingGuessId
                ? isAr
                  ? `تأكيد التخمين: ${loc(GUESS_WHO_CHARACTER_MAP.get(pendingGuessId)!.name)}`
                  : `Confirm Guess: ${loc(GUESS_WHO_CHARACTER_MAP.get(pendingGuessId)!.name)}`
                : isAr
                  ? 'اختر شخصية أولاً'
                  : 'Select a character'}
            </span>
          </button>
        </div>
      </dialog>

      {/* Native Modal Dialog: Rules Guide */}
      <dialog
        ref={guideDialogRef}
        className="gw-dialog gw-dialog-sm"
        aria-labelledby="gw-guide-dialog-title"
      >
        <div className="gw-dialog-head">
          <h1 id="gw-guide-dialog-title" className="gw-dialog-title">
            {isAr ? 'قوانين خمّن الشخصية' : 'How to Play Guess the Character'}
          </h1>
          <button
            type="button"
            className="gw-icon-btn"
            onClick={() => guideDialogRef.current?.close()}
            aria-label={isAr ? 'إغلاق' : 'Close'}
          >
            <X size={16} />
          </button>
        </div>

        <ul className="gw-guide-list">
          <li>
            {isAr
              ? '1. يختار كل لاعب شخصيته السرية من اللوحة (24 أو 20 شخصية) وتبقى مخفية عن الجميع.'
              : '1. Each player picks a secret character from the board (24 or 20 characters).'}
          </li>
          <li>
            {isAr
              ? '2. في نمط 3–6 لاعبين، يعمل نظام الدائرة المغلقة: اللاعب 1 يخمن 2، و2 يخمن 3، وهكذا حتى آخر لاعب يخمن 1.'
              : '2. In 3–6 player mode, players form a closed ring: Player 1 guesses 2, 2 guesses 3, and the last player guesses 1.'}
          </li>
          <li>
            {isAr
              ? '3. في دورك، اسأل خصمك المستهدف بصوت عالٍ سؤال نعم/لا (مثل: هل يرتدي نظارة؟)، ثم انقر على الشخصيات لاستبعادها.'
              : '3. On your turn, ask your target a yes/no question out loud (e.g., "Wearing glasses?"), then click cards to flip them down.'}
          </li>
          <li>
            {isAr
              ? '4. عندما تتأكد، اضغط «خمّن الآن!» — التخمين الصحيح فوز فوري، والخاطئ استبعاد فوري (مع بقاء شخصيتك هدفاً لمن يخمنك).'
              : '4. When ready, press "Guess Now!" — right guess wins immediately, wrong guess eliminates you (your secret stays a target).'}
          </li>
        </ul>

        <div className="gw-dialog-footer">
          <button
            type="button"
            className="gw-btn gw-btn-primary"
            autoFocus
            onClick={() => guideDialogRef.current?.close()}
          >
            {isAr ? 'فهمت!' : 'Got it!'}
          </button>
        </div>
      </dialog>
    </div>
  );
};

// Keep reference to GUESS_WHO_CHARACTERS so bundler retains character metadata
export const GUESS_WHO_CHARACTER_COUNT = GUESS_WHO_CHARACTERS.length;
