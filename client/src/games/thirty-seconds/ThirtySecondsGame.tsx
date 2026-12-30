import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  RefreshCw,
  RotateCcw,
  Timer,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  computeBidPoints,
  THIRTY_SECONDS_CATEGORIES,
  type ThirtySecondsAction,
  type ThirtySecondsState,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import { thirtySecondsSound } from './thirtySecondsSound';
import '../../styles/thirty-seconds.css';

export interface ThirtySecondsGameProps {
  mode: 'online' | 'local';
  state: ThirtySecondsState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  onAction: (action: ThirtySecondsAction) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

export const ThirtySecondsGame: React.FC<ThirtySecondsGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  isHost,
  turnDeadline,
  onAction,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [customBidInput, setCustomBidInput] = useState(() => String(state.selectedBidTarget));

  const lastPhaseRef = useRef(state.phase);
  const lastRoundRef = useRef(state.roundNumber);
  const lastCountRef = useRef(state.countedItems);
  const lastTickSecRef = useRef<number | null>(null);

  // Sync custom input when round/state bid target updates
  useEffect(() => {
    setCustomBidInput(String(state.selectedBidTarget));
  }, [state.selectedBidTarget, state.roundNumber]);

  // Live timer tick during bidding (if timed) and challenge
  const hasActiveTimer =
    (state.phase === 'challenge' && state.challengeEndsAt > 0) ||
    (state.phase === 'bidding' && state.biddingEndsAt > 0);

  useEffect(() => {
    if (!hasActiveTimer) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [hasActiveTimer, state.phase, state.challengeEndsAt, state.biddingEndsAt]);

  const remainingSec = useMemo(() => {
    if (state.phase === 'challenge') {
      const deadline = state.challengeEndsAt > 0 ? state.challengeEndsAt : turnDeadline ?? 0;
      return deadline > 0 ? Math.max(0, Math.ceil((deadline - nowMs) / 1000)) : 0;
    }
    if (state.phase === 'bidding' && state.biddingEndsAt > 0) {
      return Math.max(0, Math.ceil((state.biddingEndsAt - nowMs) / 1000));
    }
    return 0;
  }, [state.phase, state.challengeEndsAt, state.biddingEndsAt, turnDeadline, nowMs]);

  // Audio effects for phase transitions, ticks, and count taps
  useEffect(() => {
    const prevPhase = lastPhaseRef.current;
    const prevRound = lastRoundRef.current;
    lastPhaseRef.current = state.phase;
    lastRoundRef.current = state.roundNumber;

    if (prevPhase !== state.phase) {
      lastTickSecRef.current = null;
      if (state.phase === 'challenge') {
        thirtySecondsSound.playStartBell();
      } else if (state.phase === 'round_result' || state.phase === 'finished') {
        if (state.lastRoundResult?.succeeded) {
          thirtySecondsSound.playSuccess();
        } else {
          thirtySecondsSound.playFail();
        }
      }
    } else if (prevRound !== state.roundNumber && state.phase === 'bidding') {
      lastTickSecRef.current = null;
    }
  }, [state.phase, state.roundNumber, state.lastRoundResult]);

  useEffect(() => {
    if (state.phase === 'challenge' && state.countedItems > lastCountRef.current) {
      thirtySecondsSound.playCountTap(state.countedItems >= state.activeBidTarget);
    }
    lastCountRef.current = state.countedItems;
  }, [state.countedItems, state.phase, state.activeBidTarget]);

  useEffect(() => {
    if (state.phase !== 'challenge') return;
    if (remainingSec <= 10 && remainingSec > 0 && lastTickSecRef.current !== remainingSec) {
      lastTickSecRef.current = remainingSec;
      thirtySecondsSound.playTick(remainingSec <= 5);
    }
  }, [state.phase, remainingSec]);

  const categoryLabel = useMemo(() => {
    const found = THIRTY_SECONDS_CATEGORIES.find((c) => c.id === state.currentQuestion.category);
    return found ? (isAr ? found.label.ar : found.label.en) : state.currentQuestion.category;
  }, [state.currentQuestion.category, isAr]);

  const executor = state.players.find((p) => p.id === state.executorId) ?? null;
  const maxScore = useMemo(() => {
    if (state.teamCount > 0) return Math.max(0, ...state.teamScores);
    return Math.max(0, ...state.players.map((p) => p.score));
  }, [state.teamCount, state.teamScores, state.players]);

  const toggleSound = () => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  };

  const handleBidChange = (nextVal: number) => {
    const clamped = Math.max(1, Math.min(99, Math.floor(nextVal)));
    setCustomBidInput(String(clamped));
    onAction({ type: 'set_bid_target', target: clamped });
  };

  const renderScoreboard = () => {
    if (state.teamCount === 2) {
      return (
        <div className="ts-scoreboard">
          {[0, 1].map((teamIdx) => {
            const members = state.players.filter((p) => p.teamIndex === teamIdx);
            const score = state.teamScores[teamIdx] ?? 0;
            const isExecTeam = executor?.teamIndex === teamIdx;
            const isLeader = maxScore > 0 && score === maxScore;
            return (
              <div
                key={teamIdx}
                className={`ts-score-card ${isExecTeam ? 'active-exec' : ''} ${isLeader ? 'leader' : ''}`}
              >
                <div style={{ minWidth: 0 }}>
                  <div className="ts-score-name">
                    {isAr ? `الفريق ${teamIdx === 0 ? 'الأول' : 'الثاني'}` : `Team ${teamIdx + 1}`}
                  </div>
                  <div className="ts-score-sub">
                    {members.map((m) => m.name).join(' • ')}
                  </div>
                </div>
                <div className="ts-score-pts">{score}</div>
              </div>
            );
          })}
        </div>
      );
    }

    return (
      <div className="ts-scoreboard">
        {state.players.map((p) => {
          const isExec = p.id === state.executorId;
          const isLeader = maxScore > 0 && p.score === maxScore;
          return (
            <div
              key={p.id}
              className={`ts-score-card ${isExec ? 'active-exec' : ''} ${isLeader ? 'leader' : ''}`}
            >
              <div style={{ minWidth: 0 }}>
                <div className="ts-score-name">
                  {p.name}
                  {p.id === viewerPlayerId && mode === 'online' ? (isAr ? ' (أنت)' : ' (You)') : ''}
                </div>
                <div className="ts-score-sub">
                  {isAr ? `فاز ${p.challengesWon}` : `Won ${p.challengesWon}`}
                </div>
              </div>
              <div className="ts-score-pts">{p.score}</div>
            </div>
          );
        })}
      </div>
    );
  };

  // Challenge Ring math
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const totalSec = Math.max(1, state.rules.challengeSeconds);
  const progressRatio = Math.max(0, Math.min(1, remainingSec / totalSec));
  const strokeDashoffset = circumference * (1 - progressRatio);
  const isDanger = state.phase === 'challenge' && remainingSec <= 5;
  const isWarn = state.phase === 'challenge' && remainingSec <= 10 && remainingSec > 5;
  const ringColor = isDanger ? '#EF4444' : isWarn ? '#F59E0B' : '#3B82F6';
  const targetHit = state.countedItems >= state.activeBidTarget;
  const needsChallengerPick =
    state.teamCount === 0 &&
    state.players.length > 2 &&
    state.rules.ffaFailRule === 'host_picks_challenger';

  return (
    <div className="ts-arena" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Top Broadcast Bar */}
      <header className="ts-topbar">
        <div className="ts-brand">
          <span className="ts-badge-30">30s</span>
          <strong style={{ fontSize: '1.05rem' }}>{isAr ? '30 ثانية' : '30 Seconds'}</strong>
          <span className="ts-round-pill">
            {isAr
              ? `الجولة ${state.roundNumber} / ${state.totalRounds}`
              : `Round ${state.roundNumber} / ${state.totalRounds}`}
          </span>
        </div>

        <div className="ts-top-actions">
          <button
            type="button"
            className="ts-icon-btn"
            onClick={toggleSound}
            title={muted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : isAr ? 'كتم الصوت' : 'Mute'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button type="button" className="ts-icon-btn" onClick={onReturnToLobby}>
            <ArrowLeft size={15} />
            <span>{isAr ? 'اللوبي' : 'Lobby'}</span>
          </button>
        </div>
      </header>

      {/* Scoreboard */}
      {renderScoreboard()}

      {/* PHASE 1: BIDDING */}
      {state.phase === 'bidding' && (
        <>
          <section className="ts-question-card">
            <div className="ts-cat-row">
              <span className="ts-cat-badge">{categoryLabel}</span>
              {state.biddingEndsAt > 0 && (
                <span className={`ts-bid-timer-pill ${remainingSec <= 5 ? 'urgent' : ''}`}>
                  <Clock size={14} />
                  <span>
                    {isAr ? `مؤقت المزايدة: ${remainingSec}ث` : `Bid timer: ${remainingSec}s`}
                  </span>
                </span>
              )}
            </div>
            <h2 className="ts-question-text">{state.currentQuestion.text}</h2>
          </section>

          <section className="ts-bidding-panel">
            <div className="ts-bid-display-wrap">
              <span className="ts-section-label">
                {isAr ? 'العدد المُزاود عليه' : 'Target Bid Count'}
              </span>
              <div className="ts-bid-number-box">
                <span className="ts-bid-giant">{state.selectedBidTarget}</span>
              </div>
              <span className="ts-bid-points-hint">
                {isAr
                  ? `قيمة التحدي: ${computeBidPoints(state.selectedBidTarget)} ${computeBidPoints(state.selectedBidTarget) === 1 ? 'نقطة' : 'نقاط'}`
                  : `Worth ${computeBidPoints(state.selectedBidTarget)} pt(s)`}
              </span>
            </div>

            {isHost ? (
              <>
                <div>
                  <div className="ts-section-label">
                    <Users size={14} style={{ verticalAlign: 'middle', marginInlineEnd: 4 }} />
                    {isAr ? 'من المزاود؟ (صاحب أعلى رقم)' : 'Who won the bid?'}
                  </div>
                  <div className="ts-bidder-grid">
                    {state.players.map((p) => {
                      const active = state.selectedBidderId === p.id;
                      const teamTag =
                        state.teamCount === 2
                          ? isAr
                            ? ` (ف${p.teamIndex + 1})`
                            : ` (T${p.teamIndex + 1})`
                          : '';
                      return (
                        <button
                          key={p.id}
                          type="button"
                          className={`ts-bidder-pill ${active ? 'selected' : ''}`}
                          onClick={() => onAction({ type: 'select_bidder', playerId: p.id })}
                        >
                          <span>{p.name}{teamTag}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="ts-section-label">
                    {isAr ? 'تحديد العدد المطلوب' : 'Set Bid Number'}
                  </div>
                  <div className="ts-quick-nums">
                    <button
                      type="button"
                      className="ts-step-btn"
                      onClick={() => handleBidChange(state.selectedBidTarget - 1)}
                    >
                      -1
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      className="ts-bid-input"
                      value={customBidInput}
                      onChange={(e) => {
                        setCustomBidInput(e.target.value);
                        const num = Number(e.target.value);
                        if (!Number.isNaN(num) && num >= 1) {
                          onAction({ type: 'set_bid_target', target: num });
                        }
                      }}
                    />
                    <button
                      type="button"
                      className="ts-step-btn"
                      onClick={() => handleBidChange(state.selectedBidTarget + 1)}
                    >
                      +1
                    </button>
                    <button
                      type="button"
                      className="ts-step-btn"
                      onClick={() => handleBidChange(state.selectedBidTarget + 2)}
                    >
                      +2
                    </button>
                    <button
                      type="button"
                      className="ts-step-btn"
                      onClick={() => handleBidChange(state.selectedBidTarget + 5)}
                    >
                      +5
                    </button>
                  </div>
                </div>

                {needsChallengerPick && (
                  <div>
                    <div className="ts-section-label">
                      {isAr
                        ? 'المُتحدّي (يأخذ النقاط لو فشل المزاود — اختياري)'
                        : 'Challenger (scores if bidder fails — optional)'}
                    </div>
                    <div className="ts-bidder-grid">
                      <button
                        type="button"
                        className={`ts-bidder-pill ${state.selectedChallengerId === null ? 'selected' : ''}`}
                        onClick={() => onAction({ type: 'select_challenger', playerId: null })}
                      >
                        {isAr ? 'بدون متحدّي' : 'None'}
                      </button>
                      {state.players
                        .filter((p) => p.id !== state.selectedBidderId)
                        .map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            className={`ts-bidder-pill ${state.selectedChallengerId === p.id ? 'selected' : ''}`}
                            onClick={() => onAction({ type: 'select_challenger', playerId: p.id })}
                          >
                            {p.name}
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                <div className="ts-primary-cta-row">
                  <button
                    type="button"
                    className="ts-btn-skip"
                    onClick={() => onAction({ type: 'skip_question' })}
                  >
                    <RefreshCw size={17} />
                    <span>{isAr ? 'تغيير السؤال' : 'Skip Question'}</span>
                  </button>
                  <button
                    type="button"
                    className="ts-btn-start"
                    onClick={() => onAction({ type: 'start_challenge' })}
                  >
                    <Timer size={20} />
                    <span>
                      {isAr
                        ? `ابدأ التحدي (${state.rules.challengeSeconds} ثانية)`
                        : `Start Challenge (${state.rules.challengeSeconds}s)`}
                    </span>
                  </button>
                </div>
              </>
            ) : (
              <div className="ts-wait-banner">
                {isAr
                  ? 'زايدوا شفهياً! بانتظار قائد الغرفة لتثبيت المزاود والعدد وبدء المؤقت...'
                  : 'Bid out loud! Waiting for the host to lock in the bidder and start the timer...'}
              </div>
            )}
          </section>
        </>
      )}

      {/* PHASE 2: CHALLENGE (30s COUNTDOWN) */}
      {state.phase === 'challenge' && (
        <>
          <section className="ts-question-card" style={{ padding: '14px 16px' }}>
            <span className="ts-cat-badge">{categoryLabel}</span>
            <h2 className="ts-question-text" style={{ fontSize: 'clamp(1.1rem, 2.8vw, 1.5rem)' }}>
              {state.currentQuestion.text}
            </h2>
          </section>

          <section
            className={`ts-challenge-stage ${isDanger ? 'danger' : ''} ${targetHit ? 'target-hit' : ''}`}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
              <Flame size={18} color="#60A5FA" />
              <span>
                {isAr
                  ? `المُنفِّذ: ${executor?.name ?? ''} — المطلوب: ${state.activeBidTarget}`
                  : `Executor: ${executor?.name ?? ''} — Target: ${state.activeBidTarget}`}
              </span>
            </div>

            {/* Circular Timer */}
            <div className="ts-timer-ring-wrap">
              <svg className="ts-timer-svg" viewBox="0 0 170 170">
                <circle className="ts-timer-track" cx="85" cy="85" r={radius} />
                <circle
                  className="ts-timer-progress"
                  cx="85"
                  cy="85"
                  r={radius}
                  stroke={ringColor}
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <div className="ts-timer-center">
                <span className={`ts-timer-digits ${isDanger ? 'danger' : ''}`}>
                  {remainingSec}
                </span>
                <span style={{ fontSize: '0.78rem', color: '#94a3b8', fontWeight: 700 }}>
                  {isAr ? 'ثانية' : 'SEC'}
                </span>
              </div>
            </div>

            {/* Live Progress */}
            <div className="ts-progress-wrap">
              <div className="ts-progress-header">
                <span>{isAr ? 'الإجابات المعدودة' : 'Counted Answers'}</span>
                <span style={{ color: targetHit ? '#34D399' : '#93C5FD' }}>
                  {state.countedItems} / {state.activeBidTarget}
                </span>
              </div>
              <div className="ts-progress-bar">
                <div
                  className={`ts-progress-fill ${targetHit ? 'done' : ''}`}
                  style={{
                    width: `${Math.min(100, Math.round((state.countedItems / Math.max(1, state.activeBidTarget)) * 100))}%`,
                  }}
                />
              </div>
            </div>

            {isHost ? (
              <>
                <div className="ts-counter-controls">
                  <button
                    type="button"
                    className="ts-btn-minus-one"
                    onClick={() => onAction({ type: 'increment_count', delta: -1 })}
                  >
                    -1
                  </button>
                  <button
                    type="button"
                    className="ts-btn-plus-one"
                    onClick={() => onAction({ type: 'increment_count', delta: 1 })}
                  >
                    +1 {isAr ? 'إجابة' : 'Item'}
                  </button>
                </div>

                {needsChallengerPick && (
                  <div style={{ width: '100%', maxWidth: 440 }}>
                    <div className="ts-section-label">
                      {isAr ? 'المُتحدّي (في حال الإخفاق)' : 'Challenger (if failed)'}
                    </div>
                    <div className="ts-bidder-grid">
                      <button
                        type="button"
                        className={`ts-bidder-pill ${state.selectedChallengerId === null ? 'selected' : ''}`}
                        onClick={() => onAction({ type: 'select_challenger', playerId: null })}
                      >
                        {isAr ? 'بدون' : 'None'}
                      </button>
                      {state.players
                        .filter((p) => p.id !== state.executorId)
                        .map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            className={`ts-bidder-pill ${state.selectedChallengerId === p.id ? 'selected' : ''}`}
                            onClick={() => onAction({ type: 'select_challenger', playerId: p.id })}
                          >
                            {p.name}
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                <div className="ts-verdict-row">
                  <button
                    type="button"
                    className="ts-btn-success"
                    onClick={() => onAction({ type: 'resolve_challenge', succeeded: true })}
                  >
                    <CheckCircle2 size={18} />
                    <span>{isAr ? 'نجح!' : 'Succeeded!'}</span>
                  </button>
                  <button
                    type="button"
                    className="ts-btn-fail"
                    onClick={() => onAction({ type: 'resolve_challenge', succeeded: false })}
                  >
                    <XCircle size={18} />
                    <span>{isAr ? 'فشل!' : 'Failed!'}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="ts-wait-banner" style={{ width: '100%', maxWidth: 440 }}>
                {isAr
                  ? 'قائد الغرفة يحسب الإجابات مباشرة...'
                  : 'Host is counting answers live...'}
              </div>
            )}
          </section>
        </>
      )}

      {/* PHASE 3: ROUND RESULT */}
      {state.phase === 'round_result' && state.lastRoundResult && (
        <section
          className={`ts-result-card ${state.lastRoundResult.succeeded ? 'won' : 'lost'}`}
        >
          {state.lastRoundResult.succeeded ? (
            <CheckCircle2 size={48} color="#10B981" />
          ) : (
            <XCircle size={48} color="#EF4444" />
          )}
          <h3 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900 }}>
            {state.lastRoundResult.succeeded
              ? isAr
                ? 'تحدي ناجح!'
                : 'Challenge Succeeded!'
              : isAr
                ? 'أخفق في التحدي!'
                : 'Challenge Failed!'}
          </h3>
          <p style={{ margin: 0, color: '#cbd5e1', fontWeight: 600 }}>
            {isAr ? state.statusMessage.ar : state.statusMessage.en}
          </p>
          <div className="ts-round-pill">
            {isAr
              ? `المطلوب: ${state.lastRoundResult.bidTarget} • المُعدَّد: ${state.lastRoundResult.counted}`
              : `Target: ${state.lastRoundResult.bidTarget} • Counted: ${state.lastRoundResult.counted}`}
          </div>

          {isHost ? (
            <button
              type="button"
              className="ts-btn-start"
              style={{ maxWidth: 320, width: '100%' }}
              onClick={() => onAction({ type: 'next_round' })}
            >
              <Zap size={18} />
              <span>{isAr ? 'الجولة التالية' : 'Next Round'}</span>
            </button>
          ) : (
            <div className="ts-wait-banner">
              {isAr ? 'بانتظار قائد الغرفة لبدء الجولة التالية...' : 'Waiting for host to start next round...'}
            </div>
          )}
        </section>
      )}

      {/* PHASE 4: FINISHED */}
      {state.phase === 'finished' && (
        <section className="ts-result-card won">
          <Trophy size={52} color="#FACC15" />
          <h2 style={{ margin: 0, fontSize: '1.6rem', fontWeight: 950 }}>
            {isAr ? 'انتهت المباراة!' : 'Match Complete!'}
          </h2>
          <p style={{ margin: 0, color: '#fde68a', fontWeight: 800, fontSize: '1.1rem' }}>
            <Crown size={18} style={{ verticalAlign: 'middle', marginInlineEnd: 6 }} />
            {state.teamCount === 2 && state.winnerTeamIndex !== null
              ? isAr
                ? `الفائز: الفريق ${state.winnerTeamIndex === 0 ? 'الأول' : 'الثاني'}!`
                : `Winner: Team ${state.winnerTeamIndex + 1}!`
              : isAr
                ? `الفائز: ${state.players
                    .filter((p) => state.winnerPlayerIds.includes(p.id))
                    .map((p) => p.name)
                    .join(' و ')}`
                : `Winner: ${state.players
                    .filter((p) => state.winnerPlayerIds.includes(p.id))
                    .map((p) => p.name)
                    .join(' & ')}`}
          </p>

          <div className="ts-primary-cta-row" style={{ width: '100%', maxWidth: 420 }}>
            <button type="button" className="ts-btn-start" onClick={onPlayAgain}>
              <RotateCcw size={18} />
              <span>{isAr ? 'العب مرة أخرى' : 'Play Again'}</span>
            </button>
            <button type="button" className="ts-btn-skip" onClick={onReturnToLobby}>
              <span>{isAr ? 'العودة للوبي' : 'Return to Lobby'}</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
};
