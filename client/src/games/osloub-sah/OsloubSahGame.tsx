import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Eye,
  EyeOff,
  Gavel,
  HelpCircle,
  Home,
  MessageSquare,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  Users,
  Vote,
  XCircle,
} from 'lucide-react';
import {
  OSLOU_CATEGORY_LABELS,
  type OsloubSahAction,
  type SanitizedOsloubSahState,
} from '@al7bayb/shared';
import { osloubAudio } from './osloubAudio';
import '../../styles/osloub-sah.css';

export interface OsloubSahGameProps {
  mode: 'online' | 'local';
  state: SanitizedOsloubSahState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  onAction: (action: OsloubSahAction) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const OsloubSahGame: React.FC<OsloubSahGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  isHost,
  turnDeadline,
  onAction,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [miniSecretOpen, setMiniSecretOpen] = useState(false);
  const [localVotingUnlocked, setLocalVotingUnlocked] = useState(false);
  const [revealStep, setRevealStep] = useState<'votes' | 'truth'>('votes');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showRulesModal, setShowRulesModal] = useState(false);

  const lastTickSecRef = useRef<number | null>(null);
  const timeoutFiredRef = useRef<string | null>(null);

  const playersById = useMemo(() => {
    const map = new Map(state.players.map((p) => [p.id, p]));
    return map;
  }, [state.players]);

  const sortedLeaderboard = useMemo(() => {
    return [...state.players].sort((a, b) => b.score - a.score);
  }, [state.players]);

  const myAssignment = useMemo(() => {
    return state.round.assignments.find((a) => a.playerId === viewerPlayerId) ?? null;
  }, [state.round.assignments, viewerPlayerId]);

  const viewerPlayer = playersById.get(viewerPlayerId) ?? state.players[0];

  // Reset card flip when active viewer or round or phase changes
  useEffect(() => {
    setIsCardFlipped(false);
    setLocalVotingUnlocked(false);
    setMiniSecretOpen(false);
  }, [state.currentRound, state.phase, viewerPlayerId]);

  // Dramatic 2-stage reveal animation + audio
  useEffect(() => {
    if (state.phase !== 'reveal') {
      setRevealStep('votes');
      return;
    }
    setRevealStep('votes');
    osloubAudio.playSuspense();

    const timer = window.setTimeout(() => {
      setRevealStep('truth');
      osloubAudio.playTruthReveal();
    }, 1100);

    return () => window.clearTimeout(timer);
  }, [state.phase, state.currentRound]);

  // Discussion countdown timer & audio ticks + gavel
  const effectiveDeadline = useMemo(() => {
    if (state.phase !== 'discussion') return null;
    if (turnDeadline && turnDeadline > 0) return turnDeadline;
    const secs = Number(state.rules.discussionSeconds) || (state.rules.discussionMode === 'per_player' ? 30 : 180);
    return state.phaseStartedAt + secs * 1000;
  }, [state.phase, state.phaseStartedAt, state.rules.discussionMode, state.rules.discussionSeconds, turnDeadline]);

  useEffect(() => {
    if (state.phase !== 'discussion' || !effectiveDeadline) {
      lastTickSecRef.current = null;
      return;
    }

    const tick = () => {
      const current = Date.now();
      setNowMs(current);
      const remSec = Math.max(0, Math.ceil((effectiveDeadline - current) / 1000));

      if (remSec > 0 && remSec <= 15 && lastTickSecRef.current !== remSec) {
        lastTickSecRef.current = remSec;
        osloubAudio.playTick(remSec <= 5);
      }

      if (remSec === 0) {
        const key = `${state.currentRound}_${state.round.currentSpeakerIndex}`;
        if (timeoutFiredRef.current !== key) {
          timeoutFiredRef.current = key;
          osloubAudio.playGavel();
          if (mode === 'local') {
            if (state.rules.discussionMode === 'per_player') {
              onAction({ type: 'next_speaker' });
            } else {
              onAction({ type: 'start_voting' });
            }
          }
        }
      }
    };

    tick();
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [
    state.phase,
    state.currentRound,
    state.round.currentSpeakerIndex,
    state.rules.discussionMode,
    effectiveDeadline,
    mode,
    onAction,
  ]);

  const remainingMs = effectiveDeadline ? Math.max(0, effectiveDeadline - nowMs) : 0;
  const isUrgent = state.phase === 'discussion' && remainingMs > 0 && remainingMs <= 10000;

  const currentSpeakerId = state.round.speakerOrder[state.round.currentSpeakerIndex] ?? null;
  const currentSpeaker = currentSpeakerId ? playersById.get(currentSpeakerId) : null;

  const categoryLabel = OSLOU_CATEGORY_LABELS[state.round.category]?.ar ?? state.round.category;
  const isHostOrLocal = mode === 'local' || isHost;

  const handleFlipReveal = () => {
    osloubAudio.playCardFlip();
    setIsCardFlipped(true);
  };

  const handleLocalHideAndPass = () => {
    osloubAudio.playCardFlip();
    setIsCardFlipped(false);
    onAction({ type: 'mark_ready', playerId: viewerPlayerId });
  };

  const handleOnlineMarkReady = () => {
    onAction({ type: 'mark_ready' });
  };

  const handleCastVote = (targetPlayerId: string) => {
    if (targetPlayerId === viewerPlayerId) return;
    osloubAudio.playCardFlip();
    if (mode === 'local') {
      setLocalVotingUnlocked(false);
      onAction({ type: 'cast_vote', voterId: viewerPlayerId, targetPlayerId });
    } else {
      onAction({ type: 'cast_vote', targetPlayerId });
    }
  };

  const votesByTarget = useMemo(() => {
    const map = new Map<string, string[]>();
    if (!state.round.votes) return map;
    for (const [voterId, targetId] of Object.entries(state.round.votes)) {
      const list = map.get(targetId) ?? [];
      list.push(voterId);
      map.set(targetId, list);
    }
    return map;
  }, [state.round.votes]);

  const deltaByPlayer = useMemo(() => {
    return new Map(state.round.roundDeltas.map((d) => [d.playerId, d]));
  }, [state.round.roundDeltas]);

  return (
    <section className="osloub-arena" dir="rtl" aria-label="ساحة لعبة أسلوب صح وفكرة غلط">
      {/* Top HUD */}
      <header className="osloub-hud">
        <div className="osloub-hud-brand">
          <span className="osloub-round-pill">
            <Sparkles size={15} />
            <span>
              الجولة {state.currentRound} من {state.totalRounds}
            </span>
          </span>
          <span className="osloub-category-pill">{categoryLabel}</span>
        </div>

        <div className="osloub-hud-actions">
          <button
            type="button"
            className="osloub-icon-btn"
            onClick={() => setShowRulesModal(true)}
            aria-label="عرض قوانين اللعبة"
          >
            <HelpCircle size={17} />
            <span>القوانين</span>
          </button>
          {isHostOrLocal && (
            <button
              type="button"
              className="osloub-icon-btn"
              onClick={() => {
                if (
                  mode === 'local' ||
                  window.confirm('هل تريد الرجوع إلى الغرفة؟')
                ) {
                  onReturnToLobby();
                }
              }}
              aria-label="الرجوع للغرفة"
            >
              <Home size={17} />
              <span>الغرفة</span>
            </button>
          )}
        </div>
      </header>

      <div className="osloub-stage">
        {/* Question Card (shown in all active phases except finished) */}
        {state.phase !== 'finished' && (
          <div className="osloub-question-card">
            <div className="osloub-question-label">
              <MessageSquare size={15} />
              <span>سؤال المناظرة</span>
            </div>
            <h2 className="osloub-question-text">{state.round.question}</h2>
          </div>
        )}

        {/* PHASE 1: DISTRIBUTE SECRET ANSWERS */}
        {state.phase === 'distribute' && (
          <div
            style={{
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 16,
            }}
          >
            {mode === 'local' ? (
              <div className="osloub-flip-scene">
                <div
                  key={`local-card-${state.currentRound}-${viewerPlayerId}`}
                  className={`osloub-flip-card ${isCardFlipped ? 'is-flipped' : ''}`}
                >
                  {/* Front: Pass the device */}
                  <div className="osloub-flip-face osloub-flip-front" aria-hidden={isCardFlipped}>
                    <div style={{ fontSize: '2.4rem' }} aria-hidden="true">
                      {viewerPlayer?.avatar ?? '🎭'}
                    </div>
                    <h3 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900 }}>
                      مرّر الجهاز إلى <span style={{ color: '#fbbf24' }}>{viewerPlayer?.name}</span>
                    </h3>
                    <p style={{ margin: 0, color: '#cbd5e1', fontSize: '0.95rem' }}>
                      تأكد أن لا أحد ينظر إلى الشاشة سواك قبل كشف ملفك السري.
                    </p>
                    <button
                      type="button"
                      className="osloub-btn-primary"
                      onClick={handleFlipReveal}
                      tabIndex={isCardFlipped ? -1 : 0}
                    >
                      <Eye size={18} />
                      <span>اضغط لكشف إجابتك</span>
                    </button>
                  </div>

                  {/* Back: Secret Answer */}
                  <div
                    className={`osloub-flip-face osloub-flip-back ${
                      myAssignment?.isCorrect ? 'is-truth' : 'is-bluff'
                    }`}
                    aria-hidden={!isCardFlipped}
                  >
                    {isCardFlipped && (
                      <>
                        <span
                          className={`osloub-secret-badge ${
                            myAssignment?.isCorrect ? 'is-truth' : 'is-bluff'
                          }`}
                        >
                          {myAssignment?.isCorrect ? (
                            <>
                              <CheckCircle2 size={18} />
                              <span>إجابتك صحيحة ✅</span>
                            </>
                          ) : (
                            <>
                              <XCircle size={18} />
                              <span>إجابتك خاطئة ❌ - حاول إقناعهم!</span>
                            </>
                          )}
                        </span>

                        <div className="osloub-secret-answer">{myAssignment?.answer}</div>

                        <p style={{ margin: 0, fontSize: '0.88rem', color: '#e2e8f0' }}>
                          {myAssignment?.isCorrect
                            ? 'أقنعهم بهدوء وثقة دون أن تبدو مبالغاً!'
                            : 'ألّف تبريراً ذكياً ومنطقياً لتخدعهم ويصوّتوا لك!'}
                        </p>

                        <button
                          type="button"
                          className="osloub-btn-ghost"
                          onClick={handleLocalHideAndPass}
                        >
                          <EyeOff size={17} />
                          <span>إخفاء وتمرير للاعب التالي</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ) : (
              /* Online Mode: Secret Case File on player's own screen */
              <>
                <div className="osloub-flip-scene">
                  <div className={`osloub-flip-card ${isCardFlipped ? 'is-flipped' : ''}`}>
                    <div className="osloub-flip-face osloub-flip-front">
                      <ShieldAlert size={36} color="#fbbf24" />
                      <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900 }}>
                        ملفك السري جاهز، {viewerPlayer?.name}
                      </h3>
                      <p style={{ margin: 0, color: '#cbd5e1', fontSize: '0.92rem' }}>
                        افتح بطاقتك لمعرفة إجابتك وهل هي الحقيقة أم خدعة ذكية.
                      </p>
                      <button
                        type="button"
                        className="osloub-btn-primary"
                        onClick={handleFlipReveal}
                      >
                        <Eye size={18} />
                        <span>كشف إجابتي السرية</span>
                      </button>
                    </div>

                    <div
                      className={`osloub-flip-face osloub-flip-back ${
                        myAssignment?.isCorrect ? 'is-truth' : 'is-bluff'
                      }`}
                    >
                      <span
                        className={`osloub-secret-badge ${
                          myAssignment?.isCorrect ? 'is-truth' : 'is-bluff'
                        }`}
                      >
                        {myAssignment?.isCorrect ? (
                          <>
                            <CheckCircle2 size={18} />
                            <span>إجابتك صحيحة ✅</span>
                          </>
                        ) : (
                          <>
                            <XCircle size={18} />
                            <span>إجابتك خاطئة ❌ - حاول إقناعهم!</span>
                          </>
                        )}
                      </span>

                      <div className="osloub-secret-answer">{myAssignment?.answer}</div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
                        <button
                          type="button"
                          className="osloub-btn-ghost"
                          onClick={() => {
                            osloubAudio.playCardFlip();
                            setIsCardFlipped(false);
                          }}
                        >
                          <EyeOff size={16} />
                          <span>إخفاء سريع</span>
                        </button>

                        {!state.round.readyPlayerIds.includes(viewerPlayerId) && (
                          <button
                            type="button"
                            className="osloub-btn-emerald"
                            onClick={handleOnlineMarkReady}
                          >
                            <CheckCircle2 size={17} />
                            <span>جاهز للنقاش</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 12,
                  }}
                >
                  <span className="osloub-category-pill">
                    <Users size={15} />
                    <span>
                      جاهزون للنقاش: {state.round.readyPlayerIds.length} / {state.players.length}
                    </span>
                  </span>

                  {isHost && (
                    <button
                      type="button"
                      className="osloub-btn-primary"
                      onClick={() => onAction({ type: 'start_discussion' })}
                    >
                      <span>بدء النقاش الآن</span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}

        {/* PHASE 2: DISCUSSION & PITCH */}
        {state.phase === 'discussion' && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {/* Online mode mini secret reminder with quick hide */}
            {mode === 'online' && myAssignment && (
              <div className="osloub-mini-secret">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontWeight: 800, color: '#fbbf24' }}>بطاقتك السرية:</span>
                  {miniSecretOpen ? (
                    <span
                      className={`osloub-secret-badge ${
                        myAssignment.isCorrect ? 'is-truth' : 'is-bluff'
                      }`}
                      style={{ padding: '4px 12px', fontSize: '0.85rem' }}
                    >
                      {myAssignment.isCorrect ? 'صحيحة ✅' : 'خاطئة ❌ (اقنعهم!)'} — {myAssignment.answer}
                    </span>
                  ) : (
                    <span style={{ color: '#94a3b8', fontSize: '0.9rem' }}>مخفية لحماية الخصوصية</span>
                  )}
                </div>
                <button
                  type="button"
                  className="osloub-icon-btn"
                  onClick={() => {
                    osloubAudio.playCardFlip();
                    setMiniSecretOpen((v) => !v);
                  }}
                >
                  {miniSecretOpen ? <EyeOff size={16} /> : <Eye size={16} />}
                  <span>{miniSecretOpen ? 'إخفاء سريع' : 'تذكير بإجابتي'}</span>
                </button>
              </div>
            )}

            {/* Timer & Turn Spotlight */}
            <div className="osloub-timer-panel" aria-live="polite">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Clock size={24} color={isUrgent ? '#f87171' : '#fbbf24'} />
                <div>
                  <div style={{ fontSize: '0.8rem', color: '#cbd5e1', fontWeight: 700 }}>
                    {state.rules.discussionMode === 'per_player'
                      ? 'مؤقت المتحدث الحالي'
                      : 'مؤقت النقاش المفتوح'}
                  </div>
                  <div className={`osloub-timer-digits ${isUrgent ? 'is-urgent' : ''}`}>
                    {formatTimer(remainingMs)}
                  </div>
                </div>
              </div>

              {state.rules.discussionMode === 'per_player' && currentSpeaker && (
                <div className="osloub-speaker-spotlight">
                  <span>{currentSpeaker.avatar}</span>
                  <span>
                    الدور الآن لـ: {currentSpeaker.name} ({state.round.currentSpeakerIndex + 1}/
                    {state.round.speakerOrder.length})
                  </span>
                </div>
              )}

              {isHostOrLocal && (
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {state.rules.discussionMode === 'per_player' && (
                    <button
                      type="button"
                      className="osloub-btn-primary"
                      onClick={() => onAction({ type: 'next_speaker' })}
                    >
                      <span>
                        {state.round.currentSpeakerIndex + 1 >= state.round.speakerOrder.length
                          ? 'إنهاء الأدوار وبدء التصويت'
                          : 'المتحدث التالي'}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="osloub-btn-emerald"
                    onClick={() => {
                      osloubAudio.playGavel();
                      onAction({ type: 'start_voting' });
                    }}
                  >
                    <Gavel size={17} />
                    <span>بدء التصويت الآن</span>
                  </button>
                </div>
              )}
            </div>

            {/* All Players' Answers Displayed for Debate */}
            <div className={`osloub-answers-grid ${state.round.assignments.length === 4 ? 'is-four' : ''}`}>
              {state.round.assignments.map((a) => {
                const owner = playersById.get(a.playerId);
                const isSpeaker =
                  state.rules.discussionMode === 'per_player' && a.playerId === currentSpeakerId;
                return (
                  <div
                    key={a.playerId}
                    className={`osloub-answer-card ${isSpeaker ? 'is-active-speaker' : ''}`}
                  >
                    <div className="osloub-answer-owner">
                      <span className="osloub-owner-info">
                        <span>{owner?.avatar ?? '🎭'}</span>
                        <span>{owner?.name}</span>
                      </span>
                      {isSpeaker && (
                        <span className="osloub-delta-badge">يتحدث الآن 🎙️</span>
                      )}
                    </div>
                    <div className="osloub-answer-body">{a.answer}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* PHASE 3: VOTING */}
        {state.phase === 'voting' && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'center' }}>
            {mode === 'local' && !localVotingUnlocked ? (
              <div className="osloub-flip-scene">
                <div className="osloub-flip-face osloub-flip-front">
                  <Vote size={38} color="#fbbf24" />
                  <h3 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900 }}>
                    حان دور التصويت: <span style={{ color: '#fbbf24' }}>{viewerPlayer?.name}</span>
                  </h3>
                  <p style={{ margin: 0, color: '#cbd5e1', fontSize: '0.94rem' }}>
                    مرّر الجهاز إلى {viewerPlayer?.name} ليختار سراً الإجابة التي يظن أنها صحيحة.
                  </p>
                  <button
                    type="button"
                    className="osloub-btn-primary"
                    onClick={() => {
                      osloubAudio.playCardFlip();
                      setLocalVotingUnlocked(true);
                    }}
                  >
                    <Vote size={18} />
                    <span>اضغط للتصويت سراً</span>
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    gap: 10,
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#fde68a' }}>
                    {mode === 'local'
                      ? `${viewerPlayer?.name}: اختر الإجابة التي اقتنعت أنها الصحيحة`
                      : state.round.myVoteTargetId
                        ? 'تم تسجيل صوتك! بانتظار تصويت بقية اللاعبين...'
                        : 'اختر الإجابة التي تظن أنها الصحيحة الحقيقية:'}
                  </div>
                  <span className="osloub-category-pill">
                    تم التصويت: {state.round.votedPlayerIds.length} / {state.players.length}
                  </span>
                </div>

                <div className={`osloub-answers-grid ${state.round.assignments.length === 4 ? 'is-four' : ''}`}>
                  {state.round.assignments.map((a) => {
                    const owner = playersById.get(a.playerId);
                    const isOwnAnswer = a.playerId === viewerPlayerId;
                    const isSelected = state.round.myVoteTargetId === a.playerId;
                    const alreadyVotedOnline = mode === 'online' && state.round.myVoteTargetId !== null;

                    return (
                      <button
                        key={a.playerId}
                        type="button"
                        disabled={isOwnAnswer || alreadyVotedOnline}
                        onClick={() => handleCastVote(a.playerId)}
                        className={`osloub-answer-card ${isSelected ? 'is-selected-vote' : ''}`}
                      >
                        <div className="osloub-answer-owner">
                          <span className="osloub-owner-info">
                            <span>{owner?.avatar ?? '🎭'}</span>
                            <span>{owner?.name}</span>
                          </span>
                          {isOwnAnswer && (
                            <span
                              style={{
                                fontSize: '0.78rem',
                                color: '#94a3b8',
                                fontWeight: 700,
                              }}
                            >
                              إجابتك (لا تصوّت لنفسك)
                            </span>
                          )}
                          {isSelected && (
                            <span className="osloub-delta-badge">اختيارك ✓</span>
                          )}
                        </div>
                        <div className="osloub-answer-body">{a.answer}</div>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* PHASE 4: DRAMATIC REVEAL & ROUND LEADERBOARD */}
        {state.phase === 'reveal' && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div
              style={{
                textAlign: 'center',
                fontWeight: 900,
                fontSize: '1.15rem',
                color: revealStep === 'votes' ? '#fde68a' : '#6ee7b7',
              }}
              aria-live="polite"
            >
              {revealStep === 'votes'
                ? 'جاري كشف أصوات اللاعبين...'
                : '✨ الحقيقة الكاملة ونقاط الجولة ✨'}
            </div>

            <div className={`osloub-answers-grid ${state.round.assignments.length === 4 ? 'is-four' : ''}`}>
              {state.round.assignments.map((a) => {
                const owner = playersById.get(a.playerId);
                const voters = votesByTarget.get(a.playerId) ?? [];
                const delta = deltaByPlayer.get(a.playerId);
                const showTruthColors = revealStep === 'truth';

                return (
                  <div
                    key={a.playerId}
                    className={`osloub-answer-card ${
                      showTruthColors
                        ? a.isCorrect
                          ? 'is-reveal-truth'
                          : 'is-reveal-bluff'
                        : ''
                    }`}
                  >
                    <div className="osloub-answer-owner">
                      <span className="osloub-owner-info">
                        <span>{owner?.avatar ?? '🎭'}</span>
                        <span>{owner?.name}</span>
                      </span>
                      {showTruthColors && delta && delta.delta > 0 && (
                        <span className="osloub-delta-badge">+{delta.delta} نقطة</span>
                      )}
                    </div>

                    <div className="osloub-answer-body">{a.answer}</div>

                    {showTruthColors && (
                      <div style={{ fontSize: '0.84rem', fontWeight: 800 }}>
                        {a.isCorrect ? (
                          <span style={{ color: '#6ee7b7' }}>✅ الإجابة الصحيحة الحقيقية!</span>
                        ) : (
                          <span style={{ color: '#fca5a5' }}>
                            ❌ إجابة مخادعة
                            {delta && delta.fooledCount > 0
                              ? ` — خدع ${delta.fooledCount} ${delta.fooledCount === 1 ? 'لاعباً' : 'لاعبين'}!`
                              : ''}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Voter chips */}
                    <div className="osloub-voters-row">
                      {voters.length === 0 ? (
                        <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>لا توجد أصوات</span>
                      ) : (
                        voters.map((vId, idx) => {
                          const voter = playersById.get(vId);
                          return (
                            <span
                              key={vId}
                              className="osloub-voter-chip"
                              style={{ animationDelay: `${idx * 90}ms` }}
                            >
                              <span>{voter?.avatar ?? '👤'}</span>
                              <span>{voter?.name}</span>
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {revealStep === 'truth' && state.round.fact && (
              <div className="osloub-fact-banner">
                <CheckCircle2 size={22} color="#34d399" style={{ flexShrink: 0, marginTop: 2 }} />
                <div>
                  <div style={{ fontSize: '0.84rem', color: '#6ee7b7', marginBottom: 3 }}>
                    تأكيد المعلومة:
                  </div>
                  <div>{state.round.fact}</div>
                </div>
              </div>
            )}

            {/* Round Leaderboard */}
            {revealStep === 'truth' && (
              <div className="osloub-leaderboard">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 900, color: '#fbbf24' }}>
                  <Trophy size={18} />
                  <span>لوحة الصدارة بعد الجولة {state.currentRound}</span>
                </div>
                {sortedLeaderboard.map((p, idx) => {
                  const d = deltaByPlayer.get(p.id);
                  return (
                    <div
                      key={p.id}
                      className={`osloub-leaderboard-row ${idx === 0 ? 'is-leader' : ''}`}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800 }}>
                        <span style={{ width: 24, textAlign: 'center', color: '#fbbf24' }}>
                          {idx === 0 ? '👑' : `#${idx + 1}`}
                        </span>
                        <span>{p.avatar}</span>
                        <span>{p.name}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        {d && d.delta > 0 && (
                          <span className="osloub-delta-badge">+{d.delta}</span>
                        )}
                        <span style={{ fontWeight: 900, fontSize: '1.05rem', color: '#fbbf24' }}>
                          {p.score} نقطة
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {revealStep === 'truth' && isHostOrLocal && (
              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="osloub-btn-primary"
                  onClick={() => onAction({ type: 'next_round' })}
                >
                  <span>
                    {state.currentRound >= state.totalRounds
                      ? 'عرض النتائج النهائية 🏆'
                      : `الانتقال للجولة ${state.currentRound + 1}`}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* PHASE 5: FINISHED PODIUM */}
        {state.phase === 'finished' && (
          <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'center' }}>
            <div className="osloub-question-card" style={{ borderColor: 'rgba(251, 191, 36, 0.6)' }}>
              <Crown size={44} color="#fbbf24" style={{ marginBottom: 8 }} />
              <h2 className="osloub-question-text" style={{ color: '#fde68a' }}>
                {state.winnerIds.length > 1
                  ? `تعادل بطولي! الفائزون: ${state.winnerIds
                      .map((id) => playersById.get(id)?.name)
                      .filter(Boolean)
                      .join(' و ')}`
                  : `البطل المتوّج: ${playersById.get(state.winnerIds[0])?.name ?? ''}`}
              </h2>
              <p style={{ margin: '8px 0 0', color: '#cbd5e1', fontWeight: 700 }}>
                انتهت جميع جولات أسلوب صح وفكرة غلط!
              </p>
            </div>

            <div className="osloub-leaderboard">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 900, color: '#fbbf24' }}>
                <Award size={19} />
                <span>الترتيب النهائي والإحصائيات</span>
              </div>
              {sortedLeaderboard.map((p, idx) => (
                <div
                  key={p.id}
                  className={`osloub-leaderboard-row ${state.winnerIds.includes(p.id) ? 'is-leader' : ''}`}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontWeight: 900, color: '#fbbf24', minWidth: 26 }}>
                      {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                    </span>
                    <span>{p.avatar}</span>
                    <div>
                      <div style={{ fontWeight: 800 }}>{p.name}</div>
                      <div style={{ fontSize: '0.78rem', color: '#cbd5e1' }}>
                        خدع {p.fooledTotal} • أقنع {p.truthConvincedTotal} • اكتشف الحقيقة{' '}
                        {p.correctVotesTotal}
                      </div>
                    </div>
                  </div>
                  <div style={{ fontWeight: 900, fontSize: '1.12rem', color: '#fbbf24' }}>
                    {p.score} نقطة
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
              {isHostOrLocal && (
                <button type="button" className="osloub-btn-primary" onClick={onPlayAgain}>
                  <RotateCcw size={17} />
                  <span>العب مجدداً</span>
                </button>
              )}
              <button type="button" className="osloub-btn-ghost" onClick={onReturnToLobby}>
                <span>العودة للوبي</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="osloub-rules-title"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(5, 7, 18, 0.78)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setShowRulesModal(false)}
        >
          <div
            style={{
              maxWidth: 520,
              width: '100%',
              borderRadius: 22,
              padding: 24,
              background: '#151236',
              border: '1px solid rgba(251, 191, 36, 0.4)',
              color: '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="osloub-rules-title" style={{ margin: 0, color: '#fbbf24', fontSize: '1.25rem' }}>
              قوانين أسلوب صح وفكرة غلط
            </h3>
            <ul style={{ margin: 0, paddingInlineStart: 20, lineHeight: 1.75, color: '#e2e8f0' }}>
              <li>في كل جولة يظهر سؤال واحد، ويحصل لاعب واحد فقط على الحقيقة والبقية على إجابات مخادعة.</li>
              <li>دافع عن إجابتك وأقنع الآخرين بالتصويت لها حتى لو كنت تعلم أنها خاطئة!</li>
              <li>المخادع يكسب +{state.rules.pointsPerFooled} نقطة عن كل لاعب يصدّقه.</li>
              <li>المصوّت الصحيح يكسب +{state.rules.pointsPerCorrectVote} نقطة.</li>
              <li>
                صاحب الحقيقة يكسب +{state.rules.pointsPerTruthConvinced} نقطة عن كل من أقنعه
                {state.rules.majorityTruthBonus > 0
                  ? ` (+${state.rules.majorityTruthBonus} مكافأة إقناع الأغلبية)`
                  : ''}
                .
              </li>
            </ul>
            <button
              type="button"
              className="osloub-btn-primary"
              onClick={() => setShowRulesModal(false)}
            >
              فهمت، لنكمل!
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
