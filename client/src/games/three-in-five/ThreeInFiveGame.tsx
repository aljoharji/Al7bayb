import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crown,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {
  THREE_IN_FIVE_CATEGORIES,
  type ThreeInFiveAction,
  type ThreeInFiveState,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import { threeInFiveSound } from './threeInFiveSound';
import { loadCustomThreeInFivePrompts, saveCustomThreeInFivePrompts } from './customPromptsStorage';
import '../../styles/three-in-five.css';

export interface ThreeInFiveGameProps {
  mode: 'online' | 'local';
  state: ThreeInFiveState;
  viewerPlayerId: string;
  isHost: boolean;
  onAction: (action: ThreeInFiveAction) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

const TIMER_DURATION_MS = 5000;

export const ThreeInFiveGame: React.FC<ThreeInFiveGameProps> = ({
  mode,
  state,
  isHost,
  onAction,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const canControl = mode === 'local' || isHost;

  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customPrompts, setCustomPrompts] = useState<string[]>(() => loadCustomThreeInFivePrompts());
  const [newPromptInput, setNewPromptInput] = useState('');

  const lastPhaseRef = useRef(state.phase);
  const lastHistoryLenRef = useRef(state.history.length);
  const lastTickBucketRef = useRef<number | null>(null);
  const buzzerPlayedRef = useRef(false);
  const syncedOnMountRef = useRef(false);

  // Sync locally saved custom prompts into active match on mount (if host/local)
  useEffect(() => {
    if (syncedOnMountRef.current || !canControl) return;
    syncedOnMountRef.current = true;
    const saved = loadCustomThreeInFivePrompts();
    if (saved.length > 0) {
      const existing = new Set(state.rules.customPrompts);
      const missing = saved.filter((p) => !existing.has(p));
      if (missing.length > 0) {
        onAction({ type: 'add_custom_prompts', prompts: missing });
      }
    }
  }, [canControl, onAction, state.rules.customPrompts]);

  // Smooth 50ms countdown loop while timer is running
  const isTimerRunning = state.phase === 'counting' && state.countingEndsAt > 0;
  useEffect(() => {
    if (!isTimerRunning) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 50);
    return () => window.clearInterval(id);
  }, [isTimerRunning, state.countingEndsAt]);

  const remainingMs = useMemo(() => {
    if (state.phase === 'ready') return TIMER_DURATION_MS;
    if (state.phase === 'counting') {
      if (state.countingEndsAt <= 0) return 0;
      return Math.max(0, state.countingEndsAt - nowMs);
    }
    return 0;
  }, [state.phase, state.countingEndsAt, nowMs]);

  const remainingSecondsDisplay = Math.ceil(remainingMs / 1000);
  const progressPct = Math.max(0, Math.min(100, (remainingMs / TIMER_DURATION_MS) * 100));
  const timerExpired = state.phase === 'counting' && (state.countingEndsAt === 0 || remainingMs === 0);

  // Audio effects for phase transitions and judgment outcomes
  useEffect(() => {
    const prevPhase = lastPhaseRef.current;
    lastPhaseRef.current = state.phase;

    if (prevPhase !== state.phase) {
      lastTickBucketRef.current = null;
      buzzerPlayedRef.current = false;

      if (state.phase === 'counting') {
        threeInFiveSound.playStart();
      } else if (state.phase === 'finished') {
        threeInFiveSound.playVictory();
      }
    }
  }, [state.phase]);

  // Survival / Elimination audio when a new turn record is added
  useEffect(() => {
    if (state.history.length > lastHistoryLenRef.current) {
      const latest = state.history[state.history.length - 1];
      if (latest && state.phase !== 'finished') {
        if (latest.survived) {
          threeInFiveSound.playSurvive();
        } else {
          threeInFiveSound.playEliminate();
        }
      }
    }
    lastHistoryLenRef.current = state.history.length;
  }, [state.history, state.phase]);

  // Fast tick-tock every 500ms & buzzer at 0
  useEffect(() => {
    if (state.phase !== 'counting' || state.countingEndsAt <= 0) return;

    if (remainingMs === 0) {
      if (!buzzerPlayedRef.current) {
        buzzerPlayedRef.current = true;
        threeInFiveSound.playBuzzer();
      }
      return;
    }

    const bucket = Math.ceil(remainingMs / 500);
    if (lastTickBucketRef.current !== bucket) {
      lastTickBucketRef.current = bucket;
      threeInFiveSound.playTick(remainingMs <= 2000);
    }
  }, [state.phase, state.countingEndsAt, remainingMs]);

  const alivePlayers = useMemo(
    () => state.players.filter((p) => p.status === 'alive'),
    [state.players],
  );
  const activePlayer =
    state.players.find((p) => p.id === state.activePlayerId) ?? alivePlayers[0] ?? state.players[0];

  const categoryLabel = useMemo(() => {
    if (state.currentQuestion.isCustom || state.currentQuestion.category === 'custom') {
      return isAr ? 'تحدٍ مخصص' : 'Custom';
    }
    const found = THREE_IN_FIVE_CATEGORIES.find((c) => c.id === state.currentQuestion.category);
    return found ? (isAr ? found.label.ar : found.label.en) : state.currentQuestion.category;
  }, [state.currentQuestion, isAr]);

  const toggleSound = () => {
    setMuted(soundEngine.toggleMute());
  };

  const handleAddCustomPrompt = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPromptInput.trim();
    if (!trimmed) return;
    if (!customPrompts.includes(trimmed)) {
      const next = [...customPrompts, trimmed];
      setCustomPrompts(next);
      saveCustomThreeInFivePrompts(next);
      if (canControl) {
        onAction({ type: 'add_custom_prompts', prompts: [trimmed] });
      }
    }
    setNewPromptInput('');
  };

  const handleRemoveCustomPrompt = (prompt: string) => {
    const next = customPrompts.filter((p) => p !== prompt);
    setCustomPrompts(next);
    saveCustomThreeInFivePrompts(next);
  };

  const timerColorClass =
    remainingMs <= 1800 && state.phase === 'counting'
      ? 'is-danger'
      : remainingMs <= 3200 && state.phase === 'counting'
        ? 'is-warning'
        : '';

  const winner = state.players.find((p) => state.winnerPlayerIds.includes(p.id)) ?? alivePlayers[0];

  return (
    <div className="tif-root">
      {/* Top Bar */}
      <header className="tif-top-bar">
        <div className="tif-top-group">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onReturnToLobby}
            title={isAr ? 'الرجوع' : 'Back'}
          >
            <ArrowLeft size={16} />
            <span>{isAr ? (mode === 'local' ? 'القائمة' : 'اللوبي') : mode === 'local' ? 'Menu' : 'Lobby'}</span>
          </button>

          <span className="tif-brand-pill">
            <Clock size={15} />
            <span>{isAr ? '3 في 5' : '3 in 5'}</span>
          </span>

          <span className="tif-alive-badge">
            <Users size={15} />
            <span>
              {isAr
                ? `المتبقون: ${alivePlayers.length}/${state.players.length}`
                : `Alive: ${alivePlayers.length}/${state.players.length}`}
            </span>
          </span>
        </div>

        <div className="tif-top-group">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setCustomModalOpen(true)}
          >
            <Plus size={15} />
            <span>{isAr ? 'تحديات مخصصة' : 'Custom'}</span>
          </button>

          <button
            type="button"
            className="btn btn-ghost btn-icon btn-sm"
            onClick={toggleSound}
            aria-label={isAr ? 'تبديل الصوت' : 'Toggle sound'}
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
        </div>
      </header>

      {state.phase === 'finished' ? (
        /* Winner Screen */
        <section className="tif-winner-card">
          <div className="tif-winner-trophy">
            <Trophy size={34} />
          </div>
          <h2 style={{ margin: 0, fontSize: '1.65rem', fontWeight: 900 }}>
            {isAr ? `الفائز: ${winner?.name ?? ''}!` : `Winner: ${winner?.name ?? ''}!`}
          </h2>
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontWeight: 600 }}>
            {isAr
              ? `صمد في ${winner?.survivedCount ?? 0} تحديات وبقي آخر ناجٍ في الحلبة!`
              : `Survived ${winner?.survivedCount ?? 0} challenge(s) as the last player standing!`}
          </p>

          <div className="tif-actions-row" style={{ marginTop: 8 }}>
            <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
              <RotateCcw size={17} />
              <span>{isAr ? 'إعادة اللعب بنفس اللاعبين' : 'Play Again'}</span>
            </button>
            <button type="button" className="btn btn-secondary" onClick={onReturnToLobby}>
              <span>{isAr ? 'العودة للقائمة الرئيسية' : 'Back to Menu'}</span>
            </button>
          </div>
        </section>
      ) : (
        <>
          {/* Active Turn Banner */}
          {activePlayer && (
            <section className="tif-turn-banner">
              <div className="tif-active-player">
                <span
                  className="tif-avatar-circle"
                  style={{ borderColor: activePlayer.color }}
                >
                  {activePlayer.avatar}
                </span>
                <div>
                  <div className="tif-turn-label">
                    {isAr ? `الدور #${state.turnNumber}` : `Turn #${state.turnNumber}`}
                  </div>
                  <div className="tif-turn-name">
                    {isAr ? `دور: ${activePlayer.name}` : `Turn: ${activePlayer.name}`}
                  </div>
                </div>
              </div>

              <span className="tif-turn-meta">
                <Crown size={14} />
                <span>
                  {isAr
                    ? `نجا ${activePlayer.survivedCount} مرة`
                    : `Survived ${activePlayer.survivedCount}x`}
                </span>
              </span>
            </section>
          )}

          {/* Central Challenge Card */}
          <section
            className={`tif-challenge-card ${state.phase === 'counting' ? 'is-counting' : ''} ${
              timerExpired || (state.phase === 'counting' && remainingMs <= 1800) ? 'is-urgent' : ''
            }`}
          >
            <span className={`tif-category-pill ${state.currentQuestion.isCustom ? 'is-custom' : ''}`}>
              <Sparkles size={13} />
              <span>{categoryLabel}</span>
            </span>

            <h1 className="tif-prompt-text">{state.currentQuestion.text}</h1>

            {/* 5-Second Timer & Progress Bar */}
            {(state.phase === 'ready' || state.phase === 'counting') && (
              <div className="tif-timer-block">
                <div className={`tif-timer-number ${timerColorClass}`}>
                  {state.phase === 'ready' ? '5' : remainingSecondsDisplay}
                </div>

                <div className="tif-progress-track" aria-hidden="true">
                  <div
                    className={`tif-progress-fill ${timerColorClass}`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {timerExpired && (
                  <div className="tif-times-up-banner">
                    {isAr ? 'انتهى الوقت!' : "Time's Up!"}
                  </div>
                )}
              </div>
            )}

            {/* Phase Actions */}
            {state.phase === 'ready' && (
              <div className="tif-actions-row">
                {canControl ? (
                  <>
                    <button
                      type="button"
                      className="btn btn-primary tif-start-btn"
                      onClick={() => onAction({ type: 'start_timer' })}
                    >
                      <Play size={20} fill="currentColor" />
                      <span>{isAr ? 'ابدأ' : 'Start'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => onAction({ type: 'skip_question' })}
                    >
                      <RefreshCw size={16} />
                      <span>{isAr ? 'تبديل التحدي' : 'Swap Challenge'}</span>
                    </button>
                  </>
                ) : (
                  <div className="tif-wait-note">
                    {isAr
                      ? 'بانتظار قائد الغرفة للضغط على «ابدأ»...'
                      : 'Waiting for the room host to press Start...'}
                  </div>
                )}
              </div>
            )}

            {state.phase === 'counting' && (
              <div className="tif-actions-row">
                {canControl ? (
                  timerExpired ? (
                    <button
                      type="button"
                      className="btn btn-primary tif-start-btn"
                      onClick={() => onAction({ type: 'go_to_judging' })}
                    >
                      <span>{isAr ? 'الانتقال للتحكيم' : 'Proceed to Judging'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary tif-start-btn"
                      onClick={() => onAction({ type: 'stop_timer' })}
                    >
                      <Pause size={18} />
                      <span>{isAr ? 'إيقاف المؤقت' : 'Stop Timer'}</span>
                    </button>
                  )
                ) : (
                  <div className="tif-wait-note">
                    {timerExpired
                      ? isAr
                        ? 'انتهى الوقت — بانتظار قائد الغرفة للتحكيم...'
                        : "Time's up — waiting for host to judge..."
                      : isAr
                        ? 'أجب بسرعة قبل انتهاء الـ 5 ثوانٍ!'
                        : 'Answer fast before 5 seconds run out!'}
                  </div>
                )}
              </div>
            )}

            {state.phase === 'judging' && activePlayer && (
              <div className="tif-judge-box">
                <p className="tif-judge-question">
                  {isAr
                    ? `هل أجاب ${activePlayer.name} بشكل صحيح؟`
                    : `Did ${activePlayer.name} answer correctly?`}
                </p>

                {canControl ? (
                  <div className="tif-judge-buttons">
                    <button
                      type="button"
                      className="tif-judge-btn survive"
                      onClick={() => onAction({ type: 'judge_turn', survived: true })}
                    >
                      <CheckCircle2 size={22} />
                      <span>{isAr ? 'نجا ✅' : 'Survived ✅'}</span>
                    </button>
                    <button
                      type="button"
                      className="tif-judge-btn eliminate"
                      onClick={() => onAction({ type: 'judge_turn', survived: false })}
                    >
                      <XCircle size={22} />
                      <span>{isAr ? 'خرج ❌' : 'Eliminated ❌'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="tif-wait-note">
                    {isAr
                      ? 'بانتظار حسم قائد الغرفة (نجا / خرج)...'
                      : 'Waiting for host decision...'}
                  </div>
                )}
              </div>
            )}
          </section>
        </>
      )}

      {/* Players Roster */}
      <section className="tif-players-section">
        <h3 className="tif-section-title">
          {isAr
            ? `قائمة اللاعبين (${alivePlayers.length} متبقٍ)`
            : `Players (${alivePlayers.length} remaining)`}
        </h3>
        <div className="tif-players-grid">
          {state.players.map((p) => {
            const isEliminated = p.status === 'eliminated';
            const isActive = state.phase !== 'finished' && p.id === state.activePlayerId;
            return (
              <div
                key={p.id}
                className={`tif-player-chip ${isActive ? 'is-active' : ''} ${
                  isEliminated ? 'is-eliminated' : ''
                }`}
              >
                <div className="tif-player-chip-main">
                  <span style={{ fontSize: '1.2rem' }}>{p.avatar}</span>
                  <span className="tif-player-chip-name">{p.name}</span>
                </div>
                <span className={`tif-status-pill ${isEliminated ? 'eliminated' : 'alive'}`}>
                  {isEliminated
                    ? isAr
                      ? 'مُستبعد'
                      : 'Out'
                    : isAr
                      ? `ناجٍ (${p.survivedCount})`
                      : `In (${p.survivedCount})`}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Custom Challenges Modal */}
      {customModalOpen && (
        <div
          className="tif-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? 'التحديات المخصصة' : 'Custom Challenges'}
        >
          <div className="tif-modal">
            <div className="tif-modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>
                {isAr ? 'التحديات المخصصة' : 'Custom Challenges'}
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-icon btn-sm"
                onClick={() => setCustomModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              {isAr
                ? 'أضف تحدياتك الخاصة (مثال: سمّ 3 أشياء في حقيبتك). تُحفظ تلقائياً في متصفحك وتُضاف للجلسة.'
                : 'Add your own challenges. Saved locally in your browser and added to the session.'}
            </p>

            <form onSubmit={handleAddCustomPrompt} style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="input"
                value={newPromptInput}
                onChange={(e) => setNewPromptInput(e.target.value)}
                placeholder={isAr ? 'سمّ 3 ...' : 'Name 3 ...'}
              />
              <button type="submit" className="btn btn-primary">
                <Plus size={16} />
                <span>{isAr ? 'إضافة' : 'Add'}</span>
              </button>
            </form>

            <div className="tif-custom-list">
              {customPrompts.length === 0 ? (
                <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem', padding: '12px 0' }}>
                  {isAr ? 'لا توجد تحديات مخصصة بعد.' : 'No custom challenges yet.'}
                </div>
              ) : (
                customPrompts.map((prompt) => (
                  <div key={prompt} className="tif-custom-item">
                    <span>{prompt}</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon btn-sm"
                      onClick={() => handleRemoveCustomPrompt(prompt)}
                      aria-label={isAr ? 'حذف' : 'Delete'}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
