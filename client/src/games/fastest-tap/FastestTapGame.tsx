import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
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
  PLAYER_COLOR_PALETTE,
  type ChatMessage,
  type FastestTapAction,
  type FastestTapGridSize,
  type FastestTapNumberPool,
  type FastestTapPenalty,
  type FastestTapPlayer,
  type FastestTapState,
  type FastestTapWinCondition,
  type QuickReaction,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import '../../styles/fastest-tap.css';

export interface FastestTapGameProps {
  mode: 'online' | 'local';
  state: FastestTapState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: FastestTapAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

export const FastestTapGame: React.FC<FastestTapGameProps> = ({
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

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [roundFlash, setRoundFlash] = useState(false);

  // Local draft for settings modal
  const [draftGrid, setDraftGrid] = useState<FastestTapGridSize>(state.rules.gridSize);
  const [draftPool, setDraftPool] = useState<FastestTapNumberPool>(state.rules.numberPool);
  const [draftWinCond, setDraftWinCond] = useState<FastestTapWinCondition>(state.rules.winCondition);
  const [draftTargetScore, setDraftTargetScore] = useState<number>(state.rules.targetScore);
  const [draftPenalty, setDraftPenalty] = useState<FastestTapPenalty>(state.rules.wrongTapPenalty);

  // Sync draft when modal opens
  useEffect(() => {
    if (settingsOpen) {
      setDraftGrid(state.rules.gridSize);
      setDraftPool(state.rules.numberPool);
      setDraftWinCond(state.rules.winCondition);
      setDraftTargetScore(state.rules.targetScore);
      setDraftPenalty(state.rules.wrongTapPenalty);
    }
  }, [settingsOpen, state.rules]);

  // Tick timer while any player is frozen so countdown updates smoothly
  const hasFrozenPlayer = state.players.some((p) => p.frozenUntil > nowMs);
  useEffect(() => {
    if (!hasFrozenPlayer) return;
    const id = setInterval(() => {
      setNowMs(Date.now());
    }, 100);
    return () => clearInterval(id);
  }, [hasFrozenPlayer]);

  // Brief celebratory flash when a round is won
  useEffect(() => {
    if (!state.lastRoundWinner) return;
    setRoundFlash(true);
    const id = setTimeout(() => setRoundFlash(false), 380);
    return () => clearTimeout(id);
  }, [state.lastRoundWinner?.roundNumber, state.lastRoundWinner?.seatIndex]);

  const canControl = mode === 'local' || isHost;

  const handleToggleMute = () => {
    setMuted(soundEngine.toggleMute());
  };

  const handleCellTap = (player: FastestTapPlayer, num: number) => {
    if (state.phase !== 'playing') return;
    const currentNow = Date.now();
    setNowMs(currentNow);
    if (currentNow < player.frozenUntil) return;
    if (state.foundBy[num] !== undefined) return;

    onAction({
      type: 'tap_number',
      number: num,
      playerId: player.id,
      now: currentNow,
    });
  };

  const handleSaveSettings = () => {
    onAction({
      type: 'update_settings',
      rules: {
        gridSize: draftGrid,
        numberPool: draftPool,
        winCondition: draftWinCond,
        targetScore: draftTargetScore,
        wrongTapPenalty: draftPenalty,
      },
    });
    setSettingsOpen(false);
  };

  const rankedPlayers = useMemo(() => {
    return [...state.players].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.wrongTaps - b.wrongTaps;
    });
  }, [state.players]);

  const viewerPlayer =
    state.players.find((p) => p.id === viewerPlayerId) ?? state.players[0];

  const renderPlayerBoard = (player: FastestTapPlayer, rotated180: boolean) => {
    const isFrozen = nowMs < player.frozenUntil;
    const frozenSec = Math.max(0.1, (player.frozenUntil - nowMs) / 1000).toFixed(1);

    return (
      <section
        key={player.id}
        className={`ft-quadrant ${rotated180 ? 'rotated-180' : ''} ${isFrozen ? 'is-frozen' : ''}`}
        style={{ '--player-color': player.color } as React.CSSProperties}
        aria-label={player.name}
      >
        <div className="ft-quadrant-header">
          <div className="ft-player-badge">
            <span className="ft-color-dot" />
            <span>{player.avatar}</span>
            <span>{player.name}</span>
          </div>
          <div className="ft-score-pill">
            {player.score}
            {state.rules.winCondition === 'target_score' ? ` / ${state.rules.targetScore}` : ''}
          </div>
        </div>

        <div className={`ft-grid ${state.gridRows === 5 ? 'grid-5x5' : 'grid-4x4'}`}>
          {player.board.map((num) => {
            const winnerSeat = state.foundBy[num];
            const isFound = winnerSeat !== undefined;
            const wonByMe = winnerSeat === player.seatIndex;
            const wonByOther = isFound && !wonByMe;

            return (
              <button
                key={num}
                type="button"
                disabled={isFound || isFrozen || state.phase !== 'playing'}
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleCellTap(player, num);
                }}
                className={`ft-cell ${wonByMe ? 'won-by-me' : ''} ${wonByOther ? 'won-by-other' : ''}`}
              >
                {num}
                {wonByMe && (
                  <span className="ft-cell-mark" aria-hidden="true">
                    ✓
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {isFrozen && (
          <div className="ft-frozen-overlay">
            <span>❄️ {isAr ? 'مجمّد' : 'Frozen'}</span>
            <span>{frozenSec}s</span>
          </div>
        )}
      </section>
    );
  };

  // Order players for 2P and 4P local layouts
  // 2P: Top = seat 1 (rotated 180), Bottom = seat 0 (upright)
  // 4P: Top row = seat 1, seat 2 (rotated 180), Bottom row = seat 0, seat 3 (upright)
  const localLayoutSlots = useMemo(() => {
    if (state.players.length <= 2) {
      const p0 = state.players[0];
      const p1 = state.players[1];
      return [
        ...(p1 ? [{ player: p1, rotated180: true }] : []),
        ...(p0 ? [{ player: p0, rotated180: false }] : []),
      ];
    }
    const [p0, p1, p2, p3] = state.players;
    return [
      ...(p1 ? [{ player: p1, rotated180: true }] : []),
      ...(p2 ? [{ player: p2, rotated180: true }] : []),
      ...(p0 ? [{ player: p0, rotated180: false }] : []),
      ...(p3 ? [{ player: p3, rotated180: false }] : []),
    ];
  }, [state.players]);

  const lastWinnerPlayer =
    state.lastRoundWinner !== null
      ? state.players.find((p) => p.seatIndex === state.lastRoundWinner?.seatIndex)
      : null;

  return (
    <div className="fastest-tap-shell">
      {/* Toolbar */}
      <header className="fastest-tap-toolbar">
        <div className="fastest-tap-toolbar-group">
          <strong style={{ fontSize: '0.98rem' }}>
            ⚡ {isAr ? 'أسرع لمسة' : 'Fastest Tap'}
          </strong>
          <span style={{ opacity: 0.72, fontSize: '0.82rem' }}>
            {isAr
              ? `الجولة ${state.roundNumber} / ${state.totalRounds}`
              : `Round ${state.roundNumber} / ${state.totalRounds}`}
          </span>
        </div>

        <div className="fastest-tap-toolbar-group">
          {canControl && state.phase !== 'finished' && (
            <button
              type="button"
              className="ft-btn"
              onClick={() => onAction({ type: 'toggle_pause' })}
            >
              {state.phase === 'paused' ? <Play size={15} /> : <Pause size={15} />}
              <span>
                {state.phase === 'paused'
                  ? isAr
                    ? 'استئناف'
                    : 'Resume'
                  : isAr
                    ? 'إيقاف مؤقت'
                    : 'Pause'}
              </span>
            </button>
          )}

          {canControl && (
            <>
              <button
                type="button"
                className="ft-btn"
                onClick={() => onAction({ type: 'reset_scores' })}
                title={isAr ? 'إعادة ضبط النتائج' : 'Reset Scores'}
              >
                <RotateCcw size={15} />
                <span>{isAr ? 'إعادة الضبط' : 'Reset'}</span>
              </button>
              <button
                type="button"
                className="ft-btn ft-btn-primary"
                onClick={() => onAction({ type: 'new_match' })}
              >
                <Sparkles size={15} />
                <span>{isAr ? 'مباراة جديدة' : 'New Match'}</span>
              </button>
              <button
                type="button"
                className="ft-btn"
                onClick={() => setSettingsOpen(true)}
                aria-label={isAr ? 'الإعدادات' : 'Settings'}
              >
                <Settings size={15} />
                <span>{isAr ? 'الإعدادات' : 'Settings'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            className="ft-btn"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          <button type="button" className="ft-btn" onClick={onReturnToLobby}>
            <LogOut size={15} />
            <span>{isAr ? 'خروج' : 'Lobby'}</span>
          </button>
        </div>
      </header>

      {/* Main Play Area */}
      {mode === 'local' ? (
        <main
          className={`fastest-tap-arena ${
            state.players.length <= 2 ? 'mode-2p' : 'mode-4p'
          }`}
        >
          {localLayoutSlots.map(({ player, rotated180 }) =>
            renderPlayerBoard(player, rotated180)
          )}

          {/* Center Target Number Hub (Dual-facing for 0° and 180° players) */}
          {state.phase === 'playing' && state.currentTarget !== null && (
            <div
              className="ft-center-hub"
              style={
                roundFlash && lastWinnerPlayer
                  ? { borderColor: lastWinnerPlayer.color }
                  : undefined
              }
            >
              <div className="ft-target-dual">
                <span
                  key={`up-${state.roundNumber}`}
                  className="ft-target-num upside-down"
                >
                  {state.currentTarget}
                </span>
                <span className="ft-target-divider" aria-hidden="true" />
                <span key={`dn-${state.roundNumber}`} className="ft-target-num">
                  {state.currentTarget}
                </span>
              </div>
              <div className="ft-round-meta">
                {roundFlash && lastWinnerPlayer
                  ? `✓ ${lastWinnerPlayer.name}`
                  : isAr
                    ? 'الرقم المطلوب'
                    : 'TARGET'}
              </div>
            </div>
          )}
        </main>
      ) : (
        /* Online Mode: upright board for viewer + top scoreboard + target banner */
        <main className="ft-online-layout">
          <div className="ft-online-scoreboard">
            {state.players.map((p) => (
              <div
                key={p.id}
                className="ft-online-player-card"
                style={{ '--player-color': p.color } as React.CSSProperties}
              >
                <div className="ft-player-badge">
                  <span className="ft-color-dot" />
                  <span>{p.avatar}</span>
                  <span>{p.name}</span>
                </div>
                <div className="ft-score-pill">{p.score}</div>
              </div>
            ))}
          </div>

          <div className="ft-online-target-banner">
            <span style={{ fontWeight: 700, opacity: 0.85 }}>
              {isAr ? 'ابحث عن الرقم:' : 'Find Number:'}
            </span>
            <span key={state.roundNumber} className="ft-target-num">
              {state.currentTarget ?? '—'}
            </span>
            {roundFlash && lastWinnerPlayer && (
              <span
                style={{
                  color: lastWinnerPlayer.color,
                  fontWeight: 800,
                  fontSize: '0.9rem',
                }}
              >
                ✓ {lastWinnerPlayer.name} +1
              </span>
            )}
          </div>

          {viewerPlayer && (
            <div className="ft-online-board-wrap">
              {renderPlayerBoard(viewerPlayer, false)}
            </div>
          )}
        </main>
      )}

      {/* Pause Overlay */}
      {state.phase === 'paused' && (
        <div className="ft-overlay-backdrop">
          <div className="ft-modal-card" style={{ textAlign: 'center', alignItems: 'center' }}>
            <Pause size={36} />
            <h2 style={{ margin: 0 }}>
              {isAr ? 'اللعبة متوقفة مؤقتاً' : 'Game Paused'}
            </h2>
            <p style={{ margin: 0, opacity: 0.78, fontSize: '0.9rem' }}>
              {isAr
                ? 'تم إخفاء الرقم المطلوب حتى لا يغش أحد!'
                : 'Target number is hidden while paused!'}
            </p>
            {canControl && (
              <button
                type="button"
                className="ft-btn ft-btn-primary"
                onClick={() => onAction({ type: 'toggle_pause' })}
              >
                <Play size={16} />
                <span>{isAr ? 'استئناف اللعب' : 'Resume Game'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Match Finished Overlay */}
      {state.phase === 'finished' && (
        <div className="ft-overlay-backdrop">
          <div className="ft-modal-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Trophy size={28} color="#f59e0b" />
              <h2 style={{ margin: 0 }}>
                {isAr ? 'انتهت المباراة!' : 'Match Finished!'}
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {rankedPlayers.map((p, idx) => (
                <div
                  key={p.id}
                  className="ft-rank-row"
                  style={{
                    borderColor: idx === 0 ? p.color : undefined,
                  }}
                >
                  <div className="ft-player-badge">
                    <span style={{ fontWeight: 900, minWidth: 22 }}>#{idx + 1}</span>
                    <span
                      className="ft-color-dot"
                      style={{ '--player-color': p.color } as React.CSSProperties}
                    />
                    <span>{p.avatar}</span>
                    <span>{p.name}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: '0.78rem', opacity: 0.7 }}>
                      {isAr ? `أخطاء: ${p.wrongTaps}` : `Misses: ${p.wrongTaps}`}
                    </span>
                    <span
                      className="ft-score-pill"
                      style={{ '--player-color': p.color } as React.CSSProperties}
                    >
                      {p.score} {isAr ? 'نقطة' : 'pts'}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 6 }}>
              <button type="button" className="ft-btn" onClick={onReturnToLobby}>
                <LogOut size={15} />
                <span>{isAr ? 'الردهة' : 'Lobby'}</span>
              </button>
              <button
                type="button"
                className="ft-btn ft-btn-primary"
                onClick={onPlayAgain}
              >
                <Sparkles size={15} />
                <span>{isAr ? 'العب مجدداً' : 'Play Again'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div className="ft-overlay-backdrop">
          <div className="ft-modal-card">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 style={{ margin: 0 }}>
                {isAr ? 'إعدادات اللعبة والألوان' : 'Game & Color Settings'}
              </h3>
              <button
                type="button"
                className="ft-btn"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            {/* Grid Size */}
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.88rem' }}>
              <strong>{isAr ? 'حجم الشبكة' : 'Grid Size'}</strong>
              <select
                value={draftGrid}
                onChange={(e) => setDraftGrid(e.target.value as FastestTapGridSize)}
                style={{ padding: 8, borderRadius: 10 }}
              >
                <option value="4x4">{isAr ? '4 × 4 (16 خانة)' : '4 × 4 (16 cells)'}</option>
                <option value="5x5">{isAr ? '5 × 5 (25 خانة)' : '5 × 5 (25 cells)'}</option>
              </select>
            </label>

            {/* Number Pool */}
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.88rem' }}>
              <strong>{isAr ? 'مجموعة الأرقام' : 'Number Range'}</strong>
              <select
                value={draftPool}
                onChange={(e) => setDraftPool(e.target.value as FastestTapNumberPool)}
                style={{ padding: 8, borderRadius: 10 }}
              >
                <option value="wide_random">
                  {isAr ? 'عشوائية (1–25 أو 1–40)' : 'Wide Random (1–25 / 1–40)'}
                </option>
                <option value="sequential">
                  {isAr ? 'متسلسلة (1–16 أو 1–25)' : 'Sequential (1–16 / 1–25)'}
                </option>
              </select>
            </label>

            {/* Win Condition */}
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.88rem' }}>
              <strong>{isAr ? 'نهاية المباراة' : 'Match End Condition'}</strong>
              <select
                value={draftWinCond}
                onChange={(e) => setDraftWinCond(e.target.value as FastestTapWinCondition)}
                style={{ padding: 8, borderRadius: 10 }}
              >
                <option value="all_numbers">
                  {isAr ? 'إكمال جميع الأرقام' : 'Find All Numbers'}
                </option>
                <option value="target_score">
                  {isAr ? 'أول من يصل لعدد نقاط' : 'First to Target Score'}
                </option>
              </select>
            </label>

            {draftWinCond === 'target_score' && (
              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.88rem' }}>
                <strong>{isAr ? 'عدد النقاط المطلوب' : 'Target Score'}</strong>
                <select
                  value={draftTargetScore}
                  onChange={(e) => setDraftTargetScore(Number(e.target.value))}
                  style={{ padding: 8, borderRadius: 10 }}
                >
                  {[5, 8, 10, 12, 15, 20].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Wrong Tap Penalty */}
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.88rem' }}>
              <strong>{isAr ? 'عقوبة الضغط الخاطئ' : 'Wrong Tap Penalty'}</strong>
              <select
                value={draftPenalty}
                onChange={(e) => setDraftPenalty(e.target.value as FastestTapPenalty)}
                style={{ padding: 8, borderRadius: 10 }}
              >
                <option value="freeze">{isAr ? 'تجميد اللوحة 1 ثانية' : 'Freeze Board (1s)'}</option>
                <option value="deduct">{isAr ? 'خصم نقطة واحدة' : 'Deduct 1 Point'}</option>
                <option value="none">{isAr ? 'بدون عقوبة' : 'No Penalty'}</option>
              </select>
            </label>

            {/* Player Colors */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.88rem' }}>
              <strong>{isAr ? 'ألوان اللاعبين' : 'Player Colors'}</strong>
              {state.players.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <span>
                    {p.avatar} {p.name}
                  </span>
                  <div className="ft-color-swatches">
                    {PLAYER_COLOR_PALETTE.slice(0, 6).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        className={`ft-swatch-btn ${p.color === c.hex ? 'active' : ''}`}
                        style={{ background: c.hex }}
                        title={isAr ? c.label.ar : c.label.en}
                        onClick={() =>
                          onAction({
                            type: 'update_player_color',
                            seatIndex: p.seatIndex,
                            color: c.id,
                          })
                        }
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
              <button type="button" className="ft-btn" onClick={() => setSettingsOpen(false)}>
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                className="ft-btn ft-btn-primary"
                onClick={handleSaveSettings}
              >
                <Check size={15} />
                <span>{isAr ? 'حفظ وتطبيق' : 'Apply'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
