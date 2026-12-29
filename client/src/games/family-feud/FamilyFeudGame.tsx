import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Clock,
  Crown,
  Eye,
  EyeOff,
  RotateCcw,
  Send,
  ShieldAlert,
  SkipForward,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  FamilyFeudAction,
  QuickReaction,
  SanitizedFamilyFeudState,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import { feudSound } from './feudSound';
import '../../styles/family-feud.css';

export interface FamilyFeudGameProps {
  mode: 'online' | 'local';
  state: SanitizedFamilyFeudState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  canUndo?: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: FamilyFeudAction) => void;
  onUndo?: () => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

const CATEGORY_LABELS: Record<string, { ar: string; en: string }> = {
  daily: { ar: 'حياة يومية', en: 'Daily Life' },
  food: { ar: 'أكل ومشروبات', en: 'Food & Drink' },
  family: { ar: 'عائلة ومجالس', en: 'Family' },
  travel: { ar: 'سفر وأماكن', en: 'Travel' },
  tech: { ar: 'تقنية وجوال', en: 'Tech' },
  occasions: { ar: 'مناسبات ورمضان', en: 'Occasions' },
  work: { ar: 'عمل ودراسة', en: 'Work & Study' },
  culture: { ar: 'ثقافة وترفيه', en: 'Culture' },
};

export const FamilyFeudGame: React.FC<FamilyFeudGameProps> = ({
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
  const inputId = useId();
  const formRef = useRef<HTMLFormElement | null>(null);

  const [answerText, setAnswerText] = useState('');
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [flashStrikeCount, setFlashStrikeCount] = useState<number | null>(null);
  const [showHostSheet, setShowHostSheet] = useState(true);

  const prevEventSeqRef = useRef(state.eventSeq);
  const prevStrikeFlashIdRef = useRef(state.strikeFlashId);
  const lastTickSecRef = useRef<number | null>(null);

  // Scroll to top when entering the studio stage
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // Register online human host automatically if room creator & human host mode
  useEffect(() => {
    if (
      mode === 'online' &&
      isHost &&
      state.rules.hostMode === 'human' &&
      !state.humanHostPlayerId
    ) {
      onAction({ type: 'set_human_host' });
    }
  }, [mode, isHost, state.rules.hostMode, state.humanHostPlayerId, onAction]);

  // Timer tick
  useEffect(() => {
    if (!turnDeadline) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [turnDeadline]);

  const remainingSeconds = useMemo(() => {
    if (!turnDeadline) return null;
    return Math.max(0, Math.ceil((turnDeadline - nowMs) / 1000));
  }, [turnDeadline, nowMs]);

  useEffect(() => {
    if (remainingSeconds !== null && remainingSeconds > 0 && remainingSeconds <= 5) {
      if (lastTickSecRef.current !== remainingSeconds) {
        lastTickSecRef.current = remainingSeconds;
        feudSound.playTick();
      }
    } else {
      lastTickSecRef.current = null;
    }
  }, [remainingSeconds]);

  // Sound & Strike X overlay triggers
  useEffect(() => {
    if (state.eventSeq !== prevEventSeqRef.current) {
      prevEventSeqRef.current = state.eventSeq;
      if (state.lastSoundCue) {
        feudSound.playCue(state.lastSoundCue);
      }
    }
    if (state.strikeFlashId !== prevStrikeFlashIdRef.current) {
      prevStrikeFlashIdRef.current = state.strikeFlashId;
      const count = Math.max(1, Math.min(3, state.strikes || 1));
      setFlashStrikeCount(count);
      const t = setTimeout(() => setFlashStrikeCount(null), 1050);
      return () => clearTimeout(t);
    }
  }, [state.eventSeq, state.lastSoundCue, state.strikeFlashId, state.strikes]);

  // Local Mode keyboard shortcuts for Left/Right buzzer (ArrowRight / ArrowLeft)
  useEffect(() => {
    if (mode !== 'local' || state.phase !== 'face_off_buzz') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        onAction({ type: 'buzz', teamIndex: 0 });
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        onAction({ type: 'buzz', teamIndex: 1 });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, state.phase, onAction]);

  const viewerPlayer = useMemo(
    () => state.players.find((p) => p.id === viewerPlayerId) ?? null,
    [state.players, viewerPlayerId]
  );

  const isViewerHumanHost =
    state.rules.hostMode === 'human' &&
    (mode === 'local' ||
      state.humanHostPlayerId === viewerPlayerId ||
      (isHost && !state.humanHostPlayerId));

  const teamAPlayers = useMemo(
    () => state.players.filter((p) => p.teamIndex === 0).sort((a, b) => a.seatIndex - b.seatIndex),
    [state.players]
  );
  const teamBPlayers = useMemo(
    () => state.players.filter((p) => p.teamIndex === 1).sort((a, b) => a.seatIndex - b.seatIndex),
    [state.players]
  );

  const activePlayer = useMemo(
    () => state.players.find((p) => p.id === state.activePlayerId) ?? null,
    [state.players, state.activePlayerId]
  );

  const canViewerAnswer = useMemo(() => {
    if (state.rules.hostMode === 'human') return false;
    if (
      state.phase !== 'face_off_answer' &&
      state.phase !== 'face_off_rebuttal' &&
      state.phase !== 'main_round' &&
      state.phase !== 'steal'
    ) {
      return false;
    }
    if (mode === 'local') return true;
    if (state.phase === 'steal' && viewerPlayer) {
      return viewerPlayer.teamIndex === state.activeTeam;
    }
    return viewerPlayerId === state.activePlayerId;
  }, [state.rules.hostMode, state.phase, state.activeTeam, state.activePlayerId, mode, viewerPlayer, viewerPlayerId]);

  const canViewerChoosePlayOrPass = useMemo(() => {
    if (state.phase !== 'play_or_pass') return false;
    if (mode === 'local' || isViewerHumanHost) return true;
    return viewerPlayer?.teamIndex === state.faceOffWinnerTeam;
  }, [state.phase, mode, isViewerHumanHost, viewerPlayer, state.faceOffWinnerTeam]);

  const handleToggleMute = () => {
    setMuted(soundEngine.toggleMute());
  };

  const handleSubmitAnswer = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = answerText.trim();
    if (!trimmed) return;
    onAction({ type: 'submit_answer', text: trimmed });
    setAnswerText('');
  };

  // Board slots: always 8 cells (2 columns x 4 rows)
  const boardSlots = useMemo(() => {
    const slots: Array<(typeof state.answers)[number] | null> = [];
    for (let i = 0; i < 8; i++) {
      slots.push(state.answers[i] ?? null);
    }
    return slots;
  }, [state.answers]);

  const timerPct =
    remainingSeconds !== null && state.rules.turnTimerSeconds > 0
      ? Math.max(0, Math.min(100, (remainingSeconds / state.rules.turnTimerSeconds) * 100))
      : 100;

  return (
    <section className="ff-stage" aria-label={isAr ? 'تحدي العائلات' : 'Family Feud'}>
      {/* Big Red X Strike Flash Overlay */}
      {flashStrikeCount !== null && (
        <div className="ff-big-x-overlay" role="alert" aria-live="assertive">
          <div className="ff-big-x-box">
            {Array.from({ length: flashStrikeCount }).map((_, idx) => (
              <span key={idx}>X</span>
            ))}
          </div>
        </div>
      )}

      {/* Top Bar */}
      <header className="ff-topbar">
        <div className="ff-topbar-group">
          <span className="ff-badge">
            <Sparkles size={15} />
            {isAr
              ? `الجولة ${state.roundIndex + 1} من ${state.totalRounds}`
              : `Round ${state.roundIndex + 1} / ${state.totalRounds}`}
          </span>
          <span className="ff-badge ff-badge-mult">
            {state.multiplier}x {isAr ? 'نقاط' : 'PTS'}
          </span>
          <span className="ff-badge">
            {CATEGORY_LABELS[state.questionCategory]?.[isAr ? 'ar' : 'en'] ?? state.questionCategory}
          </span>
        </div>

        <div className="ff-topbar-group">
          <button
            type="button"
            className="ff-icon-btn"
            onClick={handleToggleMute}
            aria-label={muted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : isAr ? 'كتم الصوت' : 'Mute'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
            <span>{muted ? (isAr ? 'صامت' : 'Muted') : isAr ? 'الصوت' : 'Sound'}</span>
          </button>
          <button type="button" className="ff-icon-btn" onClick={onReturnToLobby}>
            <RotateCcw size={15} />
            <span>{isAr ? 'القائمة' : 'Lobby'}</span>
          </button>
        </div>
      </header>

      {/* Scoreboard & Round Bank */}
      <div className="ff-scoreboard">
        {/* Team A */}
        <div className={`ff-team-card ${state.activeTeam === 0 ? 'active' : ''}`}>
          <div className="ff-team-meta">
            <div className="ff-team-name">{state.rules.teamAName}</div>
            <div className="ff-team-roster">
              {teamAPlayers.map((p) => (
                <span
                  key={p.id}
                  className={`ff-player-pill ${p.id === state.activePlayerId ? 'turn' : ''}`}
                >
                  {p.avatar} {p.name}
                </span>
              ))}
            </div>
          </div>
          <div className="ff-team-score">{state.teamScores[0]}</div>
        </div>

        {/* Round Bank */}
        <div className="ff-bank-card">
          <span className="ff-bank-label">{isAr ? 'بنك الجولة' : 'ROUND BANK'}</span>
          <span className="ff-bank-value">{state.roundBank}</span>
        </div>

        {/* Team B */}
        <div className={`ff-team-card ${state.activeTeam === 1 ? 'active' : ''}`}>
          <div className="ff-team-meta">
            <div className="ff-team-name">{state.rules.teamBName}</div>
            <div className="ff-team-roster">
              {teamBPlayers.map((p) => (
                <span
                  key={p.id}
                  className={`ff-player-pill ${p.id === state.activePlayerId ? 'turn' : ''}`}
                >
                  {p.avatar} {p.name}
                </span>
              ))}
            </div>
          </div>
          <div className="ff-team-score">{state.teamScores[1]}</div>
        </div>
      </div>

      {/* Question Banner */}
      <div className="ff-question-banner">
        <h2 className="ff-question-text">{state.questionText}</h2>
        {remainingSeconds !== null && state.rules.turnTimerSeconds > 0 && (
          <div className="ff-timer-bar-wrap">
            <Clock size={16} color={remainingSeconds <= 5 ? '#f87171' : '#fde68a'} />
            <div className="ff-timer-track">
              <div
                className={`ff-timer-fill ${remainingSeconds <= 5 ? 'urgent' : ''}`}
                style={{ width: `${timerPct}%` }}
              />
            </div>
            <span style={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums', minWidth: 32 }}>
              {remainingSeconds}s
            </span>
          </div>
        )}
      </div>

      {/* Main Answer Board with LED Border */}
      <div className="ff-board-frame">
        <div className="ff-led-strip" aria-hidden="true" />
        <div className="ff-board-inner">
          {boardSlots.map((slot, i) =>
            slot ? (
              <div key={slot.id} className="ff-slot-perspective">
                <div className={`ff-slot-card ${slot.revealed ? 'revealed' : ''}`}>
                  <div className="ff-slot-face ff-slot-front">
                    <div className="ff-slot-oval">{slot.rank}</div>
                  </div>
                  <div className="ff-slot-face ff-slot-back">
                    <span className="ff-slot-answer-text">{slot.text}</span>
                    <span className="ff-slot-points-box">{slot.points}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div key={`empty_${i}`} className="ff-slot-empty" aria-hidden="true" />
            )
          )}
        </div>
      </div>

      {/* Strikes Indicator */}
      <div className="ff-strikes-row" aria-label={isAr ? 'الأخطاء' : 'Strikes'}>
        {[0, 1, 2].map((idx) => (
          <div key={idx} className={`ff-strike-lamp ${state.strikes > idx ? 'lit' : ''}`}>
            <X size={20} strokeWidth={3.5} />
          </div>
        ))}
      </div>

      {/* Interactive Controls Panel */}
      <div className="ff-controls-panel">
        {state.lastFeedback && (
          <div className="ff-feedback-line">
            {isAr ? state.lastFeedback.ar : state.lastFeedback.en}
          </div>
        )}

        {/* Phase: Face-Off Buzz */}
        {state.phase === 'face_off_buzz' && (
          <>
            {mode === 'local' ? (
              <div className="ff-buzzer-split">
                <button
                  type="button"
                  id="ff-buzz-team-a"
                  className="ff-buzzer-btn ff-buzzer-team-a"
                  onClick={() => onAction({ type: 'buzz', teamIndex: 0 })}
                >
                  <Bell size={28} />
                  <span>{state.rules.teamAName}</span>
                  <small style={{ opacity: 0.85, fontSize: '0.76rem' }}>
                    {isAr ? 'اضغط هنا أو سهم يمين →' : 'Tap or Right Arrow →'}
                  </small>
                </button>
                <button
                  type="button"
                  id="ff-buzz-team-b"
                  className="ff-buzzer-btn ff-buzzer-team-b"
                  onClick={() => onAction({ type: 'buzz', teamIndex: 1 })}
                >
                  <Bell size={28} />
                  <span>{state.rules.teamBName}</span>
                  <small style={{ opacity: 0.85, fontSize: '0.76rem' }}>
                    {isAr ? 'اضغط هنا أو سهم يسار ←' : 'Tap or Left Arrow ←'}
                  </small>
                </button>
              </div>
            ) : (
              viewerPlayer && (
                <button
                  type="button"
                  id="ff-buzz-online"
                  className={`ff-buzzer-btn ff-buzzer-single ${
                    viewerPlayer.teamIndex === 0 ? 'ff-buzzer-team-a' : 'ff-buzzer-team-b'
                  }`}
                  onClick={() => onAction({ type: 'buzz' })}
                >
                  <Bell size={30} />
                  <span>{isAr ? 'اضغط الجرس بسرعة!' : 'BUZZ IN!'}</span>
                </button>
              )
            )}
          </>
        )}

        {/* Phase: Play or Pass */}
        {state.phase === 'play_or_pass' && (
          <div className="ff-topbar-group">
            {canViewerChoosePlayOrPass ? (
              <>
                <button
                  type="button"
                  id="ff-choose-play"
                  className="ff-action-btn"
                  onClick={() => onAction({ type: 'choose_play_or_pass', choice: 'play' })}
                >
                  <Crown size={18} />
                  <span>{isAr ? 'نلعب (Play)' : 'Play'}</span>
                </button>
                <button
                  type="button"
                  id="ff-choose-pass"
                  className="ff-action-btn secondary"
                  onClick={() => onAction({ type: 'choose_play_or_pass', choice: 'pass' })}
                >
                  <SkipForward size={18} />
                  <span>{isAr ? 'نمرّر للخصم (Pass)' : 'Pass'}</span>
                </button>
              </>
            ) : (
              <span style={{ color: '#cbd5e1', fontWeight: 600 }}>
                {isAr
                  ? 'بانتظار اختيار الفريق الفائز بالمواجهة (اللعب أو التمرير)...'
                  : 'Waiting for Face-Off winner to Play or Pass...'}
              </span>
            )}
          </div>
        )}

        {/* Phase: Auto Host Answer Input */}
        {canViewerAnswer && (
          <form ref={formRef} className="ff-answer-form" onSubmit={handleSubmitAnswer}>
            <label htmlFor={inputId} className="ff-sr-only">
              {isAr ? 'اكتب إجابتك' : 'Type your answer'}
            </label>
            <input
              id={inputId}
              type="text"
              className="ff-answer-input"
              autoFocus
              placeholder={
                activePlayer
                  ? isAr
                    ? `دور ${activePlayer.name} — اكتب إجابتك...`
                    : `${activePlayer.name}'s turn — type answer...`
                  : isAr
                  ? 'اكتب إجابتك هنا...'
                  : 'Type your answer...'
              }
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  if (e.nativeEvent.isComposing || e.keyCode === 229) {
                    e.preventDefault();
                    return;
                  }
                }
              }}
            />
            <button type="submit" className="ff-action-btn">
              <Send size={17} />
              <span>{isAr ? 'إرسال' : 'Submit'}</span>
            </button>
          </form>
        )}

        {/* Waiting notice for non-active players in Online Auto Mode */}
        {mode === 'online' &&
          state.rules.hostMode === 'auto' &&
          !canViewerAnswer &&
          (state.phase === 'face_off_answer' ||
            state.phase === 'face_off_rebuttal' ||
            state.phase === 'main_round' ||
            state.phase === 'steal') && (
            <div style={{ color: '#cbd5e1', fontWeight: 600 }}>
              {activePlayer
                ? isAr
                  ? `الدور الآن على: ${activePlayer.avatar} ${activePlayer.name}`
                  : `Current turn: ${activePlayer.avatar} ${activePlayer.name}`
                : null}
            </div>
          )}

        {/* Human Host Control Panel */}
        {isViewerHumanHost && state.phase !== 'round_end' && state.phase !== 'finished' && (
          <div className="ff-host-panel">
            <div className="ff-topbar">
              <strong style={{ color: '#fde68a', fontSize: '0.92rem' }}>
                {isAr ? 'لوحة تحكم المقدم البشري' : 'Human Host Controls'}
              </strong>
              <div className="ff-topbar-group">
                <button
                  type="button"
                  className="ff-icon-btn"
                  onClick={() => setShowHostSheet((v) => !v)}
                >
                  {showHostSheet ? <EyeOff size={15} /> : <Eye size={15} />}
                  <span>
                    {showHostSheet
                      ? isAr
                        ? 'إخفاء الإجابات'
                        : 'Hide Answers'
                      : isAr
                      ? 'إظهار الإجابات'
                      : 'Show Answers'}
                  </span>
                </button>
                <button
                  type="button"
                  className="ff-icon-btn"
                  onClick={() => onAction({ type: 'host_skip_question' })}
                >
                  <SkipForward size={15} />
                  <span>{isAr ? 'تغيير السؤال' : 'Skip Question'}</span>
                </button>
              </div>
            </div>

            {showHostSheet && (
              <div className="ff-host-answers-grid">
                {state.answers.map((ans, idx) => (
                  <button
                    key={ans.id}
                    type="button"
                    className="ff-host-ans-btn"
                    disabled={ans.revealed}
                    onClick={() => onAction({ type: 'host_reveal_answer', answerIndex: idx })}
                  >
                    <span>
                      {ans.rank}. {ans.text}
                    </span>
                    <span style={{ color: '#fbbf24' }}>{ans.points}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="ff-topbar-group" style={{ justifyContent: 'center' }}>
              {(state.phase === 'face_off_buzz' ||
                state.phase === 'face_off_answer' ||
                state.phase === 'face_off_rebuttal') && (
                <>
                  <button
                    type="button"
                    className="ff-action-btn"
                    onClick={() => onAction({ type: 'host_award_control', teamIndex: 0 })}
                  >
                    {isAr ? `السيطرة لـ ${state.rules.teamAName}` : `Control: ${state.rules.teamAName}`}
                  </button>
                  <button
                    type="button"
                    className="ff-action-btn secondary"
                    onClick={() => onAction({ type: 'host_award_control', teamIndex: 1 })}
                  >
                    {isAr ? `السيطرة لـ ${state.rules.teamBName}` : `Control: ${state.rules.teamBName}`}
                  </button>
                </>
              )}

              {(state.phase === 'main_round' || state.phase === 'steal') && (
                <button
                  type="button"
                  className="ff-action-btn danger"
                  onClick={() => onAction({ type: 'host_strike' })}
                >
                  <ShieldAlert size={17} />
                  <span>{isAr ? 'احتساب خطأ (X)' : 'Add Strike (X)'}</span>
                </button>
              )}

              {state.phase === 'steal' && (
                <>
                  <button
                    type="button"
                    className="ff-action-btn"
                    onClick={() => onAction({ type: 'host_steal_result', success: true })}
                  >
                    {isAr ? 'نجحت السرقة!' : 'Steal Succeeded'}
                  </button>
                  <button
                    type="button"
                    className="ff-action-btn secondary"
                    onClick={() => onAction({ type: 'host_steal_result', success: false })}
                  >
                    {isAr ? 'فشلت السرقة' : 'Steal Failed'}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Phase: Round End */}
        {state.phase === 'round_end' && (
          <div className="ff-topbar-group">
            {(mode === 'local' || isHost) ? (
              <button
                type="button"
                id="ff-next-round-btn"
                className="ff-action-btn"
                onClick={() => onAction({ type: 'next_round' })}
              >
                <Sparkles size={18} />
                <span>
                  {state.roundIndex + 1 >= state.totalRounds
                    ? isAr
                      ? 'عرض النتيجة النهائية'
                      : 'Show Final Results'
                    : isAr
                    ? 'الجولة التالية'
                    : 'Next Round'}
                </span>
              </button>
            ) : (
              <span style={{ color: '#cbd5e1', fontWeight: 600 }}>
                {isAr ? 'بانتظار قائد الغرفة للانتقال للجولة التالية...' : 'Waiting for host to start next round...'}
              </span>
            )}
          </div>
        )}

        {/* Phase: Finished */}
        {state.phase === 'finished' && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '1.35rem', fontWeight: 900, color: '#fbbf24' }}>
              <Trophy size={28} />
              <span>
                {state.winnerTeamIndex === 0
                  ? isAr
                    ? `مبروك الفوز لـ ${state.rules.teamAName}!`
                    : `${state.rules.teamAName} Wins!`
                  : state.winnerTeamIndex === 1
                  ? isAr
                    ? `مبروك الفوز لـ ${state.rules.teamBName}!`
                    : `${state.rules.teamBName} Wins!`
                  : isAr
                  ? 'تعادل مثير بين الفريقين!'
                  : 'It is a Tie!'}
              </span>
            </div>
            <div className="ff-topbar-group">
              <button type="button" className="ff-action-btn" onClick={onPlayAgain}>
                <RotateCcw size={17} />
                <span>{isAr ? 'العب مجدداً' : 'Play Again'}</span>
              </button>
              <button type="button" className="ff-action-btn secondary" onClick={onReturnToLobby}>
                <span>{isAr ? 'العودة للّوبي' : 'Return to Lobby'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
