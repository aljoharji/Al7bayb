import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  FlipVertical2,
  LogOut,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  NUMBER_RACE_GRID_COLS,
  NUMBER_RACE_TOTAL_CELLS,
  type ChatMessage,
  type NumberRaceAction,
  type NumberRaceMaxPreset,
  type NumberRacePlayer,
  type NumberRaceState,
  type QuickReaction,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import '../../styles/number-race.css';

export interface NumberRaceGameProps {
  mode: 'online' | 'local';
  state: NumberRaceState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: NumberRaceAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

/** Dedicated Web Audio synthesizer for pen scratches, paper ticks, row chimes & swaps */
function usePenAudio() {
  const ctxRef = useRef<AudioContext | null>(null);

  const getCtx = useCallback((): AudioContext | null => {
    if (soundEngine.isMuted() || typeof window === 'undefined') return null;
    if (!ctxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      ctxRef.current = new AudioCtx();
    }
    if (ctxRef.current.state === 'suspended') {
      ctxRef.current.resume().catch(() => {});
    }
    return ctxRef.current;
  }, []);

  const playPenScratch = useCallback(() => {
    const ctx = getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp felt-tip pen stroke noise burst
    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.Q.setValueAtTime(2.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }, [getCtx]);

  const playTick = useCallback(
    (high = false) => {
      const ctx = getCtx();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(high ? 880 : 520, now);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    },
    [getCtx]
  );

  return { playPenScratch, playTick };
}

export const NumberRaceGame: React.FC<NumberRaceGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  isHost,
  onAction,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const { playPenScratch, playTick } = usePenAudio();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [swapToast, setSwapToast] = useState<string | null>(null);
  const [wrongFlashNum, setWrongFlashNum] = useState<number | null>(null);
  const [rowFlashKey, setRowFlashKey] = useState<string | null>(null);

  // Local split-screen helpers: flipTopGrid rotates the top player's grid 180deg for face-to-face play
  // swapSides flips which player sits at top vs bottom
  const [flipTopGrid, setFlipTopGrid] = useState(false);
  const [swapSides, setSwapSides] = useState(false);

  // Settings draft
  const [draftPreset, setDraftPreset] = useState<NumberRaceMaxPreset>(state.rules.maxNumberPreset);
  const [draftCustomMax, setDraftCustomMax] = useState<number>(state.rules.customMaxNumber);
  const [draftRotate, setDraftRotate] = useState<boolean>(state.rules.rotateNumbers);
  const [draftReshuffle, setDraftReshuffle] = useState<boolean>(state.rules.reshuffleEachTurn);
  const [draftFreeze, setDraftFreeze] = useState<boolean>(state.rules.wrongTapFreeze);

  useEffect(() => {
    if (settingsOpen) {
      setDraftPreset(state.rules.maxNumberPreset);
      setDraftCustomMax(state.rules.customMaxNumber);
      setDraftRotate(state.rules.rotateNumbers);
      setDraftReshuffle(state.rules.reshuffleEachTurn);
      setDraftFreeze(state.rules.wrongTapFreeze);
    }
  }, [settingsOpen, state.rules]);

  // Timer tick for 3-2-1 countdown & wrong-tap freeze
  const needsTimer =
    state.phase === 'countdown' || state.players.some((p) => p.frozenUntil > nowMs);

  useEffect(() => {
    if (!needsTimer) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => clearInterval(id);
  }, [needsTimer]);

  // Countdown tick sounds + auto-begin race when countdown reaches 0
  const lastCountdownSecRef = useRef<number | null>(null);
  const beginSentRef = useRef<boolean>(false);

  useEffect(() => {
    if (state.phase !== 'countdown' || state.raceStartsAt === null) {
      lastCountdownSecRef.current = null;
      beginSentRef.current = false;
      return;
    }

    const remainingMs = state.raceStartsAt - nowMs;
    const sec = Math.max(0, Math.ceil(remainingMs / 1000));
    if (sec > 0 && sec !== lastCountdownSecRef.current) {
      lastCountdownSecRef.current = sec;
      playTick(false);
    }

    if (remainingMs <= 0 && !beginSentRef.current) {
      beginSentRef.current = true;
      playTick(true);
      onAction({ type: 'begin_race', now: Date.now() });
    }
  }, [state.phase, state.raceStartsAt, nowMs, onAction, playTick]);

  // Show swap toast when turnNumber increases
  const prevTurnRef = useRef<number>(state.turnNumber);
  useEffect(() => {
    if (state.turnNumber > prevTurnRef.current && state.lastSwap) {
      prevTurnRef.current = state.turnNumber;
      soundEngine.play('safe');
      const msg = state.lastSwap.yielded
        ? isAr
          ? 'تبديل الدور!'
          : 'Roles Swapped!'
        : isAr
          ? `تم العثور على ${state.lastSwap.number}! تبديل الدور!`
          : `Found ${state.lastSwap.number}! Switch Roles!`;
      setSwapToast(msg);
      const t = setTimeout(() => setSwapToast(null), 1700);
      return () => clearTimeout(t);
    }
    prevTurnRef.current = state.turnNumber;
  }, [state.turnNumber, state.lastSwap, isAr]);

  // Row completion & win sounds
  const prevXCountsRef = useRef<number[]>(state.players.map((p) => p.xCount));
  useEffect(() => {
    state.players.forEach((p, idx) => {
      const prev = prevXCountsRef.current[idx] ?? 0;
      if (p.xCount > prev) {
        if (p.xCount >= NUMBER_RACE_TOTAL_CELLS) {
          soundEngine.play('win');
        } else if (p.xCount % NUMBER_RACE_GRID_COLS === 0) {
          const completedRow = Math.floor((p.xCount - 1) / NUMBER_RACE_GRID_COLS);
          setRowFlashKey(`${p.seatIndex}-${completedRow}`);
          soundEngine.play('safe');
          setTimeout(() => setRowFlashKey(null), 700);
        }
      }
    });
    prevXCountsRef.current = state.players.map((p) => p.xCount);
  }, [state.players]);

  const viewerPlayer = useMemo(
    () => state.players.find((p) => p.id === viewerPlayerId) ?? state.players[0],
    [state.players, viewerPlayerId]
  );

  const seeker = state.players[state.seekerSeat];
  const filler = state.players[state.fillerSeat];
  const winner = state.winnerSeats.length > 0 ? state.players[state.winnerSeats[0]] : null;

  const canControlSettings = mode === 'local' || isHost;
  const countdownSec =
    state.phase === 'countdown' && state.raceStartsAt !== null
      ? Math.max(1, Math.ceil((state.raceStartsAt - nowMs) / 1000))
      : null;

  const boardColsClass =
    state.maxNumber <= 25 ? 'cols-5' : state.maxNumber <= 49 ? 'cols-7' : 'cols-10';

  const isSeekerFrozen = seeker ? seeker.frozenUntil > nowMs : false;
  const seekerFreezeSec = seeker
    ? Math.max(0, (seeker.frozenUntil - nowMs) / 1000).toFixed(1)
    : '0.0';

  const handleToggleMute = () => {
    setMuted(soundEngine.toggleMute());
  };

  const handleBoardNumberClick = (num: number) => {
    if (state.crossedNumbers[num] !== undefined) return;

    if (state.phase === 'picking') {
      // Only filler can pick target
      if (mode === 'online' && viewerPlayer.seatIndex !== state.fillerSeat) return;
      playPenScratch();
      onAction({
        type: 'pick_target',
        number: num,
        playerId: filler.id,
        now: Date.now(),
      });
      return;
    }

    if (state.phase === 'racing') {
      if (mode === 'online' && viewerPlayer.seatIndex !== state.seekerSeat) return;
      if (isSeekerFrozen) return;

      if (num === state.currentTarget) {
        playPenScratch();
      } else {
        soundEngine.play('burn');
        setWrongFlashNum(num);
        setTimeout(() => setWrongFlashNum(null), 450);
      }

      onAction({
        type: 'tap_number',
        number: num,
        playerId: seeker.id,
        now: Date.now(),
      });
    }
  };

  const handleMarkX = (player: NumberRacePlayer, cellIndex: number) => {
    if (state.phase !== 'racing') return;
    if (player.seatIndex !== state.fillerSeat) return;
    if (mode === 'online' && viewerPlayer.id !== player.id) return;
    if (cellIndex !== player.xCount) return;

    playPenScratch();
    onAction({
      type: 'mark_x',
      cellIndex,
      playerId: player.id,
      now: Date.now(),
    });
  };

  const handleSaveSettings = () => {
    onAction({
      type: 'update_settings',
      rules: {
        maxNumberPreset: draftPreset,
        customMaxNumber: Math.max(10, Math.min(150, draftCustomMax)),
        rotateNumbers: draftRotate,
        reshuffleEachTurn: draftReshuffle,
        wrongTapFreeze: draftFreeze,
      },
    });
    setSettingsOpen(false);
  };

  const renderXGridCard = (player: NumberRacePlayer, flipped: boolean) => {
    const isFiller = player.seatIndex === state.fillerSeat;
    const isSeeker = player.seatIndex === state.seekerSeat;
    const canTapGrid =
      state.phase === 'racing' &&
      isFiller &&
      (mode === 'local' || viewerPlayer.id === player.id);

    const roleLabel = isFiller
      ? isAr
        ? 'يمْلأ (X)'
        : 'Filling X'
      : isAr
        ? 'يبحث عن الرقم'
        : 'Searching';

    return (
      <section
        key={player.id}
        className={`nr-paper-sheet nr-xgrid-card ${flipped ? 'flipped' : ''} ${
          isFiller ? 'is-filler' : 'is-seeker'
        }`}
        style={{ '--player-ink': player.color } as React.CSSProperties}
      >
        <div className="nr-xgrid-header">
          <div className="nr-player-tag">
            <span className="nr-ink-dot" />
            <span>{player.avatar}</span>
            <span>{player.name}</span>
            <span
              className="nr-role-badge"
              style={{ background: isFiller ? player.color : '#647084' }}
            >
              {roleLabel}
            </span>
          </div>
          <div className="nr-progress-text">
            {player.xCount} / {NUMBER_RACE_TOTAL_CELLS} X
          </div>
        </div>

        <div className="nr-xgrid" role="grid" aria-label={`${player.name} X grid`}>
          {Array.from({ length: NUMBER_RACE_TOTAL_CELLS }, (_, idx) => {
            const isMarked = idx < player.xCount;
            const isNext = canTapGrid && idx === player.xCount;
            const rowIndex = Math.floor(idx / NUMBER_RACE_GRID_COLS);
            const isRowFlash = rowFlashKey === `${player.seatIndex}-${rowIndex}`;

            return (
              <button
                key={idx}
                type="button"
                disabled={!isNext}
                onClick={() => handleMarkX(player, idx)}
                className={`nr-xcell ${isMarked ? 'is-marked' : ''} ${
                  isNext ? 'is-next' : ''
                } ${isRowFlash ? 'is-row-flash' : ''}`}
                aria-label={`Cell ${idx + 1}`}
              >
                {isMarked && (
                  <svg viewBox="0 0 24 24" className="nr-x-svg" aria-hidden="true">
                    <path d="M5 5L19 19M19 5L5 19" />
                  </svg>
                )}
              </button>
            );
          })}
        </div>
      </section>
    );
  };

  // Order of player cards on screen
  const [topPlayer, bottomPlayer] = useMemo(() => {
    if (mode === 'online') {
      const opp = state.players.find((p) => p.id !== viewerPlayer.id) ?? state.players[1];
      return [opp, viewerPlayer];
    }
    return swapSides
      ? [state.players[1], state.players[0]]
      : [state.players[0], state.players[1]];
  }, [mode, state.players, viewerPlayer, swapSides]);

  const showOpponentPickWait =
    state.phase === 'picking' && mode === 'online' && viewerPlayer.seatIndex !== state.fillerSeat;

  return (
    <div className="nr-shell" dir={isAr ? 'rtl' : 'ltr'}>
      {swapToast && (
        <div className="nr-swap-toast" role="status">
          <Sparkles size={18} />
          <span>{swapToast}</span>
        </div>
      )}

      {/* Toolbar */}
      <header className="nr-toolbar">
        <div className="nr-toolbar-group">
          <button type="button" className="nr-btn" onClick={onReturnToLobby}>
            <LogOut size={16} />
            <span>{isAr ? 'الغرفة' : 'Lobby'}</span>
          </button>

          <button
            type="button"
            className="nr-btn"
            onClick={handleToggleMute}
            title={isAr ? 'الصوت' : 'Sound'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          {canControlSettings && state.phase !== 'finished' && (
            <button
              type="button"
              className="nr-btn"
              onClick={() => onAction({ type: 'toggle_pause' })}
            >
              {state.phase === 'paused' ? <Play size={16} /> : <Pause size={16} />}
              <span>{state.phase === 'paused' ? (isAr ? 'استمرار' : 'Resume') : isAr ? 'إيقاف' : 'Pause'}</span>
            </button>
          )}
        </div>

        <div className="nr-toolbar-group">
          {/* Quick Swap Button */}
          {mode === 'local' && (
            <>
              <button
                type="button"
                className={`nr-btn ${flipTopGrid ? 'nr-btn-accent' : ''}`}
                onClick={() => setFlipTopGrid((v) => !v)}
                title={isAr ? 'عكس شبكة اللاعب العلوي (وجهاً لوجه)' : 'Flip top grid 180°'}
              >
                <FlipVertical2 size={16} />
                <span>{isAr ? 'عكس الأعلى' : 'Flip Top'}</span>
              </button>
              <button
                type="button"
                className="nr-btn"
                onClick={() => setSwapSides((v) => !v)}
                title={isAr ? 'تبديل أماكن اللاعبين' : 'Swap screen sides'}
              >
                <ArrowLeftRight size={16} />
                <span>{isAr ? 'تبديل السريع' : 'Quick Swap'}</span>
              </button>
            </>
          )}

          {state.phase === 'racing' &&
            (mode === 'local' || viewerPlayer.seatIndex === state.seekerSeat) && (
              <button
                type="button"
                className="nr-btn nr-btn-accent"
                onClick={() =>
                  onAction({ type: 'yield_turn', playerId: seeker.id })
                }
              >
                <ArrowLeftRight size={16} />
                <span>{isAr ? 'تبديل الدور' : 'Swap Turn'}</span>
              </button>
            )}

          {canControlSettings && (
            <button
              type="button"
              className="nr-btn"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings size={16} />
              <span>{isAr ? 'الإعدادات' : 'Settings'}</span>
            </button>
          )}

          {canControlSettings && (
            <button
              type="button"
              className="nr-btn nr-btn-primary"
              onClick={() => onAction({ type: 'new_match' })}
            >
              <RotateCcw size={16} />
              <span>{isAr ? 'جديد' : 'New'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Top Target Indicator */}
      <div className="nr-target-banner">
        <div className="nr-role-badge" style={{ background: seeker.color }}>
          <span>{seeker.avatar}</span>
          <span>
            {isAr ? `الباحث: ${seeker.name}` : `Seeker: ${seeker.name}`}
          </span>
        </div>

        <div className="nr-target-pill">
          {state.phase === 'picking' ? (
            <span>
              {isAr
                ? `${filler.name} يختار الرقم...`
                : `${filler.name} is picking...`}
            </span>
          ) : (
            <>
              <span>{isAr ? 'ابحث عن:' : 'Find:'}</span>
              <span className="nr-target-number" style={{ color: seeker.color }}>
                {state.currentTarget ?? '—'}
              </span>
            </>
          )}
        </div>

        <div className="nr-role-badge" style={{ background: filler.color }}>
          <span>{filler.avatar}</span>
          <span>
            {isAr ? `الـ X: ${filler.name}` : `X-Grid: ${filler.name}`}
          </span>
        </div>
      </div>

      {/* Main Arena */}
      <main className="nr-arena">
        {/* Top Player X-Grid */}
        {renderXGridCard(topPlayer, mode === 'local' && flipTopGrid)}

        {/* Middle Scattered Number Board */}
        <section
          className={`nr-paper-sheet nr-board-card ${
            isSeekerFrozen ? 'is-frozen' : ''
          }`}
        >
          <div className="nr-xgrid-header">
            <span style={{ fontWeight: 800, fontSize: '0.88rem', color: '#647084' }}>
              {state.phase === 'picking'
                ? isAr
                  ? `يا ${filler.name}، اضغط على أي رقم في اللوحة ليبحث عنه ${seeker.name}`
                  : `${filler.name}, tap any number on the board for ${seeker.name} to find`
                : isAr
                  ? `لوحة الأرقام (1 – ${state.maxNumber}) • الدور #${state.turnNumber}`
                  : `Number Board (1–${state.maxNumber}) • Turn #${state.turnNumber}`}
            </span>

            {isSeekerFrozen && (
              <span
                style={{
                  color: '#b91c1c',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                }}
              >
                {isAr ? `تجميد ${seekerFreezeSec}ث` : `Frozen ${seekerFreezeSec}s`}
              </span>
            )}
          </div>

          <div className={`nr-number-grid ${boardColsClass}`}>
            {state.numberBoard.map((cell) => {
              const crossedSeat = state.crossedNumbers[cell.value];
              const isCrossed = crossedSeat !== undefined;
              const crossedColor =
                crossedSeat !== undefined
                  ? state.players[crossedSeat]?.color ?? '#1e2430'
                  : undefined;

              const isClickable =
                !isCrossed &&
                ((state.phase === 'picking' &&
                  (mode === 'local' || viewerPlayer.seatIndex === state.fillerSeat)) ||
                  (state.phase === 'racing' &&
                    !isSeekerFrozen &&
                    (mode === 'local' || viewerPlayer.seatIndex === state.seekerSeat)));

              return (
                <button
                  key={cell.value}
                  type="button"
                  disabled={!isClickable}
                  onClick={() => handleBoardNumberClick(cell.value)}
                  className={`nr-num-cell ${isCrossed ? 'is-crossed' : ''} ${
                    wrongFlashNum === cell.value ? 'is-wrong-flash' : ''
                  }`}
                >
                  <span
                    style={{
                      display: 'inline-block',
                      transform: `rotate(${cell.rotation}deg)`,
                    }}
                  >
                    {cell.value}
                  </span>

                  {isCrossed && (
                    <span className="nr-num-slash" aria-hidden="true">
                      <svg width="80%" height="80%" viewBox="0 0 24 24">
                        <path
                          d="M4 20L20 4"
                          stroke={crossedColor}
                          strokeWidth="3.2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 3-2-1 Countdown Overlay */}
          {state.phase === 'countdown' && countdownSec !== null && (
            <div className="nr-board-overlay">
              <div style={{ fontWeight: 800, fontSize: '1.1rem' }}>
                {isAr ? 'استعدوا للسباق!' : 'Get ready to race!'}
              </div>
              <div key={countdownSec} className="nr-countdown-digit">
                {countdownSec}
              </div>
            </div>
          )}

          {/* Online Seeker Waiting Overlay while Opponent Picks */}
          {showOpponentPickWait && (
            <div className="nr-board-overlay">
              <div style={{ fontWeight: 800, fontSize: '1.15rem' }}>
                {isAr
                  ? `بانتظار ${filler.name} يختار لك الرقم...`
                  : `Waiting for ${filler.name} to pick your number...`}
              </div>
            </div>
          )}

          {/* Paused Overlay */}
          {state.phase === 'paused' && (
            <div className="nr-board-overlay">
              <div style={{ fontWeight: 900, fontSize: '1.5rem' }}>
                {isAr ? 'اللعبة متوقفة مؤقتاً' : 'Game Paused'}
              </div>
              {canControlSettings && (
                <button
                  type="button"
                  className="nr-btn nr-btn-primary"
                  onClick={() => onAction({ type: 'toggle_pause' })}
                >
                  <Play size={16} />
                  <span>{isAr ? 'استمرار' : 'Resume'}</span>
                </button>
              )}
            </div>
          )}

          {/* Winner Overlay */}
          {state.phase === 'finished' && winner && (
            <div className="nr-board-overlay">
              <Trophy size={44} color={winner.color} />
              <div style={{ fontWeight: 900, fontSize: '1.6rem', color: winner.color }}>
                {isAr ? `فاز ${winner.name}!` : `${winner.name} Wins!`}
              </div>
              <div style={{ fontWeight: 700, color: '#647084' }}>
                {isAr
                  ? `أكمل ${NUMBER_RACE_TOTAL_CELLS} علامة (X) قبل خصمه`
                  : `Completed all ${NUMBER_RACE_TOTAL_CELLS} X marks first`}
              </div>
              <div className="nr-toolbar-group" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="nr-btn nr-btn-primary"
                  onClick={onPlayAgain}
                >
                  <RotateCcw size={16} />
                  <span>{isAr ? 'العب مجدداً' : 'Play Again'}</span>
                </button>
                <button type="button" className="nr-btn" onClick={onReturnToLobby}>
                  <LogOut size={16} />
                  <span>{isAr ? 'الغرفة' : 'Lobby'}</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Bottom Player X-Grid */}
        {renderXGridCard(bottomPlayer, false)}
      </main>

      {/* Settings Modal */}
      {settingsOpen && (
        <div className="nr-modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div className="nr-modal" onClick={(e) => e.stopPropagation()}>
            <div className="nr-xgrid-header">
              <h3 style={{ margin: 0, fontWeight: 900 }}>
                {isAr ? 'إعدادات سباق الملاحظة' : 'Number Race Settings'}
              </h3>
              <button
                type="button"
                className="nr-btn"
                onClick={() => setSettingsOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="nr-field">
              <span style={{ fontWeight: 800, fontSize: '0.9rem' }}>
                {isAr ? 'نطاق الأرقام' : 'Number Range'}
              </span>
              <div className="nr-chip-group">
                {(['25', '50', '100', 'custom'] as NumberRaceMaxPreset[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`nr-chip ${draftPreset === p ? 'active' : ''}`}
                    onClick={() => setDraftPreset(p)}
                  >
                    {p === 'custom' ? (isAr ? 'مخصص' : 'Custom') : `1–${p}`}
                  </button>
                ))}
              </div>
            </div>

            {draftPreset === 'custom' && (
              <div className="nr-field">
                <label style={{ fontWeight: 800, fontSize: '0.88rem' }}>
                  {isAr ? 'الحد الأقصى (10 – 150)' : 'Custom Max (10 – 150)'}
                </label>
                <input
                  type="number"
                  min={10}
                  max={150}
                  value={draftCustomMax}
                  onChange={(e) => setDraftCustomMax(Number(e.target.value))}
                  className="nr-input"
                />
              </div>
            )}

            <label className="nr-field-row">
              <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                {isAr ? 'تدوير الأرقام عشوائياً (90°/180°)' : 'Rotate Numbers (90°/180°)'}
              </span>
              <input
                type="checkbox"
                checked={draftRotate}
                onChange={(e) => setDraftRotate(e.target.checked)}
              />
            </label>

            <label className="nr-field-row">
              <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                {isAr ? 'إعادة خلط اللوحة كل دور' : 'Reshuffle Board Every Turn'}
              </span>
              <input
                type="checkbox"
                checked={draftReshuffle}
                onChange={(e) => setDraftReshuffle(e.target.checked)}
              />
            </label>

            <label className="nr-field-row">
              <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                {isAr ? 'تجميد 0.8 ثانية عند الخطأ' : '0.8s Freeze on Wrong Tap'}
              </span>
              <input
                type="checkbox"
                checked={draftFreeze}
                onChange={(e) => setDraftFreeze(e.target.checked)}
              />
            </label>

            <div className="nr-toolbar-group" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="nr-btn"
                onClick={() => setSettingsOpen(false)}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="nr-btn nr-btn-primary"
                onClick={handleSaveSettings}
              >
                {isAr ? 'حفظ وبدء جديد' : 'Save & Restart'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
