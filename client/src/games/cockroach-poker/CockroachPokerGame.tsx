import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  Eye,
  LogOut,
  MessageSquare,
  RotateCcw,
  Send,
  ShieldAlert,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
  ArrowRightLeft,
} from 'lucide-react';
import {
  CRITTER_META,
  CRITTER_TYPES,
  QUICK_REACTIONS,
  type ChatMessage,
  type CockroachPokerAction,
  type CritterType,
  type QuickReaction,
  type SanitizedCockroachPokerState,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { CockroachCardArtwork } from './CockroachCardArtwork';
import { CockroachPokerCardView } from './CockroachPokerCardView';
import { CockroachPokerQuickGuide } from './CockroachPokerQuickGuide';

export interface CockroachPokerGameProps {
  mode: 'online' | 'local';
  state: SanitizedCockroachPokerState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  showHandoff?: { playerName: string; avatar: string; onReveal: () => void } | null;
  onAction: (action: CockroachPokerAction) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

function playTone(freq: number, durationMs = 110, type: OscillatorType = 'triangle', muted = false) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch {
    // ignore audio restrictions
  }
}

export const CockroachPokerGame: React.FC<CockroachPokerGameProps> = ({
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
  const [muted, setMuted] = useState(false);

  // Selection state for passing from hand or passing after peek
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [targetPlayerId, setTargetPlayerId] = useState<string>('');
  const [claimedCritter, setClaimedCritter] = useState<CritterType>('cockroach');

  useEffect(() => {
    if (!turnDeadline) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [turnDeadline]);

  // Reset local selection whenever turn/phase changes
  useEffect(() => {
    setSelectedCardId(null);
    setTargetPlayerId('');
  }, [state.turnPlayerId, state.phase, state.activeChain?.hasPeeked, state.roundNumber]);

  // Subtle sound feedback on round resolution
  useEffect(() => {
    if (state.lastResolution) {
      playTone(state.lastResolution.receiverCorrect ? 520 : 240, 140, 'triangle', muted);
    }
  }, [state.lastResolution?.roundNumber, muted]);

  const viewer = useMemo(
    () => state.players.find((p) => p.id === viewerPlayerId) ?? state.players[0],
    [state.players, viewerPlayerId],
  );

  const turnPlayer = useMemo(
    () => state.players.find((p) => p.id === state.turnPlayerId) ?? null,
    [state.players, state.turnPlayerId],
  );

  const isMyTurn = state.phase !== 'finished' && state.turnPlayerId === viewerPlayerId;
  const remainingSec = turnDeadline ? Math.max(0, Math.ceil((turnDeadline - nowMs) / 1000)) : null;

  // Eligible targets when passing from hand or after peeking
  const eligibleTargets = useMemo(() => {
    if (state.phase === 'select_pass') {
      return state.players.filter((p) => p.id !== viewerPlayerId);
    }
    if (state.phase === 'respond' && state.activeChain) {
      const seen = new Set(state.activeChain.seenByPlayerIds);
      return state.players.filter((p) => p.id !== state.activeChain!.currentReceiverId && !seen.has(p.id));
    }
    return [];
  }, [state.phase, state.players, state.activeChain, viewerPlayerId]);

  // Sort hand by critter type for clean grouping
  const sortedHand = useMemo(() => {
    if (!viewer) return [];
    const order = new Map(CRITTER_TYPES.map((c, idx) => [c, idx]));
    return [...viewer.hand].sort((a, b) => (order.get(a.critter) ?? 0) - (order.get(b.critter) ?? 0));
  }, [viewer]);

  const selectedCard = useMemo(
    () => sortedHand.find((c) => c.id === selectedCardId) ?? null,
    [sortedHand, selectedCardId],
  );

  // Respect local privacy curtain from App.tsx
  if (mode === 'local' && showHandoff) {
    return (
      <div className="cp-shell">
        <div className="cp-handoff-card">
          <div className="cp-handoff-avatar">{showHandoff.avatar}</div>
          <h2>{isAr ? `مرّر الجهاز إلى ${showHandoff.playerName}` : `Pass device to ${showHandoff.playerName}`}</h2>
          <p>
            {isAr
              ? 'شاشة الخصوصية تحجب البطاقات حتى يستلم اللاعب دوره'
              : 'Privacy curtain hides cards until the player is ready'}
          </p>
          <button
            type="button"
            className="btn btn-primary btn-lg"
            onClick={() => {
              playTone(440, 90, 'sine', muted);
              showHandoff.onReveal();
            }}
          >
            <Eye size={18} />
            {isAr ? 'كشف دوري وأوراقي' : 'Reveal My Turn & Hand'}
          </button>
        </div>
      </div>
    );
  }

  const handlePassFromHand = () => {
    if (!selectedCard || !targetPlayerId) return;
    playTone(390, 90, 'triangle', muted);
    onAction({
      type: 'pass_from_hand',
      cardId: selectedCard.id,
      targetPlayerId,
      claimedCritter,
    });
  };

  const handlePassPeeked = () => {
    if (!targetPlayerId) return;
    playTone(390, 90, 'triangle', muted);
    onAction({
      type: 'pass_peeked',
      targetPlayerId,
      claimedCritter,
    });
  };

  const handleRespond = (verdict: 'believe' | 'doubt') => {
    playTone(verdict === 'believe' ? 460 : 310, 110, 'triangle', muted);
    onAction({ type: 'respond_claim', verdict });
  };

  const handlePeek = () => {
    playTone(540, 80, 'sine', muted);
    onAction({ type: 'peek_card' });
  };

  const handleSendChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !onSendChat) return;
    onSendChat(text);
    setChatInput('');
  };

  const loserPlayer = state.loserPlayerId
    ? state.players.find((p) => p.id === state.loserPlayerId) ?? null
    : null;

  return (
    <div className="cp-shell">
      {/* Top Bar */}
      <header className="cp-topbar">
        <div className="cp-topbar-left">
          <div className="cp-title-badge">
            <span>🪳</span>
            <strong>{isAr ? 'بوكر الصراصير' : 'Cockroach Poker'}</strong>
          </div>
          <span className="cp-round-pill">
            {isAr ? `الجولة ${state.roundNumber}` : `Round ${state.roundNumber}`}
          </span>
          {state.removedCount > 0 && (
            <span className="cp-removed-pill" title={isAr ? 'بطاقات مستبعدة سراً' : 'Secretly removed cards'}>
              {isAr ? `مستبعدة: ${state.removedCount}` : `Removed: ${state.removedCount}`}
            </span>
          )}
          {remainingSec !== null && state.phase !== 'finished' && (
            <span className={`cp-timer-pill ${remainingSec <= 10 ? 'cp-timer-pill--low' : ''}`}>
              <Clock size={14} />
              {remainingSec}s
            </span>
          )}
        </div>

        <div className="cp-topbar-actions">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setMuted((m) => !m)}
            title={isAr ? (muted ? 'تشغيل الصوت' : 'كتم الصوت') : muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setGuideOpen(true)}
          >
            <BookOpen size={16} />
            <span className="cp-hide-xs">{isAr ? 'القواعد' : 'Rules'}</span>
          </button>
          {mode === 'online' && onSendChat && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setChatOpen((o) => !o)}
            >
              <MessageSquare size={16} />
              {chat.length > 0 && <span className="cp-chat-dot">{chat.length}</span>}
            </button>
          )}
          {(isHost || mode === 'local') && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onPlayAgain}
              title={isAr ? 'بدء جولة جديدة' : 'New Round'}
            >
              <RotateCcw size={16} />
              <span className="cp-hide-xs">{isAr ? 'جولة جديدة' : 'New Round'}</span>
            </button>
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={onReturnToLobby}>
            <LogOut size={16} />
            <span className="cp-hide-xs">{isAr ? 'اللوبي' : 'Lobby'}</span>
          </button>
        </div>
      </header>

      {/* Last Resolution Toast */}
      {state.lastResolution && state.phase !== 'finished' && (
        <div className={`cp-resolution-banner ${state.lastResolution.receiverCorrect ? 'cp-res--good' : 'cp-res--bad'}`}>
          <div className="cp-res-icon">
            <CockroachCardArtwork critter={state.lastResolution.card.critter} size={32} />
          </div>
          <div className="cp-res-text">
            <strong>
              {isAr
                ? `البطاقة كانت ${loc(CRITTER_META[state.lastResolution.card.critter].label)}!`
                : `It was a ${loc(CRITTER_META[state.lastResolution.card.critter].label)}!`}
            </strong>
            <span>
              {(() => {
                const recv = state.players.find((p) => p.id === state.lastResolution!.receiverId);
                const pen = state.players.find((p) => p.id === state.lastResolution!.penaltyPlayerId);
                const verdictText =
                  state.lastResolution!.verdict === 'believe'
                    ? isAr ? 'صدّق' : 'believed'
                    : isAr ? 'كذّب' : 'doubted';
                return isAr
                  ? `${recv?.name ?? ''} ${verdictText} (${state.lastResolution!.receiverCorrect ? 'رد صحيح' : 'رد خاطئ'}) ← استقرّت أمام ${pen?.name ?? ''}`
                  : `${recv?.name ?? ''} ${verdictText} (${state.lastResolution!.receiverCorrect ? 'correct' : 'wrong'}) → placed in front of ${pen?.name ?? ''}`;
              })()}
            </span>
          </div>
        </div>
      )}

      {/* Players & Exposed Critters Grid */}
      <section className="cp-players-grid">
        {state.players.map((p) => {
          const isTurn = state.turnPlayerId === p.id && state.phase !== 'finished';
          const isSelf = p.id === viewerPlayerId;
          const exposedEntries = CRITTER_TYPES.filter((c) => (p.exposed[c] ?? 0) > 0);
          const nearDanger = exposedEntries.some((c) => p.exposed[c] >= state.rules.lossThreshold - 1);

          return (
            <div
              key={p.id}
              className={[
                'cp-player-box',
                isTurn ? 'cp-player-box--turn' : '',
                isSelf ? 'cp-player-box--self' : '',
                nearDanger ? 'cp-player-box--danger' : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <div className="cp-player-head">
                <div className="cp-player-id">
                  <span className="cp-player-avatar">{p.avatar}</span>
                  <div>
                    <div className="cp-player-name">
                      {p.name}
                      {isSelf && <span className="cp-self-tag">{isAr ? 'أنت' : 'You'}</span>}
                    </div>
                    <div className="cp-player-meta">
                      <span>{isAr ? `في اليد: ${p.handCount}` : `Hand: ${p.handCount}`}</span>
                      <span>•</span>
                      <span>{isAr ? `مكشوف: ${p.totalExposed}` : `Exposed: ${p.totalExposed}`}</span>
                    </div>
                  </div>
                </div>
                {isTurn && (
                  <span className="cp-turn-badge">
                    {isAr ? 'الدور الآن' : 'Active'}
                  </span>
                )}
              </div>

              {/* Exposed Cards Grouped by Critter */}
              <div className="cp-exposed-row">
                {exposedEntries.length === 0 ? (
                  <span className="cp-exposed-empty">
                    {isAr ? 'لا توجد بطاقات مكشوفة' : 'No exposed cards'}
                  </span>
                ) : (
                  exposedEntries.map((critter) => {
                    const count = p.exposed[critter];
                    const isDanger = count >= state.rules.lossThreshold - 1;
                    return (
                      <div
                        key={critter}
                        className={`cp-exposed-chip ${isDanger ? 'cp-exposed-chip--danger' : ''}`}
                        title={`${loc(CRITTER_META[critter].label)} (${count}/${state.rules.lossThreshold})`}
                      >
                        <CockroachCardArtwork critter={critter} size={28} />
                        <span className="cp-exposed-name">{loc(CRITTER_META[critter].label)}</span>
                        <span className="cp-exposed-count">
                          {isDanger && <AlertTriangle size={12} />}
                          {count}/{state.rules.lossThreshold}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Center Action / Passing Stage */}
      <main className="cp-stage">
        {state.phase === 'select_pass' && (
          <div className="cp-stage-card">
            {isMyTurn ? (
              <div className="cp-pass-builder">
                <div className="cp-stage-header">
                  <ArrowRightLeft size={20} />
                  <h3>
                    {isAr
                      ? 'دورك: اختر بطاقة من يدك لتمريرها وادّعِ نوعها'
                      : 'Your turn: Pick a card from your hand, choose a player & claim'}
                  </h3>
                </div>

                {!selectedCard ? (
                  <div className="cp-hint-box">
                    {isAr
                      ? '👇 اضغط على أي بطاقة من يدك بالأسفل للبدء'
                      : '👇 Click any card in your hand below to start'}
                  </div>
                ) : (
                  <div className="cp-claim-panel">
                    <div className="cp-claim-selected">
                      <CockroachPokerCardView critter={selectedCard.critter} size="md" />
                      <div className="cp-claim-truth-tag">
                        {isAr ? 'البطاقة الحقيقية:' : 'Actual card:'}{' '}
                        <strong>{loc(CRITTER_META[selectedCard.critter].label)}</strong>
                      </div>
                    </div>

                    <div className="cp-claim-controls">
                      <div className="cp-control-group">
                        <label>{isAr ? '1. مرّر إلى:' : '1. Pass to:'}</label>
                        <div className="cp-target-pills">
                          {eligibleTargets.map((t) => (
                            <button
                              key={t.id}
                              type="button"
                              className={`cp-target-pill ${targetPlayerId === t.id ? 'is-active' : ''}`}
                              onClick={() => setTargetPlayerId(t.id)}
                            >
                              <span>{t.avatar}</span>
                              <span>{t.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="cp-control-group">
                        <label>
                          {isAr ? '2. أعلن أنها بطاقة:' : '2. Claim it is:'}{' '}
                          <span className={`cp-bluff-badge ${claimedCritter === selectedCard.critter ? 'is-truth' : 'is-bluff'}`}>
                            {claimedCritter === selectedCard.critter
                              ? isAr ? 'صدق ✓' : 'Truth ✓'
                              : isAr ? 'خدعة 🎭' : 'Bluff 🎭'}
                          </span>
                        </label>
                        <div className="cp-critter-picker">
                          {CRITTER_TYPES.map((c) => (
                            <button
                              key={c}
                              type="button"
                              className={`cp-critter-opt ${claimedCritter === c ? 'is-active' : ''}`}
                              onClick={() => setClaimedCritter(c)}
                            >
                              <CockroachCardArtwork critter={c} size={26} />
                              <span>{loc(CRITTER_META[c].label)}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-primary btn-lg cp-send-btn"
                        disabled={!targetPlayerId}
                        onClick={handlePassFromHand}
                      >
                        <Send size={17} />
                        {isAr ? 'مرّر البطاقة وادّعِ' : 'Pass Card & Claim'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="cp-waiting-box">
                <div className="cp-waiting-avatar">{turnPlayer?.avatar}</div>
                <h3>
                  {isAr
                    ? `بانتظار ${turnPlayer?.name ?? ''} لاختيار بطاقة وتمريرها...`
                    : `Waiting for ${turnPlayer?.name ?? ''} to pass a card...`}
                </h3>
              </div>
            )}
          </div>
        )}

        {state.phase === 'respond' && state.activeChain && (
          <div className="cp-stage-card cp-chain-stage">
            {/* Chain History */}
            <div className="cp-chain-history">
              <span className="cp-chain-label">
                {isAr ? 'سلسلة التمرير الحالية:' : 'Current pass chain:'}
              </span>
              <div className="cp-chain-steps">
                {state.activeChain.passHistory.map((step, i) => {
                  const fromP = state.players.find((p) => p.id === step.fromId);
                  const toP = state.players.find((p) => p.id === step.toId);
                  return (
                    <span key={i} className="cp-chain-step">
                      {fromP?.avatar} {fromP?.name} ⟵ ({loc(CRITTER_META[step.claimedCritter].label)}) ⟵ {toP?.avatar} {toP?.name}
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="cp-chain-center">
              {/* Show face-up ONLY if viewer already saw it (e.g. after peek_card), otherwise face-down */}
              <div className="cp-chain-card-wrap">
                {state.activeChain.card ? (
                  <CockroachPokerCardView critter={state.activeChain.card.critter} size="lg" />
                ) : (
                  <CockroachPokerCardView faceDown size="lg" />
                )}
              </div>

              <div className="cp-chain-claim-box">
                {(() => {
                  const sender = state.players.find((p) => p.id === state.activeChain!.currentSenderId);
                  const receiver = state.players.find((p) => p.id === state.activeChain!.currentReceiverId);
                  const claimedMeta = CRITTER_META[state.activeChain!.claimedCritter];
                  return (
                    <>
                      <div className="cp-speech-bubble">
                        <span>{sender?.avatar}</span>
                        <strong>{sender?.name}</strong>{' '}
                        {isAr ? 'يقول:' : 'claims:'}{' '}
                        <span className="cp-claimed-pill" style={{ borderColor: claimedMeta.accent }}>
                          <CockroachCardArtwork critter={claimedMeta.id} size={22} />
                          {isAr ? `«هذه ${loc(claimedMeta.label)}»` : `"This is a ${loc(claimedMeta.label)}"`}
                        </span>
                      </div>
                      <div className="cp-receiver-line">
                        {isAr ? `المستلم الحالي: ${receiver?.name ?? ''}` : `Current receiver: ${receiver?.name ?? ''}`}
                      </div>
                    </>
                  );
                })()}

                {/* Receiver Controls */}
                {isMyTurn && !state.activeChain.hasPeeked && (
                  <div className="cp-response-actions">
                    <button
                      type="button"
                      className="btn cp-btn-believe"
                      onClick={() => handleRespond('believe')}
                    >
                      <CheckCircle2 size={18} />
                      {isAr ? 'أصدّقك' : 'Believe'}
                    </button>
                    <button
                      type="button"
                      className="btn cp-btn-doubt"
                      onClick={() => handleRespond('doubt')}
                    >
                      <XCircle size={18} />
                      {isAr ? 'أكذّبك' : 'Doubt'}
                    </button>
                    <button
                      type="button"
                      className="btn cp-btn-peek"
                      disabled={eligibleTargets.length === 0}
                      onClick={handlePeek}
                      title={
                        eligibleTargets.length === 0
                          ? isAr
                            ? 'أنت آخر لاعب لم يرَ البطاقة — يجب عليك التصديق أو التكذيب'
                            : 'Last player must Believe or Doubt'
                          : undefined
                      }
                    >
                      <Eye size={18} />
                      {isAr ? 'انظر ومرّر' : 'Peek & Pass'}
                    </button>
                  </div>
                )}

                {isMyTurn && !state.activeChain.hasPeeked && eligibleTargets.length === 0 && (
                  <div className="cp-forced-notice">
                    <ShieldAlert size={16} />
                    {isAr
                      ? 'جميع اللاعبين الآخرين رأوا هذه البطاقة — يجب عليك التصديق أو التكذيب!'
                      : 'Everyone else has seen this card — you must Believe or Doubt!'}
                  </div>
                )}

                {/* After Peeking: Pick next player + new claim */}
                {isMyTurn && state.activeChain.hasPeeked && (
                  <div className="cp-claim-controls cp-peek-pass-panel">
                    <div className="cp-control-group">
                      <label>{isAr ? 'مرّرها إلى لاعب لم يرها:' : 'Pass to someone who has not seen it:'}</label>
                      <div className="cp-target-pills">
                        {eligibleTargets.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            className={`cp-target-pill ${targetPlayerId === t.id ? 'is-active' : ''}`}
                            onClick={() => setTargetPlayerId(t.id)}
                          >
                            <span>{t.avatar}</span>
                            <span>{t.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="cp-control-group">
                      <label>{isAr ? 'ادّعِ نوعاً جديداً:' : 'Declare a new claim:'}</label>
                      <div className="cp-critter-picker">
                        {CRITTER_TYPES.map((c) => (
                          <button
                            key={c}
                            type="button"
                            className={`cp-critter-opt ${claimedCritter === c ? 'is-active' : ''}`}
                            onClick={() => setClaimedCritter(c)}
                          >
                            <CockroachCardArtwork critter={c} size={24} />
                            <span>{loc(CRITTER_META[c].label)}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-primary btn-lg"
                      disabled={!targetPlayerId}
                      onClick={handlePassPeeked}
                    >
                      <Send size={17} />
                      {isAr ? 'مرّر البطاقة' : 'Pass Card'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Player Secret Hand */}
      {state.phase !== 'finished' && viewer && (
        <section className="cp-hand-section">
          <div className="cp-hand-header">
            <h4>
              {isAr ? `أوراقك السرية (${viewer.hand.length})` : `Your Secret Hand (${viewer.hand.length})`}
            </h4>
            {mode === 'online' && onSendReaction && (
              <div className="cp-reactions-bar">
                {QUICK_REACTIONS.slice(0, 5).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    className="cp-react-btn"
                    onClick={() => onSendReaction(r.id)}
                    title={loc(r.label)}
                  >
                    {r.emoji}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="cp-hand-cards">
            {sortedHand.map((card) => (
              <CockroachPokerCardView
                key={card.id}
                critter={card.critter}
                size="md"
                selected={selectedCardId === card.id}
                disabled={!(isMyTurn && state.phase === 'select_pass')}
                onClick={
                  isMyTurn && state.phase === 'select_pass'
                    ? () => {
                        setSelectedCardId(card.id);
                        setClaimedCritter(card.critter);
                      }
                    : undefined
                }
              />
            ))}
          </div>
        </section>
      )}

      {/* Live Reactions Toast */}
      {reactions.length > 0 && (
        <div className="cp-reaction-float">
          {reactions.slice(-3).map((r, i) => (
            <span key={i} className="cp-reaction-pill">
              {r.emoji} {r.playerName}
            </span>
          ))}
        </div>
      )}

      {/* Online Chat Drawer */}
      {chatOpen && mode === 'online' && onSendChat && (
        <aside className="cp-chat-drawer">
          <div className="cp-chat-head">
            <strong>{isAr ? 'شات الجلسة' : 'Table Chat'}</strong>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setChatOpen(false)}>
              ✕
            </button>
          </div>
          <div className="cp-chat-messages">
            {chat.map((m) => (
              <div key={m.id} className="cp-chat-msg">
                <strong>{m.playerName}:</strong> {m.text}
              </div>
            ))}
          </div>
          <form onSubmit={handleSendChatSubmit} className="cp-chat-form">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={isAr ? 'اكتب رسالة...' : 'Say something...'}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              <Send size={14} />
            </button>
          </form>
        </aside>
      )}

      {/* Finished Overlay */}
      {state.phase === 'finished' && (
        <div className="modal-backdrop">
          <div className="modal-card cp-finish-modal">
            <div className="cp-finish-icon">
              <Trophy size={40} />
            </div>
            <h2>
              {loserPlayer
                ? isAr
                  ? `خسر ${loserPlayer.name}!`
                  : `${loserPlayer.name} Lost!`
                : isAr
                ? 'انتهت الجولة'
                : 'Round Over'}
            </h2>
            <p className="cp-finish-reason">
              {state.lossReason === 'four_of_a_kind'
                ? isAr
                  ? `جمع ${state.rules.lossThreshold} بطاقات مكشوفة من نفس النوع`
                  : `Collected ${state.rules.lossThreshold} matching face-up cards`
                : isAr
                ? 'نفدت البطاقات من يده عند بدء دوره'
                : 'Ran out of cards in hand on their turn'}
            </p>

            <div className="cp-finish-standings">
              {state.players.map((p) => {
                const isWinner = state.winnerPlayerIds.includes(p.id);
                const isLoser = state.loserPlayerId === p.id;
                return (
                  <div
                    key={p.id}
                    className={`cp-finish-row ${isWinner ? 'is-winner' : ''} ${isLoser ? 'is-loser' : ''}`}
                  >
                    <span>
                      {p.avatar} {p.name}
                    </span>
                    <span>
                      {isLoser
                        ? isAr ? 'خاسر 💀' : 'Loser 💀'
                        : isWinner
                        ? isAr ? 'فائز 🏆' : 'Winner 🏆'
                        : isAr ? 'ناجٍ' : 'Survivor'}
                    </span>
                    <span>{isAr ? `${p.totalExposed} مكشوفة` : `${p.totalExposed} exposed`}</span>
                  </div>
                );
              })}
            </div>

            <div className="cp-finish-actions">
              {(isHost || mode === 'local') && (
                <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
                  <RotateCcw size={16} />
                  {isAr ? 'جولة جديدة' : 'Play Again'}
                </button>
              )}
              <button type="button" className="btn btn-secondary" onClick={onReturnToLobby}>
                <LogOut size={16} />
                {isAr ? 'العودة للّوبي' : 'Return to Lobby'}
              </button>
            </div>
          </div>
        </div>
      )}

      {guideOpen && <CockroachPokerQuickGuide rules={state.rules} onClose={() => setGuideOpen(false)} />}
    </div>
  );
};
