import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Clock,
  Home,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Sparkles,
  Star,
  StopCircle,
  Trash2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  ALL_ARABIC_LETTERS,
  startsWithTargetLetter,
  type ChatMessage,
  type InsanHayawanAction,
  type InsanHayawanCategory,
  type InsanHayawanRules,
  type QuickReaction,
  type SanitizedInsanHayawanState,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import '../../styles/insan-hayawan.css';

export interface InsanHayawanGameProps {
  mode: 'online' | 'local';
  state: SanitizedInsanHayawanState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: InsanHayawanAction) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const InsanHayawanGame: React.FC<InsanHayawanGameProps> = ({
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

  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [localAnswers, setLocalAnswers] = useState<Record<string, string>>(state.myAnswers ?? {});
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [displayLetter, setDisplayLetter] = useState<string>(state.currentLetter);
  const [isWheelAnimating, setIsWheelAnimating] = useState<boolean>(false);

  // Settings modal state
  const [newCustomCatName, setNewCustomCatName] = useState<string>('');
  const rulesDialogRef = useRef<HTMLDialogElement | null>(null);
  const settingsDialogRef = useRef<HTMLDialogElement | null>(null);

  const lastBeepSecRef = useRef<number | null>(null);
  const syncTimerRef = useRef<number | null>(null);

  // Sync localAnswers when entering writing or resetting
  useEffect(() => {
    if (state.phase === 'spinning') {
      setLocalAnswers({});
    } else if (state.phase === 'writing') {
      setLocalAnswers((prev) => {
        const next: Record<string, string> = {};
        for (const cat of state.categories) {
          next[cat.id] = prev[cat.id] ?? state.myAnswers[cat.id] ?? '';
        }
        return next;
      });
    }
  }, [state.phase, state.currentRound, state.categories.length]);

  // Animated letter wheel effect whenever spinning or letter changes
  useEffect(() => {
    if (state.phase !== 'spinning') {
      setDisplayLetter(state.currentLetter);
      setIsWheelAnimating(false);
      return;
    }

    setIsWheelAnimating(true);
    const pool = state.availableLetters.length > 0 ? state.availableLetters : [...ALL_ARABIC_LETTERS];
    let step = 0;
    const totalSteps = 16;

    const interval = window.setInterval(() => {
      step += 1;
      if (step < totalSteps) {
        const randIdx = Math.floor(Math.random() * pool.length);
        setDisplayLetter(pool[randIdx]);
        soundEngine.play('card');
      } else {
        window.clearInterval(interval);
        setDisplayLetter(state.currentLetter);
        setIsWheelAnimating(false);
        soundEngine.play('safe');
      }
    }, 85);

    return () => window.clearInterval(interval);
  }, [state.phase, state.currentLetter, state.currentRound]);

  // Countdown timer + 10-second gentle audio alert
  useEffect(() => {
    if (state.phase !== 'writing') {
      setRemainingMs(0);
      lastBeepSecRef.current = null;
      return;
    }

    if (state.isPaused) {
      setRemainingMs(state.remainingMsWhenPaused ?? 0);
      return;
    }

    const effectiveEnd = state.roundEndsAt ?? turnDeadline;
    if (!effectiveEnd) return;

    const tick = () => {
      const rem = Math.max(0, effectiveEnd - Date.now());
      setRemainingMs(rem);
      const sec = Math.ceil(rem / 1000);
      if (sec > 0 && sec <= 10 && lastBeepSecRef.current !== sec) {
        lastBeepSecRef.current = sec;
        soundEngine.play('card');
      }
    };

    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [state.phase, state.isPaused, state.roundEndsAt, state.remainingMsWhenPaused, turnDeadline]);

  // Play win sound on finish
  useEffect(() => {
    if (state.phase === 'finished') {
      soundEngine.play('win');
    }
  }, [state.phase]);

  const handleToggleMute = () => {
    const nextMuted = soundEngine.toggleMute();
    setMuted(nextMuted);
  };

  const handleAnswerChange = (catId: string, val: string) => {
    const updated = { ...localAnswers, [catId]: val };
    setLocalAnswers(updated);

    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      onAction({ type: 'update_answers', answers: updated });
    }, 350);
  };

  const handleAnswerBlur = () => {
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    if (state.phase === 'writing' && !state.isPaused) {
      onAction({ type: 'update_answers', answers: localAnswers });
    }
  };

  const allFilled = useMemo(() => {
    return state.categories.every((c) => (localAnswers[c.id] ?? '').trim().length > 0);
  }, [state.categories, localAnswers]);

  const handleStopRound = () => {
    if (!allFilled || state.isPaused) return;
    if (syncTimerRef.current) {
      window.clearTimeout(syncTimerRef.current);
      syncTimerRef.current = null;
    }
    soundEngine.play('eat');
    onAction({ type: 'stop_round', answers: localAnswers });
  };

  const sortedLeaderboard = useMemo(() => {
    return [...state.players].sort((a, b) => b.score - a.score || a.seatIndex - b.seatIndex);
  }, [state.players]);

  const currentReviewCat: InsanHayawanCategory | undefined = state.categories[state.reviewCategoryIndex];
  const currentCatReview = currentReviewCat ? state.review[currentReviewCat.id] : undefined;

  const isUrgent = state.phase === 'writing' && !state.isPaused && remainingMs > 0 && remainingMs <= 10000;

  const handleToggleRule = (key: keyof InsanHayawanRules, value: boolean | string) => {
    onAction({ type: 'update_settings', patch: { [key]: value } });
  };

  const handleAddCustomCategory = () => {
    const trimmed = newCustomCatName.trim();
    if (!trimmed) return;
    const id = `custom_${Date.now()}`;
    const nextCustom: InsanHayawanCategory[] = [
      ...state.customCategories,
      { id, label: { ar: trimmed, en: trimmed }, isCore: false, isCustom: true },
    ];
    onAction({ type: 'update_settings', patch: {}, customCategories: nextCustom });
    setNewCustomCatName('');
  };

  const handleRemoveCustomCategory = (id: string) => {
    const nextCustom = state.customCategories.filter((c) => c.id !== id);
    onAction({ type: 'update_settings', patch: {}, customCategories: nextCustom });
  };

  return (
    <div className="ih-shell" dir={isAr ? 'rtl' : 'ltr'}>
      {/* Top Control Bar */}
      <div className="ih-topbar">
        <div className="ih-topbar-left">
          <span className="ih-badge">
            <Sparkles size={16} />
            {isAr ? `الجولة ${state.currentRound} / ${state.totalRounds}` : `Round ${state.currentRound} / ${state.totalRounds}`}
          </span>

          <span className="ih-badge ih-badge-accent">
            {isAr ? `الحرف: ${state.currentLetter}` : `Letter: ${state.currentLetter}`}
          </span>

          {state.phase === 'writing' && (
            <span className={`ih-timer ${isUrgent ? 'urgent' : ''} ${state.isPaused ? 'paused' : ''}`}>
              <Clock size={16} />
              {state.isPaused ? (isAr ? 'متوقف مؤقتاً' : 'Paused') : formatMs(remainingMs)}
            </span>
          )}
        </div>

        <div className="ih-topbar-actions">
          {isHost && state.phase === 'writing' && (
            <button
              type="button"
              className="ih-icon-btn"
              onClick={() => onAction({ type: 'toggle_pause' })}
            >
              {state.isPaused ? <Play size={15} /> : <Pause size={15} />}
              {state.isPaused ? (isAr ? 'استئناف' : 'Resume') : isAr ? 'إيقاف مؤقت' : 'Pause'}
            </button>
          )}

          {isHost && state.phase !== 'finished' && (
            <button
              type="button"
              className="ih-icon-btn"
              onClick={() => settingsDialogRef.current?.showModal()}
            >
              <Settings size={15} />
              {isAr ? 'الإعدادات' : 'Settings'}
            </button>
          )}

          <button
            type="button"
            className="ih-icon-btn"
            onClick={() => rulesDialogRef.current?.showModal()}
          >
            <BookOpen size={15} />
            {isAr ? 'القواعد' : 'Rules'}
          </button>

          <button type="button" className="ih-icon-btn" onClick={handleToggleMute}>
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            {muted ? (isAr ? 'صامت' : 'Muted') : isAr ? 'الصوت' : 'Sound'}
          </button>

          {isHost && (
            <button
              type="button"
              className="ih-icon-btn danger"
              onClick={() => onAction({ type: 'reset_scores' })}
              title={isAr ? 'إعادة ضبط النتائج والبدء من جديد' : 'Reset scores & restart'}
            >
              <RotateCcw size={15} />
              {isAr ? 'إعادة ضبط' : 'Reset'}
            </button>
          )}
          {(mode === 'local' || isHost) && (
            <button
              type="button"
              className="ih-icon-btn"
              onClick={() => {
                if (
                  mode === 'local' ||
                  window.confirm(isAr ? 'هل تريد الرجوع إلى الغرفة؟' : 'Return everyone to the lobby?')
                ) {
                  onReturnToLobby();
                }
              }}
              title={isAr ? 'الرجوع للغرفة' : 'Back to Room'}
            >
              <Home size={15} />
              {isAr ? 'الغرفة' : 'Lobby'}
            </button>
          )}
        </div>
      </div>

      {/* Used Letters Strip */}
      <div className="ih-used-letters">
        <span className="ih-used-letters-title">
          {isAr ? 'سجل الحروف المستخدمة:' : 'Used Letters:'}
        </span>
        {state.usedLetters.length === 0 ? (
          <span style={{ color: 'var(--text-muted)' }}>
            {isAr ? 'لم يُلعب أي حرف بعد' : 'None yet'}
          </span>
        ) : (
          state.usedLetters.map((letter) => (
            <span
              key={letter}
              className={`ih-letter-chip ${letter === state.currentLetter ? 'current' : ''}`}
            >
              {letter}
            </span>
          ))
        )}
      </div>

      {/* PHASE 1: SPINNING LETTER WHEEL */}
      {state.phase === 'spinning' && (
        <div className="ih-card ih-wheel-stage">
          <div style={{ fontSize: '1.05rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
            {isAr
              ? `جولة ${state.currentRound} من ${state.totalRounds} — حرف الجولة هو:`
              : `Round ${state.currentRound} of ${state.totalRounds} — Round letter:`}
          </div>

          <div className={`ih-letter-wheel ${isWheelAnimating ? 'spinning' : ''}`}>
            {displayLetter}
          </div>

          <div style={{ fontSize: '0.92rem', color: 'var(--text-muted)' }}>
            {isAr
              ? `الفئات النشطة (${state.categories.length}): ${state.categories.map((c) => c.label.ar).join(' · ')}`
              : `Active Categories (${state.categories.length}): ${state.categories.map((c) => c.label.en).join(' · ')}`}
          </div>

          {isHost ? (
            <div className="ih-wheel-actions">
              <button
                type="button"
                className="ih-icon-btn"
                disabled={isWheelAnimating}
                onClick={() => onAction({ type: 'respin_letter' })}
              >
                <RefreshCw size={16} />
                {isAr ? 'إعادة تدوير الحرف' : 'Respin Letter'}
              </button>
              <button
                type="button"
                className="ih-primary-btn"
                disabled={isWheelAnimating}
                onClick={() => onAction({ type: 'begin_writing' })}
              >
                <Play size={18} />
                {isAr ? 'ابدأ الجولة الآن!' : 'Start Round Now!'}
              </button>
            </div>
          ) : (
            <div style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              {isAr ? 'بانتظار المضيف لبدء الكتابة...' : 'Waiting for host to start writing...'}
            </div>
          )}
        </div>
      )}

      {/* PHASE 2: WRITING */}
      {state.phase === 'writing' && (
        <div className="ih-writing-layout">
          <div className="ih-card">
            {state.isPaused ? (
              <div className="ih-paused-banner">
                <Pause size={40} style={{ color: 'var(--accent)' }} />
                <h2 style={{ margin: 0 }}>{isAr ? 'اللعبة متوقفة مؤقتاً' : 'Game Paused'}</h2>
                <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
                  {isAr
                    ? 'تم إخفاء الخانات مؤقتاً حتى يستأنف المضيف الجولة.'
                    : 'Inputs are hidden until the host resumes.'}
                </p>
                {isHost && (
                  <button
                    type="button"
                    className="ih-primary-btn"
                    onClick={() => onAction({ type: 'toggle_pause' })}
                  >
                    <Play size={18} />
                    {isAr ? 'استئناف الجولة' : 'Resume Round'}
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="ih-categories-grid">
                  {state.categories.map((cat) => {
                    const val = localAnswers[cat.id] ?? '';
                    const trimmed = val.trim();
                    const validStart =
                      trimmed.length > 0 &&
                      startsWithTargetLetter(trimmed, state.currentLetter, state.rules);

                    return (
                      <div key={cat.id} className="ih-cat-field">
                        <div className="ih-cat-header">
                          <span>{isAr ? cat.label.ar : cat.label.en}</span>
                          {trimmed.length > 0 && (
                            <span className={`ih-cat-hint ${validStart ? 'ok' : 'warn'}`}>
                              {validStart
                                ? isAr
                                  ? `✓ يبدأ بـ ${state.currentLetter}`
                                  : `✓ Starts with ${state.currentLetter}`
                                : isAr
                                  ? `تنبيه: لا يبدأ بـ ${state.currentLetter}`
                                  : `Warn: doesn't start with ${state.currentLetter}`}
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          className="ih-input"
                          value={val}
                          placeholder={
                            isAr
                              ? `اكتب ${cat.label.ar} بحرف (${state.currentLetter})...`
                              : `${cat.label.en} starting with (${state.currentLetter})...`
                          }
                          onChange={(e) => handleAnswerChange(cat.id, e.target.value)}
                          onBlur={handleAnswerBlur}
                          autoComplete="off"
                        />
                      </div>
                    );
                  })}
                </div>

                <div style={{ marginTop: '1.1rem' }}>
                  <button
                    type="button"
                    className="ih-stop-btn"
                    disabled={!allFilled}
                    onClick={handleStopRound}
                  >
                    <StopCircle size={22} />
                    {allFilled
                      ? isAr
                        ? 'إيقاف / أتممت! (إنهاء الجولة للجميع)'
                        : 'STOP / DONE! (End Round for All)'
                      : isAr
                        ? 'املأ جميع الخانات لتفعيل زر "أتممت"'
                        : 'Fill all categories to enable Stop / Done'}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Players progress sidebar */}
          <div className="ih-players-sidebar">
            <div style={{ fontWeight: 700, fontSize: '0.95rem', marginBottom: '0.25rem' }}>
              {isAr ? 'اللاعبون والنقاط' : 'Players & Scores'}
            </div>
            {sortedLeaderboard.map((p) => {
              const filledCount =
                p.id === viewerPlayerId
                  ? state.categories.filter((c) => (localAnswers[c.id] ?? '').trim().length > 0).length
                  : state.submittedCountByPlayer[p.id] ?? 0;

              return (
                <div key={p.id} className={`ih-player-row ${p.id === viewerPlayerId ? 'me' : ''}`}>
                  <span>
                    {p.avatar} {p.name}
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {filledCount}/{state.categories.length}
                    </span>
                    <span style={{ fontWeight: 800, color: 'var(--accent)' }}>{p.score}</span>
                  </span>
                </div>
              );
            })}

            {isHost && (
              <button
                type="button"
                className="ih-icon-btn"
                style={{ marginTop: '0.5rem', justifyContent: 'center' }}
                onClick={() => onAction({ type: 'force_end_writing' })}
              >
                {isAr ? 'إنهاء وقت الكتابة الآن' : 'End Writing Now'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* PHASE 3: SEQUENTIAL CATEGORY-BY-CATEGORY REVIEW */}
      {state.phase === 'review' && currentReviewCat && currentCatReview && (
        <div className="ih-card">
          <div className="ih-stepper">
            {state.categories.map((cat, idx) => {
              const cls =
                idx === state.reviewCategoryIndex
                  ? 'active'
                  : idx < state.reviewCategoryIndex
                    ? 'done'
                    : '';
              return (
                <span key={cat.id} className={`ih-step-pill ${cls}`}>
                  {idx + 1}. {isAr ? cat.label.ar : cat.label.en}
                </span>
              );
            })}
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginTop: '1rem',
            }}
          >
            <h2 style={{ margin: 0 }}>
              {isAr
                ? `مراجعة فئة: ${currentReviewCat.label.ar} (حرف ${state.currentLetter})`
                : `Reviewing: ${currentReviewCat.label.en} (Letter ${state.currentLetter})`}
            </h2>
            {state.stoppedByPlayerId && (
              <span className="ih-badge ih-badge-accent">
                {isAr
                  ? `أوقفها: ${state.players.find((p) => p.id === state.stoppedByPlayerId)?.name ?? ''}`
                  : `Stopped by: ${state.players.find((p) => p.id === state.stoppedByPlayerId)?.name ?? ''}`}
              </span>
            )}
          </div>

          <div className="ih-review-grid">
            {state.players.map((p) => {
              const item = currentCatReview.answers[p.id];
              if (!item) return null;

              const myVote = item.votes[viewerPlayerId];
              const acceptCount = Object.values(item.votes).filter(Boolean).length;
              const rejectCount = Object.values(item.votes).filter((v) => !v).length;

              const myStar = state.bestAnswerStars[viewerPlayerId];
              const isStarredByMe =
                myStar?.categoryId === currentReviewCat.id && myStar?.targetPlayerId === p.id;
              const totalStars = Object.values(state.bestAnswerStars).filter(
                (s) => s.categoryId === currentReviewCat.id && s.targetPlayerId === p.id,
              ).length;

              const ptsClass = item.points === 10 ? 'p10' : item.points === 5 ? 'p5' : 'p0';

              return (
                <div
                  key={p.id}
                  className={`ih-review-card ${item.accepted ? 'accepted' : 'rejected'}`}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: 700 }}>
                      {p.avatar} {p.name}
                    </span>
                    <span className={`ih-pts-pill ${ptsClass}`}>
                      {item.points > 0 ? `+${item.points}` : '0'}{' '}
                      {item.points === 10
                        ? isAr
                          ? 'فريد'
                          : 'Unique'
                        : item.points === 5
                          ? isAr
                            ? 'مكرر'
                            : 'Duplicate'
                          : item.autoReason === 'empty'
                            ? isAr
                              ? 'فارغ'
                              : 'Empty'
                            : isAr
                              ? 'مرفوض'
                              : 'Rejected'}
                    </span>
                  </div>

                  <div className="ih-review-word">
                    <span>{item.rawText || (isAr ? '— بدون إجابة —' : '— No answer —')}</span>
                  </div>

                  {item.autoReason === 'wrong_letter' && (
                    <div style={{ fontSize: '0.78rem', color: 'var(--danger)', fontWeight: 600 }}>
                      {isAr
                        ? `تنبيه تلقائي: الكلمة لا تبدأ بحرف (${state.currentLetter})`
                        : `Auto-check: does not start with (${state.currentLetter})`}
                    </div>
                  )}

                  {item.autoReason !== 'empty' && (
                    <div className="ih-vote-row">
                      {state.rules.reviewMode === 'vote' && (
                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          <button
                            type="button"
                            className={`ih-vote-btn ${myVote === true ? 'active-accept' : ''}`}
                            onClick={() =>
                              onAction({
                                type: 'vote_answer',
                                categoryId: currentReviewCat.id,
                                targetPlayerId: p.id,
                                accept: true,
                              })
                            }
                          >
                            <Check size={14} /> {isAr ? 'قبول' : 'Accept'} ({acceptCount})
                          </button>
                          <button
                            type="button"
                            className={`ih-vote-btn ${myVote === false ? 'active-reject' : ''}`}
                            onClick={() =>
                              onAction({
                                type: 'vote_answer',
                                categoryId: currentReviewCat.id,
                                targetPlayerId: p.id,
                                accept: false,
                              })
                            }
                          >
                            <X size={14} /> {isAr ? 'رفض' : 'Reject'} ({rejectCount})
                          </button>
                        </div>
                      )}

                      {isHost && (
                        <button
                          type="button"
                          className="ih-vote-btn"
                          onClick={() =>
                            onAction({
                              type: 'host_override_answer',
                              categoryId: currentReviewCat.id,
                              targetPlayerId: p.id,
                              accept: !item.accepted,
                            })
                          }
                          title={isAr ? 'حسم المضيف (تبديل القبول/الرفض)' : 'Host toggle accept/reject'}
                        >
                          {item.accepted
                            ? isAr
                              ? 'حسم: رفض'
                              : 'Host: Reject'
                            : isAr
                              ? 'حسم: قبول'
                              : 'Host: Accept'}
                        </button>
                      )}

                      {item.accepted && (
                        <button
                          type="button"
                          className={`ih-vote-btn ${isStarredByMe ? 'active-star' : ''}`}
                          onClick={() =>
                            onAction({
                              type: 'star_best_answer',
                              categoryId: currentReviewCat.id,
                              targetPlayerId: p.id,
                            })
                          }
                          title={isAr ? 'تصويت كأفضل إجابة في الجولة' : 'Star as Best Answer'}
                        >
                          <Star size={14} /> {totalStars > 0 ? totalStars : ''}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="ih-review-nav">
            {isHost ? (
              <>
                <button
                  type="button"
                  className="ih-icon-btn"
                  disabled={state.reviewCategoryIndex === 0}
                  onClick={() => onAction({ type: 'prev_review_category' })}
                >
                  {isAr ? 'الفئة السابقة' : 'Previous Category'}
                </button>
                <button
                  type="button"
                  className="ih-primary-btn"
                  onClick={() => onAction({ type: 'next_review_category' })}
                >
                  {state.reviewCategoryIndex < state.categories.length - 1
                    ? isAr
                      ? 'الفئة التالية ←'
                      : 'Next Category →'
                    : isAr
                      ? 'اعتماد النقاط وإنهاء الجولة ✓'
                      : 'Finalize Round Scores ✓'}
                </button>
              </>
            ) : (
              <div style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                {isAr
                  ? 'صوّتوا على الإجابات — المضيف ينقلنا للفئة التالية.'
                  : 'Vote on answers — host advances to the next category.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHASE 4: ROUND SUMMARY */}
      {state.phase === 'round_summary' && (
        <div className="ih-card">
          <h2 style={{ marginTop: 0 }}>
            {isAr
              ? `نتائج الجولة ${state.currentRound} (حرف ${state.currentLetter})`
              : `Round ${state.currentRound} Results (Letter ${state.currentLetter})`}
          </h2>

          <div className="ih-leaderboard">
            {sortedLeaderboard.map((p, idx) => (
              <div key={p.id} className={`ih-leader-row ${idx === 0 ? 'first' : ''}`}>
                <span style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <span>#{idx + 1}</span>
                  <span>{p.avatar}</span>
                  <span>{p.name}</span>
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ color: 'var(--success)', fontWeight: 700 }}>
                    +{p.roundScore} {isAr ? 'نقطة' : 'pts'}
                  </span>
                  <span style={{ fontWeight: 800, fontSize: '1.1rem', color: 'var(--accent)' }}>
                    {p.score}
                  </span>
                </span>
              </div>
            ))}
          </div>

          {state.roundHistory[state.roundHistory.length - 1]?.bestAnswer && (
            <div className="ih-best-answer-box">
              <div>
                <div style={{ fontWeight: 800, color: 'var(--accent)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Star size={18} />
                  {isAr ? 'أفضل إجابة في هذه الجولة:' : 'Best Answer of the Round:'}
                </div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '0.25rem' }}>
                  {state.roundHistory[state.roundHistory.length - 1].bestAnswer!.word} —{' '}
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
                    {state.roundHistory[state.roundHistory.length - 1].bestAnswer!.playerName} (
                    {isAr
                      ? state.roundHistory[state.roundHistory.length - 1].bestAnswer!.categoryLabel.ar
                      : state.roundHistory[state.roundHistory.length - 1].bestAnswer!.categoryLabel.en}
                    )
                  </span>
                </div>
              </div>
            </div>
          )}

          <div style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'flex-end' }}>
            {isHost ? (
              <button
                type="button"
                className="ih-primary-btn"
                onClick={() => onAction({ type: 'next_round' })}
              >
                <Play size={18} />
                {isAr ? `بدء الجولة ${state.currentRound + 1}` : `Start Round ${state.currentRound + 1}`}
              </button>
            ) : (
              <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                {isAr ? 'بانتظار المضيف لبدء الجولة التالية...' : 'Waiting for host to start next round...'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* PHASE 5: FINISHED */}
      {state.phase === 'finished' && (
        <div className="ih-card">
          <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
            <Trophy size={44} style={{ color: 'var(--accent)' }} />
            <h1 style={{ margin: '0.4rem 0 0.2rem' }}>
              {isAr ? 'انتهت اللعبة! الترتيب النهائي' : 'Game Over! Final Standings'}
            </h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              {isAr
                ? `الفائز: ${sortedLeaderboard[0]?.avatar ?? ''} ${sortedLeaderboard[0]?.name ?? ''} بـ ${sortedLeaderboard[0]?.score ?? 0} نقطة`
                : `Winner: ${sortedLeaderboard[0]?.avatar ?? ''} ${sortedLeaderboard[0]?.name ?? ''} with ${sortedLeaderboard[0]?.score ?? 0} pts`}
            </p>
          </div>

          <div className="ih-leaderboard">
            {sortedLeaderboard.map((p, idx) => (
              <div key={p.id} className={`ih-leader-row ${idx === 0 ? 'first' : ''}`}>
                <span style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Award size={18} style={{ color: idx === 0 ? 'var(--accent)' : 'var(--text-muted)' }} />
                  <span>#{idx + 1}</span>
                  <span>{p.avatar}</span>
                  <span>{p.name}</span>
                </span>
                <span style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--accent)' }}>
                  {p.score} {isAr ? 'نقطة' : 'pts'}
                </span>
              </div>
            ))}
          </div>

          <h3 style={{ marginTop: '1.5rem', marginBottom: '0.5rem' }}>
            {isAr ? 'أفضل إجابة في كل جولة' : 'Best Answer in Each Round'}
          </h3>
          <div className="ih-history-grid">
            {state.roundHistory.map((h) => (
              <div key={h.roundNumber} className="ih-history-card">
                <div style={{ fontWeight: 700, color: 'var(--accent)' }}>
                  {isAr ? `الجولة ${h.roundNumber} (حرف ${h.letter})` : `Round ${h.roundNumber} (${h.letter})`}
                </div>
                {h.bestAnswer ? (
                  <>
                    <div style={{ fontSize: '1.05rem', fontWeight: 800 }}>{h.bestAnswer.word}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                      {h.bestAnswer.playerName} ·{' '}
                      {isAr ? h.bestAnswer.categoryLabel.ar : h.bestAnswer.categoryLabel.en}
                    </div>
                  </>
                ) : (
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                    {isAr ? 'لا توجد إجابات مقبولة' : 'No accepted answers'}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={{ marginTop: '1.5rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            {isHost && (
              <button type="button" className="ih-primary-btn" onClick={onPlayAgain}>
                <RefreshCw size={18} />
                {isAr ? 'لعب مباراة جديدة' : 'Play Again'}
              </button>
            )}
            <button type="button" className="ih-icon-btn" onClick={onReturnToLobby}>
              {isAr ? 'العودة إلى اللوبي' : 'Return to Lobby'}
            </button>
          </div>
        </div>
      )}

      {/* RULES DIALOG */}
      <dialog ref={rulesDialogRef} className="ih-dialog" aria-labelledby="ih-rules-title">
        <div className="ih-dialog-header">
          <h2 id="ih-rules-title" style={{ margin: 0 }}>
            {isAr ? 'قواعد لعبة إنسان حيوان نبات جماد بلاد' : 'Game Rules'}
          </h2>
          <button
            type="button"
            className="ih-icon-btn"
            onClick={() => rulesDialogRef.current?.close()}
          >
            <X size={16} />
          </button>
        </div>
        <ul style={{ margin: 0, paddingInlineStart: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.6rem', lineHeight: 1.6 }}>
          <li>
            {isAr
              ? 'تدور عجلة الحروف لاختيار حرف الجولة (مع استبعاد الحروف المستخدمة أو الصعبة حسب الإعدادات).'
              : 'The wheel picks a round letter (excluding used or rare letters per settings).'}
          </li>
          <li>
            {isAr
              ? 'يكتب كل لاعب كلمة تبدأ بنفس الحرف في كل فئة قبل انتهاء الوقت.'
              : 'Each player writes a word starting with that letter for each category before time runs out.'}
          </li>
          <li>
            {isAr
              ? 'أول لاعب يملأ جميع الخانات يمكنه الضغط على "إيقاف / أتممت" لإنهاء الجولة فوراً للجميع.'
              : 'The first player to fill all categories can press Stop / Done to end the round immediately.'}
          </li>
          <li>
            {isAr
              ? 'النقاط: 10 نقاط للكلمة الصحيحة الفريدة، 5 نقاط للكلمة الصحيحة المكررة، و0 للخاطئة أو الفارغة.'
              : 'Scoring: 10 pts for a unique valid word, 5 pts for a duplicate valid word, 0 for invalid/empty.'}
          </li>
        </ul>
      </dialog>

      {/* IN-GAME SETTINGS DIALOG (HOST) */}
      <dialog ref={settingsDialogRef} className="ih-dialog" aria-labelledby="ih-settings-title">
        <div className="ih-dialog-header">
          <h2 id="ih-settings-title" style={{ margin: 0 }}>
            {isAr ? 'إعدادات اللعبة والفئات' : 'Game & Category Settings'}
          </h2>
          <button
            type="button"
            className="ih-icon-btn"
            onClick={() => settingsDialogRef.current?.close()}
          >
            <X size={16} />
          </button>
        </div>

        <div className="ih-settings-list">
          <div className="ih-setting-row">
            <span>{isAr ? 'مدة الجولة' : 'Round Duration'}</span>
            <select
              className="ih-input"
              style={{ width: 'auto' }}
              value={state.rules.roundDurationSeconds}
              onChange={(e) => handleToggleRule('roundDurationSeconds', e.target.value)}
            >
              <option value="45">{isAr ? '45 ثانية' : '45s'}</option>
              <option value="60">{isAr ? '60 ثانية' : '60s'}</option>
              <option value="90">{isAr ? '90 ثانية' : '90s'}</option>
              <option value="120">{isAr ? '120 ثانية' : '120s'}</option>
            </select>
          </div>

          <div className="ih-setting-row">
            <span>{isAr ? 'عدد الجولات' : 'Total Rounds'}</span>
            <select
              className="ih-input"
              style={{ width: 'auto' }}
              value={state.rules.roundCount}
              onChange={(e) => handleToggleRule('roundCount', e.target.value)}
            >
              <option value="5">5</option>
              <option value="7">7</option>
              <option value="10">10</option>
              <option value="12">12</option>
            </select>
          </div>

          {(
            [
              ['excludeRareLetters', isAr ? 'استبعاد الحروف الصعبة (ذ، ض، ظ، غ)' : 'Exclude Rare Letters'],
              ['excludeUsedLetters', isAr ? 'استبعاد الحروف المستخدمة' : 'Exclude Used Letters'],
              ['lenientHamza', isAr ? 'تساهل الهمزات (أ/إ/آ، ى/ي، ة/هـ)' : 'Lenient Hamza & Alef'],
              ['ignoreAlPrefix', isAr ? 'تجاهل (الـ) التعريف' : 'Ignore الـ Prefix'],
              ['includeProfession', isAr ? 'فئة إضافية: مهنة' : 'Extra: Profession'],
              ['includeFood', isAr ? 'فئة إضافية: أكلة' : 'Extra: Food'],
              ['includeBrand', isAr ? 'فئة إضافية: ماركة' : 'Extra: Brand'],
              ['includeColor', isAr ? 'فئة إضافية: لون' : 'Extra: Color'],
              ['includeMedia', isAr ? 'فئة إضافية: فيلم / مسلسل' : 'Extra: Movie / Show'],
            ] as Array<[keyof InsanHayawanRules, string]>
          ).map(([key, label]) => (
            <label key={key} className="ih-setting-row" style={{ cursor: 'pointer' }}>
              <span>{label}</span>
              <input
                type="checkbox"
                checked={Boolean(state.rules[key])}
                onChange={(e) => handleToggleRule(key, e.target.checked)}
              />
            </label>
          ))}

          <div style={{ padding: '0.6rem 0.75rem', borderRadius: 'var(--radius-sm)', background: 'var(--bg-elevated)' }}>
            <div style={{ fontWeight: 700, marginBottom: '0.35rem' }}>
              {isAr ? 'فئات مخصصة إضافية' : 'Custom Categories'}
            </div>
            <div className="ih-custom-cat-row">
              <input
                type="text"
                className="ih-input"
                value={newCustomCatName}
                placeholder={isAr ? 'مثلاً: عاصمة، رياضة...' : 'e.g. Capital, Sport...'}
                onChange={(e) => setNewCustomCatName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddCustomCategory();
                }}
              />
              <button type="button" className="ih-icon-btn" onClick={handleAddCustomCategory}>
                <Plus size={16} />
                {isAr ? 'إضافة' : 'Add'}
              </button>
            </div>
            {state.customCategories.length > 0 && (
              <div className="ih-custom-cat-chips">
                {state.customCategories.map((c) => (
                  <span key={c.id} className="ih-badge">
                    {c.label.ar}
                    <button
                      type="button"
                      onClick={() => handleRemoveCustomCategory(c.id)}
                      style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', padding: 0, display: 'inline-flex' }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
};
