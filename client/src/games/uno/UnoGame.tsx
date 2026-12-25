import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  LogOut,
  MessageSquare,
  Play,
  RotateCw,
  RotateCcw,
  Send,
  ShieldAlert,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  canJumpInCard,
  canPlayUnoCard,
  getCardLabel,
  QUICK_REACTIONS,
  type ChatMessage,
  type QuickReaction,
  type SanitizedUnoState,
  type UnoAction,
  type UnoCard,
  type UnoColor,
  type UnoState,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { UnoCardBack, UnoCardView } from './UnoCardView';
import { UnoRulesQuickGuide } from './UnoRulesQuickGuide';

export interface UnoGameProps {
  mode: 'online' | 'local';
  state: SanitizedUnoState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  showHandoff?: { playerName: string; avatar: string; onReveal: () => void } | null;
  onAction: (action: UnoAction) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

const WILD_COLORS: Array<{ color: UnoColor; hex: string; ar: string; en: string }> = [
  { color: 'red', hex: '#D92B2B', ar: 'أحمر', en: 'Red' },
  { color: 'blue', hex: '#1E64D8', ar: 'أزرق', en: 'Blue' },
  { color: 'green', hex: '#229A48', ar: 'أخضر', en: 'Green' },
  { color: 'yellow', hex: '#E5B80B', ar: 'أصفر', en: 'Yellow' },
];

const ACTIVE_COLOR_MAP: Record<UnoColor, { hex: string; ar: string; en: string }> = {
  red: { hex: '#D92B2B', ar: 'أحمر', en: 'Red' },
  blue: { hex: '#1E64D8', ar: 'أزرق', en: 'Blue' },
  green: { hex: '#229A48', ar: 'أخضر', en: 'Green' },
  yellow: { hex: '#E5B80B', ar: 'أصفر', en: 'Yellow' },
};

export const UnoGame: React.FC<UnoGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  isHost,
  turnDeadline,
  chat,
  reactions,
  showHandoff,
  onAction,
  onSendReaction,
  onSendChat,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { lang, loc } = useI18n();
  const isAr = lang === 'ar';

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [guideOpen, setGuideOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [pendingWildCard, setPendingWildCard] = useState<{ card: UnoCard; isJumpIn: boolean } | null>(null);

  useEffect(() => {
    if (!turnDeadline) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [turnDeadline]);

  const secondsLeft = turnDeadline ? Math.max(0, Math.ceil((turnDeadline - nowMs) / 1000)) : null;

  const viewerPlayer = useMemo(
    () => state.players.find((p) => p.id === viewerPlayerId) ?? state.players[0],
    [state.players, viewerPlayerId]
  );

  const isMyTurn =
    state.phase === 'playing' && viewerPlayer && state.currentTurnSeat === viewerPlayer.seatIndex;

  // Build an engine-compatible shape for playability checks
  const engineStateView = useMemo(
    () =>
      ({
        ...state,
        drawPile: [],
        seed: 0,
        wild4Challenge: null,
      }) as unknown as UnoState,
    [state]
  );

  const opponents = useMemo(() => {
    if (!viewerPlayer) return state.players;
    const total = state.players.length;
    const ordered: typeof state.players = [];
    for (let offset = 1; offset < total; offset++) {
      const idx = (viewerPlayer.seatIndex + offset) % total;
      const p = state.players.find((pl) => pl.seatIndex === idx);
      if (p) ordered.push(p);
    }
    return ordered;
  }, [state.players, viewerPlayer]);

  // Sort viewer's hand nicely by color then kind/value
  const sortedHand = useMemo(() => {
    const colorOrder: Record<string, number> = { red: 0, blue: 1, green: 2, yellow: 3, wild: 4 };
    const kindOrder: Record<string, number> = { number: 0, skip: 1, reverse: 2, draw2: 3, wild: 4, wild4: 5 };
    return [...(viewerPlayer?.hand ?? [])].sort((a, b) => {
      if (colorOrder[a.color] !== colorOrder[b.color]) return colorOrder[a.color] - colorOrder[b.color];
      if (kindOrder[a.kind] !== kindOrder[b.kind]) return kindOrder[a.kind] - kindOrder[b.kind];
      return (a.value ?? 0) - (b.value ?? 0);
    });
  }, [viewerPlayer?.hand]);

  const canCallUno =
    state.rules.unoCallPenalty &&
    state.phase === 'playing' &&
    viewerPlayer &&
    !viewerPlayer.calledUno &&
    (viewerPlayer.hand.length === 2 || (viewerPlayer.hand.length === 1 && viewerPlayer.unoVulnerable));

  const handleCardClick = (card: UnoCard) => {
    if (state.phase !== 'playing' || !viewerPlayer || viewerPlayer.finishedRound) return;

    const normalPlayable = isMyTurn && canPlayUnoCard(engineStateView, card);
    const jumpInPlayable = !isMyTurn && canJumpInCard(engineStateView, card);

    if (!normalPlayable && !jumpInPlayable) return;

    if (card.kind === 'wild' || card.kind === 'wild4') {
      setPendingWildCard({ card, isJumpIn: jumpInPlayable && !normalPlayable });
      return;
    }

    onAction({
      type: jumpInPlayable && !normalPlayable ? 'jump_in' : 'play_card',
      cardId: card.id,
    });
  };

  const handleChooseWildColor = (chosenColor: UnoColor) => {
    if (!pendingWildCard) return;
    onAction({
      type: pendingWildCard.isJumpIn ? 'jump_in' : 'play_card',
      cardId: pendingWildCard.card.id,
      chosenColor,
    });
    setPendingWildCard(null);
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || !onSendChat) return;
    onSendChat(trimmed);
    setChatInput('');
  };

  // Handoff privacy screen for local pass-and-play
  if (showHandoff) {
    return (
      <main className="uno-table-shell">
        <div className="surface uno-handoff-card">
          <div className="uno-handoff-avatar">{showHandoff.avatar}</div>
          <h2>{isAr ? `دور ${showHandoff.playerName}` : `${showHandoff.playerName}'s Turn`}</h2>
          <p className="muted-text">
            {isAr
              ? 'سلّم الجهاز للاعب ثم اضغط الزر لكشف أوراقه بسرية.'
              : 'Pass the device to this player and tap below to reveal their hand.'}
          </p>
          <button type="button" className="btn btn-primary" onClick={showHandoff.onReveal}>
            {isAr ? 'اكشف أوراقي' : 'Reveal My Hand'}
          </button>
        </div>
      </main>
    );
  }

  const activeColorMeta = ACTIVE_COLOR_MAP[state.activeColor];
  const currentTurnPlayer = state.players[state.currentTurnSeat];

  return (
    <main className="uno-table-shell">
      {/* Top HUD */}
      <header className="surface uno-hud">
        <div className="uno-hud-left">
          <div className="uno-brand-pill">UNO · {isAr ? 'أونو' : 'Classic'}</div>
          {state.rules.winMode !== 'single_round' && (
            <span className="uno-meta-pill">
              {isAr ? `الجولة ${state.roundNumber}` : `Round ${state.roundNumber}`}
            </span>
          )}
          {secondsLeft !== null && state.phase !== 'finished' && state.phase !== 'round_over' && (
            <span className={`uno-timer-pill ${secondsLeft <= 5 ? 'urgent' : ''}`}>
              <Clock size={14} />
              <span>{secondsLeft}s</span>
            </span>
          )}
        </div>

        <div className="uno-hud-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setGuideOpen(true)}
            title={isAr ? 'القوانين' : 'Rules'}
          >
            <BookOpen size={15} />
            <span>{isAr ? 'القوانين' : 'Rules'}</span>
          </button>

          {mode === 'online' && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setChatOpen((v) => !v)}
            >
              <MessageSquare size={15} />
              <span>{chat.length > 0 ? chat.length : ''}</span>
            </button>
          )}

          <button type="button" className="btn btn-ghost btn-sm" onClick={onReturnToLobby}>
            <LogOut size={15} />
            <span>{isAr ? 'خروج' : 'Exit'}</span>
          </button>
        </div>
      </header>

      {/* Floating Reactions */}
      {reactions.length > 0 && (
        <div className="uno-reactions-float" aria-live="polite">
          {reactions.map((rx) => (
            <div key={rx.id} className="uno-reaction-toast">
              <span>{rx.emoji}</span>
              <strong>{rx.playerName}:</strong>
              <span>{loc(rx.label)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Opponents Strip */}
      <section className="uno-opponents-grid" aria-label="Opponents">
        {opponents.map((opp) => {
          const isTurn = state.currentTurnSeat === opp.seatIndex && state.phase === 'playing';
          return (
            <div
              key={opp.id}
              className={`surface uno-opponent-card ${isTurn ? 'is-turn' : ''} ${opp.finishedRound ? 'is-done' : ''}`}
            >
              <div className="uno-opp-top">
                <span className="uno-opp-avatar">{opp.avatar}</span>
                <div className="uno-opp-info">
                  <div className="uno-opp-name">
                    {opp.name}
                    {state.teamCount > 0 && (
                      <span className={`uno-team-dot team-${opp.teamIndex}`}>
                        {isAr ? `ف${opp.teamIndex + 1}` : `T${opp.teamIndex + 1}`}
                      </span>
                    )}
                  </div>
                  <div className="uno-opp-sub">
                    {opp.finishedRound
                      ? isAr
                        ? 'أنهى أوراقه ✓'
                        : 'Finished ✓'
                      : isAr
                      ? `${opp.handCount} أوراق`
                      : `${opp.handCount} cards`}
                    {state.rules.winMode !== 'single_round' ? ` · ${opp.score} pts` : ''}
                  </div>
                </div>
              </div>

              <div className="uno-opp-cards-row">
                <div className="uno-mini-fan" aria-hidden="true">
                  {Array.from({ length: Math.min(opp.handCount, 5) }).map((_, i) => (
                    <div key={i} className="uno-mini-back-wrap" style={{ marginInlineStart: i === 0 ? 0 : -14 }}>
                      <UnoCardBack size="xs" />
                    </div>
                  ))}
                </div>

                {opp.calledUno && opp.handCount === 1 && (
                  <span className="uno-badge-shout">UNO!</span>
                )}

                {state.rules.unoCallPenalty && opp.unoVulnerable && opp.handCount === 1 && (
                  <button
                    type="button"
                    className="btn-catch-uno"
                    onClick={() => onAction({ type: 'catch_uno', targetSeat: opp.seatIndex })}
                  >
                    <ShieldAlert size={13} />
                    <span>{isAr ? 'صِده! (+2)' : 'Catch! (+2)'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Center Table: Draw Pile + Discard Pile + Direction + Active Color */}
      <section className="uno-center-arena">
        <div className="uno-status-bar">
          <div className="uno-turn-chip">
            {currentTurnPlayer
              ? isMyTurn
                ? isAr
                  ? 'دورك الآن!'
                  : 'Your Turn!'
                : isAr
                ? `دور ${currentTurnPlayer.name}`
                : `${currentTurnPlayer.name}'s Turn`
              : ''}
          </div>

          <div className="uno-color-chip" style={{ borderColor: activeColorMeta.hex }}>
            <span className="uno-color-dot" style={{ background: activeColorMeta.hex }} />
            <span>{isAr ? activeColorMeta.ar : activeColorMeta.en}</span>
          </div>

          <div className="uno-direction-chip" title={isAr ? 'اتجاه اللعب' : 'Play direction'}>
            {state.direction === 1 ? <RotateCw size={15} /> : <RotateCcw size={15} />}
            <span>{state.direction === 1 ? (isAr ? 'مع العقارب' : 'CW') : isAr ? 'عكس العقارب' : 'CCW'}</span>
          </div>
        </div>

        {state.pendingDrawCount > 0 && (
          <div className="uno-stack-alert">
            <Zap size={16} />
            <span>
              {isAr
                ? `تكديس سحب نشط: +${state.pendingDrawCount} أوراق!`
                : `Active Draw Stack: +${state.pendingDrawCount} cards!`}
            </span>
          </div>
        )}

        <div className="uno-piles-stage">
          {/* Draw Pile */}
          <div className="uno-pile-col">
            <UnoCardBack
              size="lg"
              disabled={!isMyTurn || state.drawnCardIdThisTurn !== null}
              onClick={
                isMyTurn && state.drawnCardIdThisTurn === null
                  ? () => onAction({ type: 'draw_card' })
                  : undefined
              }
              label={isAr ? 'سحب ورقة' : 'Draw card'}
            />
            <span className="uno-pile-label">
              {state.pendingDrawCount > 0 && isMyTurn
                ? isAr
                  ? `اسحب +${state.pendingDrawCount}`
                  : `Draw +${state.pendingDrawCount}`
                : isAr
                ? `الكوم (${state.drawPileCount})`
                : `Deck (${state.drawPileCount})`}
            </span>
          </div>

          {/* Discard Pile */}
          <div className="uno-pile-col">
            <div className="uno-discard-stack">
              {state.discardPile.map((c, idx) => {
                const isTop = idx === state.discardPile.length - 1;
                const rot = isTop ? 0 : (idx % 2 === 0 ? -7 : 7);
                return (
                  <div
                    key={c.id}
                    className={`uno-discard-layer ${isTop ? 'is-top' : ''}`}
                    style={{ transform: `rotate(${rot}deg)` }}
                  >
                    <UnoCardView card={c} size="lg" title={loc(getCardLabel(c))} />
                  </div>
                );
              })}
            </div>
            <span className="uno-pile-label">{isAr ? 'الوسط' : 'Discard'}</span>
          </div>
        </div>

        {state.lastActionNote && (
          <div className="uno-last-note">{loc(state.lastActionNote)}</div>
        )}
      </section>

      {/* Viewer Hand & Action Controls */}
      {viewerPlayer && (
        <section className={`surface uno-player-dock ${isMyTurn ? 'my-turn' : ''}`}>
          <div className="uno-dock-header">
            <div className="uno-dock-identity">
              <span>{viewerPlayer.avatar}</span>
              <strong>{viewerPlayer.name}</strong>
              {state.teamCount > 0 && (
                <span className={`uno-team-dot team-${viewerPlayer.teamIndex}`}>
                  {isAr ? `فريق ${viewerPlayer.teamIndex + 1}` : `Team ${viewerPlayer.teamIndex + 1}`}
                </span>
              )}
              {state.rules.winMode !== 'single_round' && (
                <span className="uno-score-pill">{viewerPlayer.score} pts</span>
              )}
              {viewerPlayer.calledUno && viewerPlayer.hand.length <= 2 && (
                <span className="uno-badge-shout">UNO!</span>
              )}
            </div>

            <div className="uno-dock-controls">
              {state.drawnCardIdThisTurn && isMyTurn && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => onAction({ type: 'pass_turn' })}
                >
                  {isAr ? 'تمرير الدور' : 'Pass Turn'}
                </button>
              )}

              {state.rules.unoCallPenalty && (
                <button
                  type="button"
                  className={`btn-uno-shout ${canCallUno ? 'ready' : ''}`}
                  disabled={!canCallUno}
                  onClick={() => onAction({ type: 'call_uno' })}
                >
                  UNO!
                </button>
              )}
            </div>
          </div>

          {/* Quick Reactions */}
          {onSendReaction && (
            <div className="uno-quick-reactions">
              {QUICK_REACTIONS.slice(0, 5).map((rx) => (
                <button
                  key={rx.id}
                  type="button"
                  className="uno-rx-btn"
                  onClick={() => onSendReaction(rx.id)}
                  title={loc(rx.label)}
                >
                  {rx.emoji}
                </button>
              ))}
            </div>
          )}

          <div className="uno-hand-scroll">
            {sortedHand.map((card) => {
              const normalPlayable = isMyTurn && canPlayUnoCard(engineStateView, card);
              const jumpInPlayable = !isMyTurn && canJumpInCard(engineStateView, card);
              const clickable = normalPlayable || jumpInPlayable;
              const dimmed = isMyTurn && !normalPlayable;

              return (
                <UnoCardView
                  key={card.id}
                  card={card}
                  size="md"
                  playable={normalPlayable}
                  jumpIn={jumpInPlayable}
                  dimmed={dimmed}
                  onClick={clickable ? () => handleCardClick(card) : undefined}
                  title={loc(getCardLabel(card))}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Wild Color Picker Modal */}
      {pendingWildCard && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="surface modal-card uno-action-modal">
            <h3>{isAr ? 'اختر اللون الجديد' : 'Choose New Color'}</h3>
            <div className="uno-color-picker-grid">
              {WILD_COLORS.map((item) => (
                <button
                  key={item.color}
                  type="button"
                  className="uno-color-choice-btn"
                  style={{ background: item.hex }}
                  onClick={() => handleChooseWildColor(item.color)}
                >
                  {isAr ? item.ar : item.en}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ marginTop: 12 }}
              onClick={() => setPendingWildCard(null)}
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
          </div>
        </div>
      )}

      {/* 7-Swap Target Picker Modal */}
      {state.phase === 'awaiting_swap_target' &&
        viewerPlayer &&
        state.swapActorSeat === viewerPlayer.seatIndex && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="surface modal-card uno-action-modal">
              <h3>{isAr ? 'بطاقة 7! اختر لاعباً لتبديل أوراقك معه' : 'Card 7! Choose a player to swap hands with'}</h3>
              <div className="uno-swap-list">
                {opponents
                  .filter((o) => !o.finishedRound)
                  .map((opp) => (
                    <button
                      key={opp.id}
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => onAction({ type: 'choose_swap_target', targetSeat: opp.seatIndex })}
                    >
                      <span>{opp.avatar}</span>
                      <span>{opp.name}</span>
                      <span className="muted-text">({opp.handCount})</span>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        )}

      {/* Wild +4 Challenge Modal */}
      {state.phase === 'awaiting_wild4_challenge' &&
        state.wild4Challenge &&
        viewerPlayer &&
        state.wild4Challenge.challengerSeat === viewerPlayer.seatIndex && (
          <div className="modal-backdrop" role="dialog" aria-modal="true">
            <div className="surface modal-card uno-action-modal">
              <h3>{isAr ? 'تم لعب +4 عليك!' : 'Wild +4 Played Against You!'}</h3>
              <p className="muted-text">
                {isAr
                  ? `${state.players[state.wild4Challenge.sourceSeat]?.name} لعب +4. هل تتحداه أم تقبل السحب؟ (التحدي الخاسر يسحب 6 أوراق)`
                  : `${state.players[state.wild4Challenge.sourceSeat]?.name} played Wild +4. Challenge their bluff or accept 4 cards? (Failed challenge draws 6)`}
              </p>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 14 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onAction({ type: 'respond_wild4_challenge', challenge: false })}
                >
                  {isAr ? 'قبول (+4)' : 'Accept (+4)'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onAction({ type: 'respond_wild4_challenge', challenge: true })}
                >
                  {isAr ? 'تحدي الخدعة!' : 'Challenge Bluff!'}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Round Over / Match Finished Modal */}
      {(state.phase === 'round_over' || state.phase === 'finished') && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="surface modal-card uno-action-modal">
            <Trophy size={38} style={{ color: '#E5B80B', marginBottom: 8 }} />
            <h2>
              {state.phase === 'finished'
                ? isAr
                  ? 'انتهت المباراة!'
                  : 'Match Complete!'
                : isAr
                ? `انتهت الجولة ${state.roundNumber}`
                : `Round ${state.roundNumber} Complete`}
            </h2>

            {state.lastRoundSummary && (
              <p className="muted-text">
                {isAr
                  ? `النقاط المكتسبة في هذه الجولة: +${state.lastRoundSummary.pointsAwarded}`
                  : `Points awarded this round: +${state.lastRoundSummary.pointsAwarded}`}
              </p>
            )}

            <div className="uno-scoreboard-list">
              {[...state.players]
                .sort((a, b) => b.score - a.score)
                .map((p) => {
                  const isWin =
                    state.phase === 'finished'
                      ? state.winnerPlayerIds.includes(p.id)
                      : state.lastRoundSummary?.winnerPlayerIds.includes(p.id);
                  return (
                    <div key={p.id} className={`uno-score-row ${isWin ? 'winner' : ''}`}>
                      <span>
                        {p.avatar} {p.name} {isWin ? '🏆' : ''}
                      </span>
                      <strong>
                        {state.rules.winMode === 'single_round'
                          ? isWin
                            ? isAr
                              ? 'فائز'
                              : 'Winner'
                            : `${p.handCount} ${isAr ? 'أوراق' : 'cards'}`
                          : `${p.score} pts`}
                      </strong>
                    </div>
                  );
                })}
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18, flexWrap: 'wrap' }}>
              {state.phase === 'round_over' ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onAction({ type: 'next_round' })}
                >
                  <Play size={16} />
                  <span>{isAr ? 'الجولة التالية' : 'Next Round'}</span>
                </button>
              ) : (
                <>
                  {(mode === 'local' || isHost) && (
                    <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
                      <Play size={16} />
                      <span>{isAr ? 'العب مجدداً' : 'Play Again'}</span>
                    </button>
                  )}
                  <button type="button" className="btn btn-secondary" onClick={onReturnToLobby}>
                    <span>{isAr ? 'العودة للوبي' : 'Back to Lobby'}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Online Chat Drawer */}
      {chatOpen && mode === 'online' && (
        <aside className="surface uno-chat-drawer">
          <div className="uno-chat-messages">
            {chat.map((m) => (
              <div key={m.id} className="uno-chat-line">
                <strong>{m.playerName}: </strong>
                <span>{m.text}</span>
              </div>
            ))}
          </div>
          <form onSubmit={handleSendChat} className="uno-chat-form">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={isAr ? 'اكتب رسالة...' : 'Type a message...'}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              <Send size={14} />
            </button>
          </form>
        </aside>
      )}

      {guideOpen && <UnoRulesQuickGuide rules={state.rules} onClose={() => setGuideOpen(false)} />}
    </main>
  );
};
