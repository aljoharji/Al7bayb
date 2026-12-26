import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Layers,
  LogOut,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
  Shield,
  Sparkles,
  Trophy,
  AlertTriangle,
} from 'lucide-react';
import {
  QUICK_REACTIONS,
  RAHT_FEIHA_CARD_META,
  REQUESTABLE_CARD_TYPES,
  type ChatMessage,
  type QuickReaction,
  type RahtFeihaAction,
  type RahtFeihaCard,
  type RahtFeihaCardType,
  type SanitizedRahtFeihaState,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { CardArtwork } from './CardArtwork';
import { RahtFeihaCardView } from './RahtFeihaCardView';
import { RahtFeihaQuickGuide } from './RahtFeihaQuickGuide';

export interface RahtFeihaGameProps {
  mode: 'online' | 'local';
  state: SanitizedRahtFeihaState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  showHandoff?: { playerName: string; avatar: string; onReveal: () => void } | null;
  onAction: (action: RahtFeihaAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

export const RahtFeihaGame: React.FC<RahtFeihaGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  turnDeadline,
  undoRequest,
  canUndo,
  chat,
  reactions,
  showHandoff,
  onAction,
  onUndo,
  onRespondUndo,
  onSendReaction,
  onSendChat,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { t, lang, loc } = useI18n();
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [guideOpen, setGuideOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');

  // Target selection modal state (for Favor or Combos)
  const [pendingTargetPrompt, setPendingTargetPrompt] = useState<{
    kind: 'favor' | 'combo_pair' | 'combo_triple' | 'combo_five';
    cardIds: string[];
  } | null>(null);
  const [requestedType, setRequestedType] = useState<RahtFeihaCardType>('bisht');

  // Defuse custom position
  const [customInsertIdx, setCustomInsertIdx] = useState<number>(0);

  // Live timer seconds
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [nopeSecondsLeft, setNopeSecondsLeft] = useState<number>(0);

  const viewer = state.players.find((p) => p.id === viewerPlayerId) ?? state.players[0];
  const currentPlayer = state.players[state.currentTurnIndex];
  const isMyTurn = Boolean(currentPlayer && currentPlayer.id === viewer?.id && viewer?.alive);

  // Reset selected cards when hand or phase changes
  useEffect(() => {
    setSelectedCardIds([]);
  }, [state.phase, state.turnCount, viewer?.hand?.length]);

  useEffect(() => {
    setCustomInsertIdx(Math.floor(state.drawPileCount / 2));
  }, [state.phase, state.drawPileCount]);

  // Turn timer display
  useEffect(() => {
    if (!turnDeadline) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    update();
    const iv = setInterval(update, 400);
    return () => clearInterval(iv);
  }, [turnDeadline]);

  // Nope window countdown + auto-resolve when expired
  useEffect(() => {
    if (state.phase !== 'nope_window' || !state.pendingNope) {
      setNopeSecondsLeft(0);
      return;
    }
    const expiresAt = state.pendingNope.expiresAt;
    const update = () => {
      const rem = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      setNopeSecondsLeft(rem);
    };
    update();
    const iv = setInterval(update, 250);
    return () => clearInterval(iv);
  }, [state.phase, state.pendingNope]);

  const selectedCards: RahtFeihaCard[] = useMemo(() => {
    if (!viewer?.hand) return [];
    return selectedCardIds
      .map((id) => viewer.hand!.find((c) => c.id === id))
      .filter(Boolean) as RahtFeihaCard[];
  }, [selectedCardIds, viewer?.hand]);

  const recyclableDiscard = useMemo(
    () => state.discardPile.filter((c) => c.type !== 'raht_feiha'),
    [state.discardPile]
  );

  const canPlaySelectedCombo = useMemo(() => {
    if (!state.rules.enableCombos || !isMyTurn || state.phase !== 'playing') return false;
    if (selectedCards.length === 2 || selectedCards.length === 3) {
      const first = selectedCards[0].type;
      if (first === 'raht_feiha') return false;
      return selectedCards.every((c) => c.type === first);
    }
    if (selectedCards.length === 5) {
      const distinct = new Set(selectedCards.map((c) => c.type));
      return distinct.size === 5 && recyclableDiscard.length > 0;
    }
    return false;
  }, [selectedCards, state.rules.enableCombos, isMyTurn, state.phase, recyclableDiscard.length]);

  const canPlaySingleSelected = useMemo(() => {
    if (!isMyTurn || state.phase !== 'playing' || selectedCards.length !== 1) return false;
    const t = selectedCards[0].type;
    return t === 'attack' || t === 'skip' || t === 'shuffle' || t === 'see_future' || t === 'favor';
  }, [selectedCards, isMyTurn, state.phase]);

  const dangerPercent =
    state.drawPileCount > 0
      ? Math.round((state.rahtFeihaRemainingCount / state.drawPileCount) * 100)
      : 0;

  const toggleCardSelection = (cardId: string) => {
    setSelectedCardIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= 5) return [cardId];
      return [...prev, cardId];
    });
  };

  const handlePlaySelected = () => {
    if (canPlaySingleSelected) {
      const card = selectedCards[0];
      if (card.type === 'favor') {
        setPendingTargetPrompt({ kind: 'favor', cardIds: [card.id] });
        return;
      }
      onAction({ type: 'play_card', cardId: card.id });
      setSelectedCardIds([]);
      return;
    }

    if (canPlaySelectedCombo) {
      setPendingTargetPrompt({
        kind:
          selectedCards.length === 5
            ? 'combo_five'
            : selectedCards.length === 2
            ? 'combo_pair'
            : 'combo_triple',
        cardIds: selectedCards.map((c) => c.id),
      });
    }
  };

  const aliveOpponents = state.players.filter(
    (p) => p.alive && p.id !== viewer?.id
  );

  // Handoff privacy screen for local same-device play
  if (showHandoff) {
    return (
      <div className="container" style={{ maxWidth: 520, marginTop: 48 }}>
        <div className="surface" style={{ padding: 28, textAlign: 'center' }}>
          <div style={{ fontSize: '3rem', marginBottom: 8 }}>{showHandoff.avatar}</div>
          <h2 style={{ marginBottom: 8 }}>
            {lang === 'ar' ? `دور ${showHandoff.playerName}` : `${showHandoff.playerName}'s Turn`}
          </h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 20 }}>
            {lang === 'ar' ? 'سلّم الجهاز للاعب وتأكد إن البقية ما يطالعون الشاشة.' : 'Pass the device and make sure others are not peeking.'}
          </p>
          <button type="button" className="btn btn-primary" onClick={showHandoff.onReveal}>
            <Play size={16} />
            <span>{lang === 'ar' ? 'اكشف أوراقي' : 'Reveal My Hand'}</span>
          </button>
        </div>
      </div>
    );
  }

  const viewerHasNope = viewer?.alive ? viewer.hand?.find((c) => c.type === 'nope') : undefined;
  const isTeamMode = state.modeId === '4p_2v2';

  return (
    <div className="game-shell">
      {/* Main Arena Column */}
      <div className="game-main">
        {/* Top Bar */}
        <div className="surface game-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button type="button" className="btn btn-ghost" onClick={onReturnToLobby} style={{ padding: '6px 10px' }}>
              <LogOut size={16} />
              <span>{lang === 'ar' ? 'الرجوع' : 'Lobby'}</span>
            </button>
            <strong style={{ fontSize: '1.05rem' }}>
              {lang === 'ar' ? 'رحت فيها' : 'Raht Feiha'}
            </strong>
            <span className="game-tag">
              {lang === 'ar' ? `الدور ${state.turnCount}` : `Turn ${state.turnCount}`}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {secondsLeft !== null && state.phase !== 'finished' && (
              <span
                className="game-tag"
                style={{
                  background: secondsLeft <= 7 ? '#fee2e2' : undefined,
                  color: secondsLeft <= 7 ? '#b91c1c' : undefined,
                  fontWeight: 700,
                }}
              >
                <Clock size={14} style={{ marginInlineEnd: 4 }} />
                {secondsLeft}s
              </span>
            )}

            {canUndo && state.rules.allowUndo && (
              <button type="button" className="btn btn-secondary" onClick={onUndo} style={{ padding: '6px 10px' }}>
                <RotateCcw size={15} />
                <span>{lang === 'ar' ? 'تراجع' : 'Undo'}</span>
              </button>
            )}

            <button type="button" className="btn btn-secondary" onClick={() => setGuideOpen(true)} style={{ padding: '6px 10px' }}>
              <BookOpen size={15} />
              <span>{lang === 'ar' ? 'الكروت' : 'Cards'}</span>
            </button>

            {mode === 'online' && (
              <button type="button" className="btn btn-secondary" onClick={() => setChatOpen((v) => !v)} style={{ padding: '6px 10px' }}>
                <MessageSquare size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Undo Request Banner */}
        {undoRequest && onRespondUndo && (
          <div className="surface" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span>
              {lang === 'ar'
                ? `${undoRequest.requesterName} يطلب التراجع عن آخر حركة`
                : `${undoRequest.requesterName} requested an undo`}
            </span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-primary" onClick={() => onRespondUndo(true)}>
                {lang === 'ar' ? 'موافق' : 'Approve'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => onRespondUndo(false)}>
                {lang === 'ar' ? 'رفض' : 'Decline'}
              </button>
            </div>
          </div>
        )}

        {/* Nope Window Banner */}
        {state.phase === 'nope_window' && state.pendingNope && (
          <div
            className="surface"
            style={{
              padding: 16,
              border: '2px solid #dc2626',
              background: 'linear-gradient(135deg, rgba(254,226,226,0.9), rgba(255,247,237,0.95))',
              color: '#1f2937',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <div style={{ fontWeight: 800, fontSize: '1rem', color: '#991b1b' }}>
                {state.pendingNope.nopeCount % 2 === 1
                  ? lang === 'ar'
                    ? '🚫 الحركة ملغاة حالياً بكرت «لا / وقف!»'
                    : '🚫 Action is currently CANCELLED by Nope!'
                  : lang === 'ar'
                  ? '⚡ نافذة الرد بكرت «لا / وقف!» مفتوحة'
                  : '⚡ Nope Reaction Window Open'}
              </div>
              <div style={{ fontSize: '0.85rem', color: '#4b5563', marginTop: 2 }}>
                {lang === 'ar'
                  ? `الوقت المتبقي: ${nopeSecondsLeft} ث — عدد كروت لا الملعوبة: ${state.pendingNope.nopeCount}`
                  : `Time left: ${nopeSecondsLeft}s — Nopes played: ${state.pendingNope.nopeCount}`}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {viewerHasNope && (
                <button
                  type="button"
                  className="btn"
                  style={{ background: '#dc2626', color: '#fff', fontWeight: 700 }}
                  onClick={() => onAction({ type: 'play_nope', cardId: viewerHasNope.id })}
                >
                  ✋ {lang === 'ar' ? 'العب لا / وقف!' : 'Play Nope!'}
                </button>
              )}

              {viewer?.alive && !state.pendingNope.passedPlayerIds.includes(viewer.id) && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => onAction({ type: 'pass_nope' })}
                >
                  {lang === 'ar' ? 'مرّر 👍' : 'Pass 👍'}
                </button>
              )}

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onAction({ type: 'resolve_nope' })}
              >
                {lang === 'ar' ? 'نفّذ الآن ⚡' : 'Resolve Now ⚡'}
              </button>
            </div>
          </div>
        )}

        {/* Table Arena */}
        <section
          className="surface"
          style={{
            padding: 20,
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
            position: 'relative',
          }}
        >
          {/* Players Strip */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: 10,
            }}
          >
            {state.players.map((p, idx) => {
              const isTurn = state.phase !== 'finished' && idx === state.currentTurnIndex;
              return (
                <div
                  key={p.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: isTurn ? '2px solid var(--accent)' : '1px solid var(--border)',
                    background: !p.alive
                      ? 'rgba(0,0,0,0.06)'
                      : isTurn
                      ? 'var(--surface-elevated)'
                      : 'var(--surface)',
                    opacity: p.alive ? 1 : 0.55,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <span style={{ fontSize: '1.4rem' }}>{p.avatar}</span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {p.name}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                        {!p.alive
                          ? lang === 'ar'
                            ? '💥 خرج'
                            : '💥 Out'
                          : isTeamMode
                          ? lang === 'ar'
                            ? `فريق ${p.teamIndex + 1}`
                            : `Team ${p.teamIndex + 1}`
                          : lang === 'ar'
                          ? `${p.handCount} كرت`
                          : `${p.handCount} cards`}
                      </div>
                    </div>
                  </div>

                  {isTurn && p.alive && (
                    <span className="game-tag" style={{ background: 'var(--accent)', color: '#fff', fontWeight: 700 }}>
                      {state.turnsRemainingForCurrentPlayer > 1
                        ? `×${state.turnsRemainingForCurrentPlayer}`
                        : lang === 'ar'
                        ? 'دوره'
                        : 'Turn'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Center Deck & Discard Pile */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 28,
              flexWrap: 'wrap',
              padding: '16px 8px',
            }}
          >
            {/* Draw Pile */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <button
                id="raht-feiha-draw-btn"
                type="button"
                disabled={!isMyTurn || state.phase !== 'playing'}
                onClick={() => onAction({ type: 'draw_card' })}
                style={{
                  width: 124,
                  height: 170,
                  borderRadius: 16,
                  border: isMyTurn && state.phase === 'playing' ? '3px solid var(--accent)' : '2px solid var(--border)',
                  background: 'linear-gradient(145deg, #1e293b, #0f172a)',
                  color: '#fff',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  cursor: isMyTurn && state.phase === 'playing' ? 'pointer' : 'default',
                  boxShadow: isMyTurn && state.phase === 'playing'
                    ? '0 10px 26px rgba(0,0,0,0.28)'
                    : '0 4px 12px rgba(0,0,0,0.14)',
                  transition: 'transform 0.15s ease',
                }}
              >
                <Layers size={34} color="#fbbf24" />
                <span style={{ fontWeight: 800, fontSize: '0.95rem' }}>
                  {lang === 'ar' ? 'رزمة السحب' : 'Draw Pile'}
                </span>
                <span
                  style={{
                    fontSize: '0.78rem',
                    padding: '2px 10px',
                    borderRadius: 999,
                    background: 'rgba(255,255,255,0.15)',
                  }}
                >
                  {state.drawPileCount} {lang === 'ar' ? 'كرت' : 'cards'}
                </span>
                {isMyTurn && state.phase === 'playing' && (
                  <span style={{ fontSize: '0.75rem', color: '#fde047', fontWeight: 700 }}>
                    {lang === 'ar' ? 'اضغط للسحب' : 'Click to Draw'}
                  </span>
                )}
              </button>

              {state.rules.showProbability && (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: '0.8rem',
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: dangerPercent >= 35 ? '#fee2e2' : 'var(--surface-elevated)',
                    color: dangerPercent >= 35 ? '#b91c1c' : 'var(--text-muted)',
                    fontWeight: 700,
                  }}
                >
                  <AlertTriangle size={14} />
                  <span>
                    {lang === 'ar'
                      ? `احتمال «رحت فيها»: ${dangerPercent}% (${state.rahtFeihaRemainingCount} متبقي)`
                      : `Raht Feiha Risk: ${dangerPercent}% (${state.rahtFeihaRemainingCount} left)`}
                  </span>
                </div>
              )}
            </div>

            {/* Discard Pile */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              {state.discardPile.length > 0 ? (
                <RahtFeihaCardView card={state.discardPile[state.discardPile.length - 1]} />
              ) : (
                <div
                  style={{
                    width: 112,
                    height: 158,
                    borderRadius: 14,
                    border: '2px dashed var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--text-muted)',
                    fontSize: '0.82rem',
                    textAlign: 'center',
                    padding: 10,
                  }}
                >
                  {lang === 'ar' ? 'ساحة اللعب' : 'Discard Pile'}
                </div>
              )}
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {lang === 'ar' ? `المقطوطة (${state.discardPile.length})` : `Discard (${state.discardPile.length})`}
              </span>
            </div>
          </div>
        </section>

        {/* Viewer Hand Dock */}
        {viewer && viewer.hand && (
          <section className="surface hand-dock">
            <div className="hand-header" style={{ flexWrap: 'wrap', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <strong>
                  {t.yourHand} — {viewer.avatar} {viewer.name}
                </strong>
                {!viewer.alive && (
                  <span className="game-tag" style={{ background: '#fee2e2', color: '#b91c1c' }}>
                    {lang === 'ar' ? 'خرجت من الجولة' : 'Eliminated'}
                  </span>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                {(canPlaySingleSelected || canPlaySelectedCombo) && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handlePlaySelected}
                  >
                    <Sparkles size={15} />
                    <span>
                      {canPlaySelectedCombo
                        ? selectedCards.length === 5
                          ? lang === 'ar'
                            ? 'خذ ورقة من الأرض (5 مختلفة)'
                            : 'Take from Discard (5 Different)'
                          : selectedCards.length === 2
                          ? lang === 'ar'
                            ? 'سرقة عشوائية (طقم 2)'
                            : 'Random Steal (Pair)'
                          : lang === 'ar'
                          ? 'اطلب كرتاً محدداً (طقم 3)'
                          : 'Name a Card (Triple)'
                        : lang === 'ar'
                        ? `العب ${loc(RAHT_FEIHA_CARD_META[selectedCards[0].type].title)}`
                        : `Play ${loc(RAHT_FEIHA_CARD_META[selectedCards[0].type].title)}`}
                    </span>
                  </button>
                )}

                {isMyTurn && state.phase === 'playing' && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => onAction({ type: 'draw_card' })}
                  >
                    {lang === 'ar' ? 'اسحب كرت وأنهِ دورك' : 'Draw Card & End Turn'}
                  </button>
                )}
              </div>
            </div>

            {selectedCards.length === 1 && (
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                {loc(RAHT_FEIHA_CARD_META[selectedCards[0].type].description)}
              </div>
            )}

            <div className="hand-cards-row">
              {viewer.hand.map((card) => (
                <RahtFeihaCardView
                  key={card.id}
                  card={card}
                  selected={selectedCardIds.includes(card.id)}
                  disabled={!viewer.alive || state.phase !== 'playing'}
                  onClick={() => toggleCardSelection(card.id)}
                />
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Sidebar */}
      <aside className="game-sidebar">
        {/* Action Log */}
        <section className="surface sidebar-card">
          <h3 className="panel-title" style={{ marginBottom: 10, fontSize: '0.95rem' }}>
            <span>{lang === 'ar' ? 'سجل الأحداث' : 'Action Log'}</span>
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 240, overflowY: 'auto' }}>
            {state.actionLog.slice(0, 15).map((entry) => (
              <div
                key={entry.id}
                style={{
                  fontSize: '0.8rem',
                  padding: '6px 8px',
                  borderRadius: 8,
                  background: 'var(--surface-elevated)',
                  lineHeight: 1.35,
                }}
              >
                {loc(entry.message)}
              </div>
            ))}
          </div>
        </section>

        {/* Quick Reactions */}
        {onSendReaction && (
          <section className="surface sidebar-card">
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {QUICK_REACTIONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="btn btn-ghost"
                  style={{ padding: '4px 8px', fontSize: '1.1rem' }}
                  onClick={() => onSendReaction(r.id)}
                  title={loc(r.label)}
                >
                  {r.emoji}
                </button>
              ))}
            </div>
            {reactions.length > 0 && (
              <div style={{ marginTop: 8, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {reactions.slice(-3).map((rx) => (
                  <div key={rx.id}>
                    {rx.playerName}: {rx.emoji}
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Chat (Online) */}
        {mode === 'online' && chatOpen && onSendChat && (
          <section className="surface sidebar-card">
            <div style={{ maxHeight: 160, overflowY: 'auto', marginBottom: 8, fontSize: '0.82rem' }}>
              {chat.map((m) => (
                <div key={m.id} style={{ marginBottom: 4 }}>
                  <strong>{m.playerName}:</strong> {m.text}
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!chatInput.trim()) return;
                onSendChat(chatInput.trim());
                setChatInput('');
              }}
              style={{ display: 'flex', gap: 6 }}
            >
              <input
                className="input"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={t.chatPlaceholder}
              />
              <button type="submit" className="btn btn-primary" style={{ padding: '6px 10px' }}>
                <Send size={14} />
              </button>
            </form>
          </section>
        )}
      </aside>

      {/* Modal: Bisht Defuse Placement */}
      {state.phase === 'awaiting_defuse_insert' && state.pendingDefuse?.playerId === viewer?.id && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="surface modal-card" style={{ maxWidth: 460 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
              <Shield size={24} color="#d97706" />
              <h3 style={{ margin: 0 }}>
                {lang === 'ar' ? 'نجوت بالبشت! أعد كرت «رحت فيها»' : 'Defused with Bisht! Place Raht Feiha'}
              </h3>
            </div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 14 }}>
              {lang === 'ar'
                ? 'اختر أين تريد إخفاء كرت «رحت فيها» داخل الرزمة سراً:'
                : 'Secretly choose where to put Raht Feiha back into the draw pile:'}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 14 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onAction({ type: 'insert_raht_feiha', position: 'top' })}
              >
                {lang === 'ar' ? 'أول الرزمة (التالي!)' : 'Top (Next Draw!)'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onAction({ type: 'insert_raht_feiha', position: 'second' })}
              >
                {lang === 'ar' ? 'ثاني كرت' : '2nd Card'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onAction({ type: 'insert_raht_feiha', position: 'random' })}
              >
                🎲 {lang === 'ar' ? 'مكان عشوائي' : 'Random'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onAction({ type: 'insert_raht_feiha', position: 'bottom' })}
              >
                {lang === 'ar' ? 'آخر الرزمة' : 'Bottom'}
              </button>
            </div>

            <div style={{ padding: 10, borderRadius: 10, background: 'var(--surface-elevated)' }}>
              <label style={{ display: 'block', fontSize: '0.82rem', marginBottom: 6 }}>
                {lang === 'ar'
                  ? `أو حدد موضعاً دقيقاً (الكرت رقم ${customInsertIdx + 1} من ${state.drawPileCount + 1}):`
                  : `Or exact position (${customInsertIdx + 1} of ${state.drawPileCount + 1}):`}
              </label>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="range"
                  min={0}
                  max={state.drawPileCount}
                  value={customInsertIdx}
                  onChange={(e) => setCustomInsertIdx(Number(e.target.value))}
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onAction({ type: 'insert_raht_feiha', position: customInsertIdx })}
                >
                  {lang === 'ar' ? 'تأكيد' : 'Place'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: See the Future Peek */}
      {state.futurePeekCards && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="surface modal-card" style={{ maxWidth: 460, textAlign: 'center' }}>
            <h3 style={{ marginBottom: 8 }}>
              🔮 {lang === 'ar' ? 'شوف المستقبل (أول 3 كروت)' : 'See the Future (Top 3 Cards)'}
            </h3>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 14 }}>
              {lang === 'ar' ? 'الترتيب من اليمين لليسار (الأول هو الكرت القادم):' : 'Next card to be drawn is #1:'}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 16 }}>
              {state.futurePeekCards.map((c, i) => (
                <div key={c.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <span className="game-tag">#{i + 1}</span>
                  <RahtFeihaCardView card={c} compact />
                </div>
              ))}
            </div>
            <button type="button" className="btn btn-primary" onClick={() => onAction({ type: 'dismiss_future_peek' })}>
              {lang === 'ar' ? 'فهمت' : 'Got it'}
            </button>
          </div>
        </div>
      )}

      {/* Modal: Awaiting Favor Card */}
      {state.phase === 'awaiting_favor' && state.pendingFavor?.targetPlayerId === viewer?.id && viewer?.hand && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="surface modal-card" style={{ maxWidth: 520 }}>
            <h3 style={{ marginBottom: 8 }}>
              🤝 {lang === 'ar' ? 'مطلوب منك كرت فزعة!' : 'Give a Card (Favor)'}
            </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: 12 }}>
              {lang === 'ar' ? 'اختر كرتاً من يدك لتسليمه للاعب:' : 'Choose 1 card from your hand to give:'}
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              {viewer.hand.map((c) => (
                <RahtFeihaCardView
                  key={c.id}
                  card={c}
                  compact
                  onClick={() => onAction({ type: 'give_favor_card', cardId: c.id })}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Pick Target Player or Discard Card for Favor / Combo */}
      {pendingTargetPrompt && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="surface modal-card" style={{ maxWidth: pendingTargetPrompt.kind === 'combo_five' ? 560 : 440, maxHeight: '82vh', overflowY: 'auto' }}>
            <h3 style={{ marginBottom: 10 }}>
              {pendingTargetPrompt.kind === 'combo_five'
                ? lang === 'ar'
                  ? 'اختر ورقة من الورق المرمي في الأرض'
                  : 'Choose a card from the discard pile'
                : pendingTargetPrompt.kind === 'favor'
                ? lang === 'ar'
                  ? 'اختر لاعباً لتطلب منه كرتاً'
                  : 'Choose a player for Favor'
                : lang === 'ar'
                ? 'اختر اللاعب المستهدف'
                : 'Choose target player'}
            </h3>

            {pendingTargetPrompt.kind === 'combo_five' ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginBottom: 14 }}>
                {recyclableDiscard.map((dc) => (
                  <RahtFeihaCardView
                    key={dc.id}
                    card={dc}
                    compact
                    onClick={() => {
                      onAction({
                        type: 'play_combo',
                        cardIds: pendingTargetPrompt.cardIds,
                        targetDiscardCardId: dc.id,
                      });
                      setPendingTargetPrompt(null);
                      setSelectedCardIds([]);
                    }}
                  />
                ))}
              </div>
            ) : (
              <>
                {pendingTargetPrompt.kind === 'combo_triple' && (
                  <div style={{ marginBottom: 12 }}>
                    <label style={{ display: 'block', fontSize: '0.84rem', marginBottom: 4 }}>
                      {lang === 'ar' ? 'اسم الكرت المطلوب (طقم 3 كروت):' : 'Name card to steal (3-card combo):'}
                    </label>
                    <select
                      className="select"
                      value={requestedType}
                      onChange={(e) => setRequestedType(e.target.value as RahtFeihaCardType)}
                    >
                      {REQUESTABLE_CARD_TYPES.map((ct) => (
                        <option key={ct} value={ct}>
                          {loc(RAHT_FEIHA_CARD_META[ct].title)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
                  {aliveOpponents.map((opp) => (
                    <button
                      key={opp.id}
                      type="button"
                      className="btn btn-secondary"
                      disabled={opp.handCount === 0}
                      style={{ justifyContent: 'space-between' }}
                      onClick={() => {
                        if (pendingTargetPrompt.kind === 'favor') {
                          onAction({
                            type: 'play_card',
                            cardId: pendingTargetPrompt.cardIds[0],
                            targetPlayerId: opp.id,
                          });
                        } else {
                          onAction({
                            type: 'play_combo',
                            cardIds: pendingTargetPrompt.cardIds,
                            targetPlayerId: opp.id,
                            requestedCardType:
                              pendingTargetPrompt.kind === 'combo_triple' ? requestedType : undefined,
                          });
                        }
                        setPendingTargetPrompt(null);
                        setSelectedCardIds([]);
                      }}
                    >
                      <span>
                        {opp.avatar} {opp.name}
                      </span>
                      <span className="game-tag">
                        {opp.handCount} {lang === 'ar' ? 'كرت' : 'cards'}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            <button type="button" className="btn btn-ghost" onClick={() => setPendingTargetPrompt(null)}>
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      {/* Modal: Finished / Winner */}
      {state.phase === 'finished' && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="surface modal-card" style={{ maxWidth: 440, textAlign: 'center' }}>
            <Trophy size={44} color="#eab308" style={{ margin: '0 auto 10px' }} />
            <h2 style={{ marginBottom: 8 }}>
              {state.winnerTeamIndex !== null
                ? lang === 'ar'
                  ? `فاز الفريق ${state.winnerTeamIndex + 1}!`
                  : `Team ${state.winnerTeamIndex + 1} Wins!`
                : lang === 'ar'
                ? 'انتهت الجولة!'
                : 'Match Finished!'}
            </h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>
              {state.players
                .filter((p) => state.winnerPlayerIds.includes(p.id))
                .map((p) => `${p.avatar} ${p.name}`)
                .join(' • ')}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
                {t.playAgain}
              </button>
              <button type="button" className="btn btn-secondary" onClick={onReturnToLobby}>
                {lang === 'ar' ? 'الرجوع للغرفة' : 'Back to Lobby'}
              </button>
            </div>
          </div>
        </div>
      )}

      {guideOpen && <RahtFeihaQuickGuide onClose={() => setGuideOpen(false)} />}
    </div>
  );
};
