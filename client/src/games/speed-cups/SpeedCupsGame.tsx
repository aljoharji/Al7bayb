import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  Eye,
  HelpCircle,
  History,
  LogOut,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  SPEED_CUPS_CARDS,
  SPEED_CUPS_COLORS,
  type ChatMessage,
  type QuickReaction,
  type SpeedCupsAction,
  type SpeedCupsColor,
  type SpeedCupsState,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import { CupVisual } from './CupVisual';
import { PatternCardSvg } from './PatternCardSvg';
import '../../styles/speed-cups.css';

export interface SpeedCupsGameProps {
  mode: 'online' | 'local';
  state: SpeedCupsState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: SpeedCupsAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

const EMPTY_TRAY: Array<SpeedCupsColor | null> = [null, null, null, null, null];

export const SpeedCupsGame: React.FC<SpeedCupsGameProps> = ({
  state,
  viewerPlayerId,
  onAction,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { lang, loc } = useI18n();
  const isAr = lang === 'ar';

  const [localTray, setLocalTray] = useState<Array<SpeedCupsColor | null>>(EMPTY_TRAY);
  const [selectedCup, setSelectedCup] = useState<SpeedCupsColor | null>(null);
  const [dragOverSlot, setDragOverSlot] = useState<number | null>(null);
  const [showSymbols, setShowSymbols] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [historyOpen, setHistoryOpen] = useState<boolean>(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const prevRoundRef = useRef<number>(state.roundNumber);
  const prevPhaseRef = useRef<string>(state.phase);
  const prevBellAtRef = useRef<number | null>(state.lastBellEvent?.at ?? null);

  const me = useMemo(
    () => state.players.find((p) => p.id === viewerPlayerId) ?? null,
    [state.players, viewerPlayerId]
  );

  // Reset local tray on new round
  useEffect(() => {
    if (prevRoundRef.current !== state.roundNumber) {
      prevRoundRef.current = state.roundNumber;
      setLocalTray(EMPTY_TRAY);
      setSelectedCup(null);
      setDragOverSlot(null);
      soundEngine.play('card');
    }
  }, [state.roundNumber]);

  // Sound effects for bell events & match win
  useEffect(() => {
    const bellAt = state.lastBellEvent?.at ?? null;
    if (bellAt && bellAt !== prevBellAtRef.current) {
      prevBellAtRef.current = bellAt;
      if (state.lastBellEvent?.correct) {
        soundEngine.play('safe');
      } else {
        soundEngine.play('burn');
      }
    }
  }, [state.lastBellEvent]);

  useEffect(() => {
    if (prevPhaseRef.current !== state.phase && state.phase === 'finished') {
      soundEngine.play('win');
    }
    prevPhaseRef.current = state.phase;
  }, [state.phase]);

  // Live ticker for freeze / round countdown
  const needsTick =
    state.roundDeadline !== null || state.players.some((p) => p.frozenUntil > nowMs);
  useEffect(() => {
    if (!needsTick) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [needsTick]);

  const placedCount = localTray.filter((c) => c !== null).length;
  const remainingCups = useMemo(
    () => SPEED_CUPS_COLORS.filter((c) => !localTray.includes(c)),
    [localTray]
  );

  const isPlaying = state.phase === 'playing';
  const isExcluded = Boolean(me?.excludedThisRound);
  const freezeRemaining = me && me.frozenUntil > nowMs ? Math.ceil((me.frozenUntil - nowMs) / 1000) : 0;
  const canInteract = isPlaying && Boolean(me) && !isExcluded;
  const canRingBell = canInteract && freezeRemaining === 0 && placedCount === 5;

  const updateTray = (nextTray: Array<SpeedCupsColor | null>) => {
    setLocalTray(nextTray);
    soundEngine.play('marble');
    onAction({ type: 'sync_tray', tray: nextTray });
  };

  const placeColorInSlot = (color: SpeedCupsColor, slotIdx: number) => {
    if (!canInteract) return;
    const next = [...localTray];
    const existingIdx = next.indexOf(color);
    const displacedColor = next[slotIdx];
    if (existingIdx !== -1) {
      next[existingIdx] = displacedColor;
    }
    next[slotIdx] = color;
    setSelectedCup(null);
    updateTray(next);
  };

  const handleDockCupClick = (color: SpeedCupsColor) => {
    if (!canInteract) return;
    const firstEmpty = localTray.indexOf(null);
    if (firstEmpty !== -1) {
      placeColorInSlot(color, firstEmpty);
    } else {
      setSelectedCup((prev) => (prev === color ? null : color));
    }
  };

  const handleSlotClick = (slotIdx: number) => {
    if (!canInteract) return;
    if (selectedCup) {
      placeColorInSlot(selectedCup, slotIdx);
      return;
    }
    if (localTray[slotIdx] !== null) {
      const next = [...localTray];
      next[slotIdx] = null;
      updateTray(next);
    }
  };

  const handleResetTray = () => {
    if (!canInteract) return;
    setSelectedCup(null);
    updateTray(EMPTY_TRAY);
  };

  const handleBuzz = () => {
    if (!canRingBell) return;
    onAction({ type: 'buzz', tray: localTray });
  };

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  };

  const patternTypeLabel =
    state.currentCard.type === 'horizontal'
      ? isAr
        ? '↔️ ترتيب أفقي (يسار ← يمين)'
        : '↔️ Horizontal Row (L → R)'
      : state.currentCard.type === 'vertical'
        ? isAr
          ? '↕️ ترتيب عمودي (أسفل ← أعلى)'
          : '↕️ Vertical Tower (Bottom → Top)'
        : isAr
          ? '🧩 تجميع مرسوم'
          : '🧩 Illustrated Cluster';

  const roundSecondsLeft =
    state.roundDeadline !== null
      ? Math.max(0, Math.ceil((state.roundDeadline - nowMs) / 1000))
      : null;

  const sortedStandings = useMemo(
    () => [...state.players].sort((a, b) => b.score - a.score || a.wrongAttempts - b.wrongAttempts),
    [state.players]
  );

  const exampleHorizontal = SPEED_CUPS_CARDS.find((c) => c.type === 'horizontal')!;
  const exampleVertical = SPEED_CUPS_CARDS.find((c) => c.type === 'vertical')!;
  const exampleCluster = SPEED_CUPS_CARDS.find((c) => c.type === 'cluster')!;

  return (
    <div className="sc-shell">
      {/* Top Toolbar */}
      <header className="sc-toolbar">
        <div className="sc-toolbar-group">
          <span className="sc-pill">
            {state.rules.winCondition === 'fixed_rounds'
              ? isAr
                ? `الجولة ${state.roundNumber} • الهدف ${state.rules.roundCount} بطاقات`
                : `Round ${state.roundNumber} • Goal ${state.rules.roundCount} cards`
              : isAr
                ? `الجولة ${state.roundNumber} • الهدف ${state.rules.targetScore} نقاط`
                : `Round ${state.roundNumber} • Goal ${state.rules.targetScore} pts`}
          </span>

          {roundSecondsLeft !== null && (
            <span className="sc-pill">
              <Clock size={14} />
              <span>{roundSecondsLeft}s</span>
            </span>
          )}
        </div>

        <div className="sc-toolbar-group">
          <button
            type="button"
            className={`sc-btn ${showSymbols ? 'sc-btn-active' : ''}`}
            onClick={() => setShowSymbols((s) => !s)}
            title={isAr ? 'إظهار رموز مساعدة على الأكواب' : 'Show colorblind helper symbols'}
          >
            <Eye size={15} />
            <span>{isAr ? 'رموز' : 'Symbols'}</span>
          </button>

          <button
            type="button"
            className="sc-btn"
            onClick={() => setHistoryOpen((o) => !o)}
          >
            <History size={15} />
            <span>{isAr ? `السجل (${state.history.length})` : `Log (${state.history.length})`}</span>
          </button>

          <button type="button" className="sc-btn" onClick={() => setRulesOpen(true)}>
            <HelpCircle size={15} />
            <span>{isAr ? 'القواعد' : 'Rules'}</span>
          </button>

          <button
            type="button"
            className="sc-btn"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          <button type="button" className="sc-btn" onClick={onReturnToLobby}>
            <LogOut size={15} />
            <span>{isAr ? 'خروج' : 'Lobby'}</span>
          </button>
        </div>
      </header>

      {/* Live Scoreboard Strip */}
      <section className="sc-scoreboard" aria-label={isAr ? 'لوحة النتائج' : 'Scoreboard'}>
        {state.players.map((p) => {
          const pFreeze = p.frozenUntil > nowMs ? Math.ceil((p.frozenUntil - nowMs) / 1000) : 0;
          const isRoundWinner = state.roundWinnerId === p.id;
          return (
            <div
              key={p.id}
              className={`sc-player-chip ${p.id === viewerPlayerId ? 'is-me' : ''} ${
                isRoundWinner ? 'is-winner' : ''
              } ${p.excludedThisRound ? 'is-excluded' : ''}`}
            >
              <span className="sc-player-avatar">{p.avatar}</span>
              <div className="sc-player-info">
                <span className="sc-player-name">{p.name}</span>
                <span className="sc-player-status">
                  {isRoundWinner
                    ? isAr
                      ? '🏆 فائز الجولة!'
                      : '🏆 Round Winner!'
                    : p.excludedThisRound
                      ? isAr
                        ? '❌ مستبعد'
                        : '❌ Excluded'
                      : pFreeze > 0
                        ? isAr
                          ? `❄️ مجمد ${pFreeze}ث`
                          : `❄️ Frozen ${pFreeze}s`
                        : isAr
                          ? 'جاهز'
                          : 'Ready'}
                </span>
              </div>
              <span className="sc-player-score">{p.score}</span>
            </div>
          );
        })}
      </section>

      {/* Main Race Arena */}
      <main className="sc-arena">
        {/* Center Pattern Card */}
        <section className="sc-card-panel">
          <div className="sc-card-header">
            <span className="sc-type-badge">{patternTypeLabel}</span>
            <span style={{ fontSize: '0.84rem', fontWeight: 700, opacity: 0.85 }}>
              {loc(state.currentCard.title)}
            </span>
          </div>

          <div className="sc-card-frame">
            <PatternCardSvg card={state.currentCard} showSymbols={showSymbols} />
          </div>

          {/* Bell Event / Round Status Banner */}
          {state.phase === 'round_reveal' ? (
            <div
              className={`sc-bell-banner ${
                state.revealReason === 'won' ? 'is-correct' : 'is-wrong'
              }`}
            >
              {state.revealReason === 'won'
                ? isAr
                  ? `🔔 ${state.players.find((p) => p.id === state.roundWinnerId)?.name ?? ''} فاز بالبطاقة! الجولة التالية خلال لحظات...`
                  : `🔔 ${state.players.find((p) => p.id === state.roundWinnerId)?.name ?? ''} won the card! Next round shortly...`
                : state.revealReason === 'all_excluded'
                  ? isAr
                    ? '❌ أخطأ الجميع! تعاد البطاقة لنهاية الرزمة...'
                    : '❌ Everyone missed! Card returns to the deck...'
                  : isAr
                    ? '⏱️ انتهى الوقت! تعاد البطاقة لنهاية الرزمة...'
                    : '⏱️ Time expired! Card returns to the deck...'}
            </div>
          ) : state.lastBellEvent ? (
            <div className={`sc-bell-banner ${state.lastBellEvent.correct ? 'is-correct' : 'is-wrong'}`}>
              {state.lastBellEvent.correct
                ? isAr
                  ? `🔔 ${state.lastBellEvent.playerName} ضغط أولاً بترتيب صحيح!`
                  : `🔔 ${state.lastBellEvent.playerName} rang first correctly!`
                : isAr
                  ? `❌ ${state.lastBellEvent.playerName} ضغط بترتيب خاطئ!`
                  : `❌ ${state.lastBellEvent.playerName} rang with a wrong order!`}
            </div>
          ) : (
            <div className="sc-bell-banner is-neutral">
              {isAr
                ? 'رتّب أكوابك الخمسة واضغط الجرس قبل الجميع!'
                : 'Arrange all 5 cups and slam the bell first!'}
            </div>
          )}
        </section>

        {/* Player's Adaptive Cup Workspace */}
        <section className="sc-work-panel">
          <div className="sc-card-header">
            <span style={{ fontSize: '0.88rem', fontWeight: 700 }}>
              {isAr
                ? `منطقة ترتيبك (${placedCount}/5)`
                : `Your Cup Tray (${placedCount}/5)`}
            </span>
            <button
              type="button"
              className="sc-btn"
              onClick={handleResetTray}
              disabled={!canInteract || placedCount === 0}
            >
              <RotateCcw size={14} />
              <span>{isAr ? 'تصفير' : 'Reset'}</span>
            </button>
          </div>

          {/* Adaptive 5-Slot Canvas */}
          <div
            className={`sc-tray-canvas is-${state.currentCard.type}`}
            aria-label={isAr ? 'خانات ترتيب الأكواب' : 'Cup arrangement slots'}
          >
            {state.currentCard.slots.map((slot, idx) => {
              const color = localTray[idx];
              return (
                <button
                  key={idx}
                  type="button"
                  className={`sc-slot-target ${color ? 'is-filled' : ''} ${
                    dragOverSlot === idx ? 'is-drag-over' : ''
                  }`}
                  style={{ left: `${slot.x}%`, top: `${slot.y}%` }}
                  onClick={() => handleSlotClick(idx)}
                  onDragOver={(e) => {
                    if (!canInteract) return;
                    e.preventDefault();
                    setDragOverSlot(idx);
                  }}
                  onDragLeave={() => setDragOverSlot(null)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOverSlot(null);
                    const dropped = e.dataTransfer.getData('text/plain') as SpeedCupsColor;
                    if (SPEED_CUPS_COLORS.includes(dropped)) {
                      placeColorInSlot(dropped, idx);
                    }
                  }}
                  draggable={Boolean(color && canInteract)}
                  onDragStart={(e) => {
                    if (!color || !canInteract) return;
                    e.dataTransfer.setData('text/plain', color);
                  }}
                >
                  <span className="sc-slot-index">{idx + 1}</span>
                  {color && <CupVisual color={color} size={46} showSymbol={showSymbols} />}
                </button>
              );
            })}
          </div>

          {/* Available Cups Dock */}
          <div
            className="sc-dock"
            onDragOver={(e) => {
              if (canInteract) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              const dropped = e.dataTransfer.getData('text/plain') as SpeedCupsColor;
              const existingIdx = localTray.indexOf(dropped);
              if (existingIdx !== -1 && canInteract) {
                const next = [...localTray];
                next[existingIdx] = null;
                updateTray(next);
              }
            }}
          >
            {remainingCups.length === 0 ? (
              <span style={{ fontSize: '0.82rem', opacity: 0.75 }}>
                {isAr ? 'تم وضع جميع الأكواب! اضغط الجرس 🔔' : 'All 5 cups placed! Hit the bell 🔔'}
              </span>
            ) : (
              remainingCups.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`sc-dock-cup ${selectedCup === color ? 'is-selected' : ''}`}
                  draggable={canInteract}
                  onDragStart={(e) => {
                    if (!canInteract) return;
                    e.dataTransfer.setData('text/plain', color);
                  }}
                  onClick={() => handleDockCupClick(color)}
                >
                  <CupVisual color={color} size={46} showSymbol={showSymbols} />
                </button>
              ))
            )}
          </div>

          {/* Tactile Bell Button */}
          <div className="sc-controls-row">
            <button
              type="button"
              id="speed-cups-bell-btn"
              className="sc-bell-btn"
              disabled={!canRingBell}
              onClick={handleBuzz}
            >
              <Bell size={22} />
              <span>
                {isExcluded
                  ? isAr
                    ? 'تم استبعادك هذه الجولة'
                    : 'Excluded This Round'
                  : freezeRemaining > 0
                    ? isAr
                      ? `الجرس مجمد (${freezeRemaining}ث)`
                      : `Bell Frozen (${freezeRemaining}s)`
                    : placedCount < 5
                      ? isAr
                        ? `ضع الأكواب الخمسة (${placedCount}/5)`
                        : `Place All 5 Cups (${placedCount}/5)`
                      : isAr
                        ? 'اضغط الجرس!'
                        : 'RING THE BELL!'}
              </span>
            </button>
          </div>
        </section>
      </main>

      {/* Brief End-of-Round Opponents' Progress Reveal */}
      {state.phase === 'round_reveal' && (
        <section className="sc-reveal-panel" aria-label={isAr ? 'ترتيب اللاعبين في الجولة' : 'Round Boards'}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: '0.88rem' }}>
              {isAr
                ? '👀 ماذا رتب اللاعبون الآخرون؟'
                : '👀 What everyone had arranged:'}
            </strong>
            <span style={{ fontSize: '0.78rem', opacity: 0.75 }}>
              {roundSecondsLeft !== null ? `${roundSecondsLeft}s` : ''}
            </span>
          </div>
          <div className="sc-reveal-grid">
            {state.players.map((p) => {
              const placed = p.currentTray.filter((c) => c !== null).length;
              const left = 5 - placed;
              return (
                <div
                  key={p.id}
                  className={`sc-reveal-card ${state.roundWinnerId === p.id ? 'is-winner' : ''}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
                    <span style={{ fontWeight: 700 }}>
                      {p.avatar} {p.name}
                    </span>
                    <span style={{ opacity: 0.8 }}>
                      {left === 0
                        ? isAr
                          ? 'مكتمل (5/5)'
                          : 'Full (5/5)'
                        : isAr
                          ? `متبقي ${left}`
                          : `${left} left`}
                    </span>
                  </div>
                  <div className="sc-reveal-cups">
                    {p.currentTray.map((c, i) => (
                      <div key={i} className="sc-mini-slot">
                        {c && <CupVisual color={c} size={22} showSymbol={showSymbols} />}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Round History Drawer */}
      {historyOpen && (
        <div className="sc-modal-backdrop" onClick={() => setHistoryOpen(false)}>
          <div className="sc-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>{isAr ? 'سجل الجولات' : 'Round History'}</h3>
              <button type="button" className="sc-btn" onClick={() => setHistoryOpen(false)}>
                <X size={16} />
              </button>
            </div>
            {state.history.length === 0 ? (
              <p style={{ opacity: 0.75 }}>{isAr ? 'لا توجد جولات منتهية بعد.' : 'No completed rounds yet.'}</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {state.history.map((h) => (
                  <div
                    key={`${h.roundNumber}-${h.cardId}`}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'rgba(0,0,0,0.18)',
                      fontSize: '0.84rem',
                    }}
                  >
                    <span>
                      #{h.roundNumber} — {loc(h.cardTitle)}
                    </span>
                    <span style={{ fontWeight: 700 }}>
                      {h.winnerName
                        ? `🏆 ${h.winnerName}`
                        : h.reason === 'timeout'
                          ? isAr
                            ? '⏱️ انتهى الوقت'
                            : '⏱️ Timeout'
                          : isAr
                            ? '❌ أخطأ الجميع'
                            : '❌ All missed'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Rules & Visual Examples Modal */}
      {rulesOpen && (
        <div className="sc-modal-backdrop" onClick={() => setRulesOpen(false)}>
          <div className="sc-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0 }}>{isAr ? 'قواعد سبيد كبس وأمثلة الأنماط' : 'Speed Cups Rules & Examples'}</h3>
              <button type="button" className="sc-btn" onClick={() => setRulesOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: '0.88rem', lineHeight: 1.6 }}>
              {isAr
                ? 'رتّب أكوابك الخمسة (الأحمر، الأزرق، الأصفر، الأخضر، الأسود) بالسحب والإفلات أو الضغط السريع لتطابق بطاقة الجولة، ثم اضغط الجرس أولاً!'
                : 'Arrange your 5 cups (Red, Blue, Yellow, Green, Black) via drag & drop or rapid tap to match the card, then ring the bell first!'}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              <div style={{ textAlign: 'center', fontSize: '0.78rem' }}>
                <div className="sc-card-frame" style={{ maxWidth: 140, margin: '0 auto 6px' }}>
                  <PatternCardSvg card={exampleHorizontal} showSymbols={showSymbols} />
                </div>
                <strong>{isAr ? 'أفقي (يسار ← يمين)' : 'Horizontal (L → R)'}</strong>
              </div>
              <div style={{ textAlign: 'center', fontSize: '0.78rem' }}>
                <div className="sc-card-frame" style={{ maxWidth: 140, margin: '0 auto 6px' }}>
                  <PatternCardSvg card={exampleVertical} showSymbols={showSymbols} />
                </div>
                <strong>{isAr ? 'عمودي (أسفل ← أعلى)' : 'Vertical (Bottom → Top)'}</strong>
              </div>
              <div style={{ textAlign: 'center', fontSize: '0.78rem' }}>
                <div className="sc-card-frame" style={{ maxWidth: 140, margin: '0 auto 6px' }}>
                  <PatternCardSvg card={exampleCluster} showSymbols={showSymbols} />
                </div>
                <strong>{isAr ? 'تجميع مرسوم' : 'Cluster'}</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Match Finished Modal */}
      {state.phase === 'finished' && (
        <div className="sc-modal-backdrop">
          <div className="sc-modal">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Trophy size={26} color="#fbbf24" />
              <h2 style={{ margin: 0 }}>{isAr ? 'انتهت المباراة!' : 'Match Finished!'}</h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sortedStandings.map((p, idx) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: state.winnerPlayerIds.includes(p.id)
                      ? 'rgba(34, 197, 94, 0.16)'
                      : 'rgba(0,0,0,0.18)',
                    border: state.winnerPlayerIds.includes(p.id)
                      ? '1px solid rgba(34, 197, 94, 0.45)'
                      : '1px solid transparent',
                  }}
                >
                  <span>
                    #{idx + 1} {p.avatar} <strong>{p.name}</strong>
                  </span>
                  <span>
                    <strong>{p.score}</strong> {isAr ? 'بطاقات' : 'cards'} •{' '}
                    <span style={{ opacity: 0.75 }}>
                      {p.wrongAttempts} {isAr ? 'أخطاء' : 'misses'}
                    </span>
                  </span>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button type="button" className="sc-btn" onClick={onReturnToLobby}>
                {isAr ? 'العودة للغرفة' : 'Return to Lobby'}
              </button>
              <button type="button" className="sc-btn sc-btn-active" onClick={onPlayAgain}>
                {isAr ? 'لعب مجدداً' : 'Play Again'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
