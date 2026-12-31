import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  Home,
  RotateCcw,
  Send,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
  Zap,
} from 'lucide-react';
import type {
  ChatMessage,
  KhammenAction,
  KhammenConcreteCategory,
  QuickReaction,
  SanitizedKhammenState,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import { khammenSound } from './khammenSound';
import '../../styles/khammen-al-jawab.css';

export interface KhammenAlJawabGameProps {
  mode: 'online' | 'local';
  state: SanitizedKhammenState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: KhammenAction) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

const CATEGORY_LABELS: Record<KhammenConcreteCategory, { ar: string; en: string }> = {
  food: { ar: 'أكلات ومشروبات', en: 'Food & Drinks' },
  countries_cities: { ar: 'دول ومدن ومعالم', en: 'Countries & Cities' },
  cars_brands: { ar: 'سيارات وماركات', en: 'Cars & Brands' },
  sports: { ar: 'رياضة وكرة قدم', en: 'Sports' },
  movies_games: { ar: 'أفلام وأنمي وألعاب', en: 'Movies & Games' },
  animals_apps: { ar: 'حيوانات وتطبيقات', en: 'Animals & Apps' },
};

const CONFETTI_COLORS = ['#3B82F6', '#22C55E', '#F97316', '#EC4899', '#A855F7', '#06B6D4', '#FACC15'];

export const KhammenAlJawabGame: React.FC<KhammenAlJawabGameProps> = ({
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

  const [guessText, setGuessText] = useState('');
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastFeedbackSeqRef = useRef<number>(0);
  const lastRevealedCountRef = useRef<number>(0);
  const lastRoundRef = useRef<number>(state.roundNumber);
  const lastPhaseRef = useRef<string>(state.phase);
  const lastTickSecRef = useRef<number | null>(null);

  const isPlaying = state.phase === 'playing' || state.phase === 'tiebreaker';
  const isTiebreakerEligible =
    state.phase !== 'tiebreaker' || state.tiedPlayerIds.includes(viewerPlayerId);

  // Live timer tick
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  const effectiveDeadline = state.roundEndsAt > 0 ? state.roundEndsAt : turnDeadline ?? 0;
  const remainingSec = isPlaying && effectiveDeadline > 0
    ? Math.max(0, Math.ceil((effectiveDeadline - nowMs) / 1000))
    : 0;

  // Focus input when round starts
  useEffect(() => {
    if (isPlaying && isTiebreakerEligible) {
      inputRef.current?.focus();
    }
  }, [state.roundNumber, state.phase, isPlaying, isTiebreakerEligible]);

  // Audio cues for card reveals, feedback, Round 3 hype, and Victory
  useEffect(() => {
    const revealedCount = state.cards.filter((c) => c.revealed).length;
    if (state.phase === 'playing' || state.phase === 'tiebreaker') {
      if (revealedCount > lastRevealedCountRef.current) {
        khammenSound.playCorrect();
      }
    }
    lastRevealedCountRef.current = revealedCount;
  }, [state.cards, state.phase]);

  useEffect(() => {
    const fb = state.myFeedback;
    if (!fb || fb.seq === lastFeedbackSeqRef.current) return;
    lastFeedbackSeqRef.current = fb.seq;
    if (fb.status === 'duplicate') {
      khammenSound.playDuplicate();
    } else if (fb.status === 'wrong') {
      khammenSound.playWrong();
    }
  }, [state.myFeedback]);

  useEffect(() => {
    if (state.roundNumber === 3 && lastRoundRef.current !== 3 && state.phase === 'playing') {
      khammenSound.playRound3Hype();
    }
    lastRoundRef.current = state.roundNumber;
  }, [state.roundNumber, state.phase]);

  useEffect(() => {
    if (state.phase === 'match_end' && lastPhaseRef.current !== 'match_end') {
      khammenSound.playVictoryFanfare();
    }
    lastPhaseRef.current = state.phase;
  }, [state.phase]);

  useEffect(() => {
    if (!isPlaying) {
      lastTickSecRef.current = null;
      return;
    }
    if (remainingSec > 0 && remainingSec <= 10 && remainingSec !== lastTickSecRef.current) {
      lastTickSecRef.current = remainingSec;
      khammenSound.playTick();
    }
  }, [isPlaying, remainingSec]);

  const toggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guessText.trim();
    if (!trimmed || !isPlaying || !isTiebreakerEligible) return;
    onAction({ type: 'submit_guess', guess: trimmed });
    setGuessText('');
    inputRef.current?.focus();
  };

  const latestRoundResult = state.roundHistory[state.roundHistory.length - 1] ?? null;

  const sortedPlayers = useMemo(
    () =>
      state.players.slice().sort((a, b) => {
        if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
        return b.totalCorrectAnswers - a.totalCorrectAnswers;
      }),
    [state.players]
  );

  const teamTotals = useMemo(() => {
    if (!state.isTeamMode) return [];
    const map = new Map<number, { teamIndex: number; color: string; roundAnswers: number; totalPoints: number; names: string[] }>();
    for (const p of state.players) {
      const existing = map.get(p.teamIndex);
      if (existing) {
        existing.roundAnswers += p.roundAnswers;
        existing.totalPoints = Math.max(existing.totalPoints, p.totalPoints);
        existing.names.push(p.name);
      } else {
        map.set(p.teamIndex, {
          teamIndex: p.teamIndex,
          color: p.color,
          roundAnswers: p.roundAnswers,
          totalPoints: p.totalPoints,
          names: [p.name],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.teamIndex - b.teamIndex);
  }, [state.isTeamMode, state.players]);

  const confettiPieces = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(i * 37) % 100}%`,
        delay: `${((i * 19) % 25) / 10}s`,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      })),
    []
  );

  return (
    <section className="khammen-stage" dir={isAr ? 'rtl' : 'ltr'}>
      {state.phase === 'match_end' && (
        <div className="km-confetti-layer" aria-hidden="true">
          {confettiPieces.map((c) => (
            <span
              key={c.id}
              className="km-confetti-piece"
              style={{
                left: c.left,
                animationDelay: c.delay,
                backgroundColor: c.color,
              }}
            />
          ))}
        </div>
      )}

      {/* Top Round & Multiplier Bar */}
      <header className="km-top-bar">
        <div className="km-round-pills">
          {([1, 2, 3] as const).map((r) => {
            const mult = r === 1 ? 1 : r === 2 ? 2 : 4;
            const isActive = state.roundNumber === r && state.phase !== 'match_end';
            const isDone = state.roundNumber > r || state.phase === 'match_end';
            return (
              <div
                key={r}
                className={`km-round-pill ${isActive ? 'active' : ''} ${isDone ? 'done' : ''}`}
              >
                <span>{isAr ? `الجولة ${r}` : `Round ${r}`}</span>
                <span>({mult}x)</span>
              </div>
            );
          })}
        </div>

        <div className="km-top-actions">
          <div className={`km-multiplier-badge ${state.multiplier === 4 ? 'x4' : ''}`}>
            <Zap size={16} />
            <span>
              {isAr
                ? `قيمة الجولة: ${state.multiplier}x ${state.multiplier === 1 ? 'نقطة' : 'نقاط'}`
                : `${state.multiplier}x Points`}
            </span>
          </div>
          <button
            type="button"
            className="km-icon-btn"
            onClick={toggleMute}
            aria-label={muted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : (isAr ? 'كتم الصوت' : 'Mute')}
            title={muted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : (isAr ? 'كتم الصوت' : 'Mute')}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          {(mode === 'local' || isHost) && (
            <button
              type="button"
              className="km-icon-btn"
              onClick={() => {
                if (
                  mode === 'local' ||
                  window.confirm(isAr ? 'هل تريد الرجوع إلى الغرفة؟' : 'Return everyone to the lobby?')
                ) {
                  onReturnToLobby();
                }
              }}
              aria-label={isAr ? 'الرجوع للغرفة' : 'Back to Room'}
              title={isAr ? 'الرجوع للغرفة' : 'Back to Room'}
            >
              <Home size={18} />
            </button>
          )}
        </div>
      </header>

      {/* Question Card + Timer */}
      {state.phase !== 'match_end' && (
        <div className="km-question-card">
          <div className="km-question-meta">
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <span className="km-category-tag">
                <Sparkles size={13} />
                {isAr
                  ? CATEGORY_LABELS[state.questionCategory].ar
                  : CATEGORY_LABELS[state.questionCategory].en}
              </span>
              {state.phase === 'tiebreaker' && (
                <span className="km-category-tag km-tiebreaker-tag">
                  <Flame size={13} />
                  {isAr ? 'كسر تعادل سريع (20 ثانية)!' : '20s Sudden-Death Tie-Breaker!'}
                </span>
              )}
            </div>
            <h2 className="km-question-title">{state.questionPrompt}</h2>
          </div>

          <div className={`km-timer-box ${isPlaying && remainingSec <= 10 ? 'urgent' : ''}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={16} />
              <span className="km-timer-value">{isPlaying ? remainingSec : 0}</span>
            </div>
            <span className="km-timer-label">{isAr ? 'ثانية' : 'sec'}</span>
          </div>
        </div>
      )}

      {/* 10-Card Grid (2 cols x 5 rows) */}
      {state.phase !== 'match_end' && (
        <div className="km-board-grid" role="list">
          {state.cards.map((card) => {
            const isUnguessedReveal = card.revealed && !card.claimedByPlayerId;
            return (
              <div
                key={card.index}
                role="listitem"
                className={`km-card-slot ${card.revealed ? 'revealed' : ''}`}
                style={
                  card.claimedColor
                    ? ({ '--km-claim-color': card.claimedColor } as React.CSSProperties)
                    : undefined
                }
              >
                <div className="km-card-inner">
                  {/* Front (Hidden) */}
                  <div className="km-card-face km-card-front">
                    <span className="km-card-num">{card.index + 1}</span>
                    <span className="km-card-dots">••••••</span>
                  </div>

                  {/* Back (Revealed) */}
                  <div
                    className={`km-card-face km-card-back ${isUnguessedReveal ? 'unguessed' : ''}`}
                  >
                    <div className="km-card-answer-wrap">
                      <span className="km-card-rank">{card.index + 1}</span>
                      <span className="km-card-answer-text">{card.answerText ?? ''}</span>
                    </div>

                    {card.claimedByName ? (
                      <span className="km-claimer-pill" title={card.claimedByName}>
                        <span>{card.claimedByAvatar ?? ''}</span>
                        <span>{card.claimedByName}</span>
                      </span>
                    ) : (
                      <span
                        className="km-claimer-pill"
                        style={{ background: 'rgba(100, 116, 139, 0.5)' }}
                      >
                        {isAr ? 'لم تُخمن' : 'Missed'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Guess Input Bar */}
      {isPlaying && (
        <>
          <form className="km-input-bar" onSubmit={handleSubmit}>
            <input
              ref={inputRef}
              type="text"
              className="km-guess-input"
              value={guessText}
              onChange={(e) => setGuessText(e.target.value)}
              disabled={!isTiebreakerEligible}
              placeholder={
                !isTiebreakerEligible
                  ? isAr
                    ? 'جولة كسر التعادل للمتعادلين فقط...'
                    : 'Tie-breaker is only for tied players...'
                  : isAr
                    ? 'اكتب إجابتك واضغط Enter...'
                    : 'Type an answer and press Enter...'
              }
              autoComplete="off"
            />
            <button
              type="submit"
              className="km-submit-btn"
              disabled={!isTiebreakerEligible || !guessText.trim()}
            >
              <Send size={18} />
              <span>{isAr ? 'تخمين' : 'Guess'}</span>
            </button>
          </form>

          {state.myFeedback && (
            <div className={`km-feedback-banner ${state.myFeedback.status}`}>
              {state.myFeedback.status === 'correct' && (
                <>
                  <CheckCircle2 size={18} />
                  <span>
                    {isAr
                      ? `إجابة صحيحة! كشفت: ${state.myFeedback.matchedAnswer}`
                      : `Correct! Revealed: ${state.myFeedback.matchedAnswer}`}
                  </span>
                </>
              )}
              {state.myFeedback.status === 'duplicate' && (
                <>
                  <AlertTriangle size={18} />
                  <span>
                    {isAr
                      ? `الإجابة "${state.myFeedback.matchedAnswer}" تم كشفها مسبقاً بواسطة ${state.myFeedback.claimedByName}!`
                      : `"${state.myFeedback.matchedAnswer}" was already claimed by ${state.myFeedback.claimedByName}!`}
                  </span>
                </>
              )}
              {state.myFeedback.status === 'wrong' && (
                <>
                  <XCircle size={18} />
                  <span>
                    {isAr
                      ? `"${state.myFeedback.guess}" ليست ضمن الإجابات العشر — حاول مجدداً!`
                      : `"${state.myFeedback.guess}" is not in the top 10 — try again!`}
                  </span>
                </>
              )}
            </div>
          )}
        </>
      )}

      {/* Round Summary Panel */}
      {state.phase === 'round_summary' && latestRoundResult && (
        <div className="km-summary-panel">
          <h3 className="km-summary-title">
            {latestRoundResult.winnerPlayerIds.length > 0 ? (
              state.isTeamMode && latestRoundResult.winnerTeamIndex !== null ? (
                isAr
                  ? `🏆 فاز الفريق ${latestRoundResult.winnerTeamIndex + 1} بالجولة ${latestRoundResult.roundNumber} (+${latestRoundResult.pointsAwarded} ${latestRoundResult.pointsAwarded === 1 ? 'نقطة' : 'نقاط'})`
                  : `🏆 Team ${latestRoundResult.winnerTeamIndex + 1} won Round ${latestRoundResult.roundNumber} (+${latestRoundResult.pointsAwarded} pts)`
              ) : (
                isAr
                  ? `🏆 الفائز بالجولة ${latestRoundResult.roundNumber}: ${state.players
                      .filter((p) => latestRoundResult.winnerPlayerIds.includes(p.id))
                      .map((p) => p.name)
                      .join(' و ')} (+${latestRoundResult.pointsAwarded} ${latestRoundResult.pointsAwarded === 1 ? 'نقطة' : 'نقاط'})`
                  : `🏆 Round ${latestRoundResult.roundNumber} Winner: ${state.players
                      .filter((p) => latestRoundResult.winnerPlayerIds.includes(p.id))
                      .map((p) => p.name)
                      .join(' & ')} (+${latestRoundResult.pointsAwarded} pts)`
              )
            ) : isAr ? (
              'انتهت الجولة بدون إجابات صحيحة!'
            ) : (
              'Round ended with no correct answers!'
            )}
          </h3>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
            {isHost ? (
              <button
                type="button"
                className="km-submit-btn"
                onClick={() => onAction({ type: 'next_round' })}
              >
                <Sparkles size={18} />
                <span>
                  {state.roundNumber < 3
                    ? isAr
                      ? `ابدأ الجولة ${state.roundNumber + 1} (${state.roundNumber === 1 ? '2x' : '4x'} نقاط)`
                      : `Start Round ${state.roundNumber + 1}`
                    : isAr
                      ? 'إعلان الفائز بالمباراة'
                      : 'Announce Match Winner'}
                </span>
              </button>
            ) : (
              <span style={{ color: '#94a3b8', fontWeight: 700 }}>
                {isAr ? 'بانتظار قائد الغرفة للانتقال...' : 'Waiting for host to continue...'}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Match End & Winner Celebration */}
      {state.phase === 'match_end' && (
        <div className="km-summary-panel" style={{ position: 'relative', zIndex: 6 }}>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <Crown size={44} color="#FACC15" />
          </div>
          <h2 className="km-summary-title" style={{ fontSize: '1.65rem' }}>
            {state.isTeamMode && state.winnerTeamIndex !== null
              ? isAr
                ? `🎉 مبروك للفريق ${state.winnerTeamIndex + 1} الفوز بالمباراة!`
                : `🎉 Team ${state.winnerTeamIndex + 1} Wins the Match!`
              : isAr
                ? `🎉 بطل المباراة: ${state.players
                    .filter((p) => state.winnerPlayerIds.includes(p.id))
                    .map((p) => `${p.avatar} ${p.name}`)
                    .join(' و ')}`
                : `🎉 Match Winner: ${state.players
                    .filter((p) => state.winnerPlayerIds.includes(p.id))
                    .map((p) => p.name)
                    .join(' & ')}`}
          </h2>

          <div className="km-stats-grid">
            {sortedPlayers.map((p, idx) => (
              <div
                key={p.id}
                className="km-stat-card"
                style={{ borderColor: idx === 0 ? '#FACC15' : undefined }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px', fontWeight: 900 }}>
                  {idx === 0 ? <Trophy size={16} color="#FACC15" /> : <Award size={16} color={p.color} />}
                  <span>
                    {p.avatar} {p.name}
                  </span>
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: 900, color: p.color }}>
                  {p.totalPoints} {isAr ? 'نقطة' : 'pts'}
                </div>
                <div style={{ fontSize: '0.82rem', color: '#94a3b8' }}>
                  {isAr
                    ? `إجمالي الإجابات: ${p.totalCorrectAnswers}`
                    : `Total Answers: ${p.totalCorrectAnswers}`}
                </div>
                {p.fastestClaimMs !== null && (
                  <div style={{ fontSize: '0.78rem', color: '#67e8f9' }}>
                    {isAr
                      ? `أسرع إجابة: ${(p.fastestClaimMs / 1000).toFixed(1)} ث`
                      : `Fastest: ${(p.fastestClaimMs / 1000).toFixed(1)}s`}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap', marginTop: '6px' }}>
            {isHost && (
              <button type="button" className="km-submit-btn" onClick={onPlayAgain}>
                <RotateCcw size={18} />
                <span>{isAr ? 'العب مجدداً' : 'Play Again'}</span>
              </button>
            )}
            <button
              type="button"
              className="km-submit-btn"
              style={{ background: 'rgba(51, 65, 85, 0.9)' }}
              onClick={onReturnToLobby}
            >
              <span>{isAr ? 'العودة للغرفة' : 'Return to Lobby'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Team Score Summary Bar (when Team Mode) */}
      {state.isTeamMode && teamTotals.length > 0 && (
        <div className="km-players-bar">
          {teamTotals.map((t) => (
            <div
              key={t.teamIndex}
              className="km-player-chip"
              style={{ '--km-player-color': t.color } as React.CSSProperties}
            >
              <div className="km-player-id">
                <span className="km-color-dot" />
                <span className="km-player-name">
                  {isAr ? `الفريق ${t.teamIndex + 1}` : `Team ${t.teamIndex + 1}`} ({t.names.join('، ')})
                </span>
              </div>
              <div className="km-player-counters">
                <span className="km-round-count">{t.roundAnswers}</span>
                <span className="km-total-pts">
                  {t.totalPoints} {isAr ? 'نقطة' : 'pts'}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Players Score Bar */}
      <footer className="km-players-bar">
        {state.players.map((p) => (
          <div
            key={p.id}
            className={`km-player-chip ${p.id === viewerPlayerId ? 'is-me' : ''}`}
            style={{ '--km-player-color': p.color } as React.CSSProperties}
          >
            <div className="km-player-id">
              <span className="km-color-dot" />
              <span>{p.avatar}</span>
              <span className="km-player-name">{p.name}</span>
            </div>
            <div className="km-player-counters">
              <span
                className="km-round-count"
                title={isAr ? 'إجابات الجولة الحالية' : 'Round answers'}
              >
                {p.roundAnswers}
              </span>
              <span
                className="km-total-pts"
                title={isAr ? 'مجموع النقاط الكلي' : 'Total match points'}
              >
                {p.totalPoints} {isAr ? 'نقطة' : 'pts'}
              </span>
            </div>
          </div>
        ))}
      </footer>
    </section>
  );
};
