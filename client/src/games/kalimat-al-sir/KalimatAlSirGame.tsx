import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Clock,
  Crown,
  Eye,
  EyeOff,
  Home,
  Lock,
  Play,
  RotateCcw,
  Send,
  ShieldCheck,
  SkipForward,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  FINAL_CHANCE_POINTS,
  SUB_WORD_POINTS,
  type ChatMessage,
  type KalimatAlSirAction,
  type QuickReaction,
  type SanitizedKalimatAlSirState,
} from '@al7bayb/shared';
import { vaultSound } from './vaultSound';
import '../../styles/kalimat-al-sir.css';

export interface KalimatAlSirGameProps {
  mode: 'online' | 'local';
  state: SanitizedKalimatAlSirState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  canUndo?: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: KalimatAlSirAction) => void;
  onUndo?: () => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  food: 'أكل ومشروبات',
  places: 'أماكن وسفر',
  nature: 'طبيعة وفضاء',
  daily: 'حياة وأدوات',
  culture: 'ثقافة وفنون',
  history: 'تاريخ وعلوم',
};

export const KalimatAlSirGame: React.FC<KalimatAlSirGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  isHost,
  turnDeadline,
  onAction,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const [hintInput, setHintInput] = useState('');
  const [guessInput, setGuessInput] = useState('');
  const [motherInput, setMotherInput] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  // Vault dial intro animation on round change
  const [showVaultTransition, setShowVaultTransition] = useState(true);
  const lastRoundRef = useRef<number>(0);

  // Local privacy curtain state per sub-word
  const currentSubKey = `${state.roundNumber}-${state.currentSubIndex}`;
  const [privacyClearedKey, setPrivacyClearedKey] = useState<string | null>(null);
  const [curtainRevealed, setCurtainRevealed] = useState(false);

  // Sound tracking refs
  const prevRevealedCountRef = useRef<number>(0);
  const prevMotherWordRef = useRef<string | null>(null);
  const prevWrongCountRef = useRef<number>(0);

  // Countdown timer
  useEffect(() => {
    if (!turnDeadline) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const diff = Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [turnDeadline]);

  // Trigger Vault Dial animation & sound on each new round
  useEffect(() => {
    if (lastRoundRef.current !== state.roundNumber) {
      lastRoundRef.current = state.roundNumber;
      setShowVaultTransition(true);
      vaultSound.playVaultDial();
      const t = window.setTimeout(() => setShowVaultTransition(false), 1550);
      return () => window.clearTimeout(t);
    }
  }, [state.roundNumber]);

  // Reset privacy curtain when moving to a new sub-word
  useEffect(() => {
    setCurtainRevealed(false);
    setLocalError(null);
    setHintInput('');
    setGuessInput('');
    setMotherInput('');
  }, [currentSubKey, state.phase]);

  // Audio feedback for reveals, wins, and strikes
  useEffect(() => {
    const revealedCount = state.revealedSubWords.filter(Boolean).length;
    if (revealedCount > prevRevealedCountRef.current) {
      vaultSound.playSubReveal();
    }
    prevRevealedCountRef.current = revealedCount;

    if (state.revealedMotherWord && !prevMotherWordRef.current) {
      if (state.roundWinnerTeamIndex !== null) {
        vaultSound.playMotherWin();
      } else {
        vaultSound.playStrike();
      }
    }
    prevMotherWordRef.current = state.revealedMotherWord;

    const wrongCount = state.guessLog.filter((g) => !g.correct).length;
    if (wrongCount > prevWrongCountRef.current) {
      vaultSound.playStrike();
    }
    prevWrongCountRef.current = wrongCount;
  }, [state.revealedSubWords, state.revealedMotherWord, state.roundWinnerTeamIndex, state.guessLog]);

  const teamNames: [string, string] = [state.rules.teamAName, state.rules.teamBName];
  const isVerbalHost = mode === 'local' && state.rules.localPlayStyle === 'verbal_host';
  const currentPoints =
    state.phase === 'final_mother_chance'
      ? FINAL_CHANCE_POINTS
      : (SUB_WORD_POINTS[state.currentSubIndex] ?? 100);

  const activeClueGiver = useMemo(
    () => state.players.find((p) => p.teamIndex === state.activeTeamIndex && p.role === 'clue_giver'),
    [state.players, state.activeTeamIndex],
  );
  const activeGuesser = useMemo(
    () => state.players.find((p) => p.teamIndex === state.activeTeamIndex && p.role === 'guesser'),
    [state.players, state.activeTeamIndex],
  );

  // In local mode, show the privacy curtain before each sub-word if not yet cleared
  const needsLocalPrivacyCurtain =
    mode === 'local' &&
    state.phase === 'giving_hint' &&
    Boolean(state.secretSubWord) &&
    privacyClearedKey !== currentSubKey;

  const isMyClueTurn =
    state.phase === 'giving_hint' &&
    (mode === 'local' ||
      (state.viewerTeamIndex === state.activeTeamIndex && state.viewerRole === 'clue_giver'));

  const isMyGuessTurn =
    state.phase === 'guessing_sub' &&
    (mode === 'local' ||
      (state.viewerTeamIndex === state.activeTeamIndex && state.viewerRole === 'guesser'));

  const isMyMotherTurn =
    (state.phase === 'guessing_mother' || state.phase === 'final_mother_chance') &&
    (mode === 'local' ||
      (state.viewerTeamIndex === state.activeTeamIndex && state.viewerRole === 'guesser'));

  const handleHintSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = hintInput.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setLocalError('اكتب تلميحاً من كلمة واحدة أولاً.');
      return;
    }
    if (clean.includes(' ')) {
      setLocalError('ممنوع! يجب أن يكون التلميح كلمة واحدة فقط بدون مسافات.');
      return;
    }
    setLocalError(null);
    onAction({ type: 'submit_hint', hint: clean });
    setHintInput('');
  };

  const handleSubGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = guessInput.trim().replace(/\s+/g, ' ');
    if (!clean) {
      setLocalError('اكتب تخمينك أولاً.');
      return;
    }
    if (clean.includes(' ')) {
      setLocalError('يجب أن يكون التخمين كلمة واحدة فقط.');
      return;
    }
    setLocalError(null);
    onAction({ type: 'submit_sub_guess', guess: clean });
    setGuessInput('');
  };

  const handleMotherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = motherInput.trim();
    if (!clean) {
      setLocalError('اكتب الكلمة الأم أولاً.');
      return;
    }
    setLocalError(null);
    onAction({ type: 'submit_mother_guess', guess: clean });
    setMotherInput('');
  };

  const renderRoundPips = (won: number) => {
    const target = state.rules.targetRounds;
    return (
      <div className="ks-round-pips" aria-label={`الجولات ${won} من ${target}`}>
        {Array.from({ length: target }).map((_, i) => (
          <span key={i} className={`ks-round-pip ${i < won ? 'won' : ''}`} />
        ))}
      </div>
    );
  };

  const renderTeamRoleInfo = (teamIdx: 0 | 1) => {
    const cg = state.players.find((p) => p.teamIndex === teamIdx && p.role === 'clue_giver');
    const gs = state.players.find((p) => p.teamIndex === teamIdx && p.role === 'guesser');
    return (
      <div className="ks-role-team-box" key={teamIdx}>
        <div style={{ fontWeight: 800, color: 'var(--ks-gold)' }}>{teamNames[teamIdx]}</div>
        <div style={{ fontSize: '0.85rem' }}>الملمّح: <strong>{cg?.name ?? '-'}</strong></div>
        <div style={{ fontSize: '0.85rem' }}>المخمّن: <strong>{gs?.name ?? '-'}</strong></div>
        {state.phase === 'round_end' && (
          <button
            type="button"
            className="ks-btn ks-btn-ghost"
            style={{ padding: '6px 10px', fontSize: '0.8rem', marginTop: 4 }}
            onClick={() => onAction({ type: 'swap_team_roles', teamIndex: teamIdx })}
          >
            <ArrowLeftRight size={14} />
            <span>تبديل الأدوار</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="ks-root">
      {/* Vault Dial Opening Transition */}
      {showVaultTransition && (
        <div className="ks-vault-overlay" aria-hidden="true">
          <div className="ks-vault-dial">
            <div className="ks-vault-dial-core" />
          </div>
          <div style={{ fontWeight: 900, fontSize: '1.35rem', color: 'var(--ks-gold-bright)' }}>
            فتح الخزنة — الجولة {state.roundNumber}
          </div>
        </div>
      )}

      {/* Local Privacy Curtain ("مرر الجهاز للملمّحين فقط") */}
      {needsLocalPrivacyCurtain && (
        <div className="ks-privacy-curtain" role="dialog" aria-modal="true">
          <div className="ks-privacy-box">
            <Lock size={38} color="#f4c430" />
            <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 900, color: 'var(--ks-gold-bright)' }}>
              مرر الجهاز للملمّحين فقط
            </h2>
            <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--ks-muted)', lineHeight: 1.6 }}>
              تأكد من عدم نظر المخمّنين للشاشة! الكلمة الفرعية رقم {state.currentSubIndex + 1} بقيمة{' '}
              <strong style={{ color: 'var(--ks-gold)' }}>{currentPoints} نقطة</strong>.
            </p>

            {!curtainRevealed ? (
              <button
                type="button"
                className="ks-btn ks-btn-gold"
                style={{ width: '100%', padding: '13px 20px', fontSize: '1.05rem' }}
                onClick={() => setCurtainRevealed(true)}
              >
                <Eye size={18} />
                <span>اضغط لكشف الكلمة</span>
              </button>
            ) : (
              <>
                <div className="ks-privacy-secret">{state.secretSubWord}</div>
                <button
                  type="button"
                  className="ks-btn ks-btn-success"
                  style={{ width: '100%', padding: '12px 20px' }}
                  onClick={() => setPrivacyClearedKey(currentSubKey)}
                >
                  <EyeOff size={18} />
                  <span>تمت الرؤية — إغلاق والعودة للوحة</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Top Corners Scoreboard */}
      <header className="ks-topbar">
        <div className={`ks-team-card ${state.activeTeamIndex === 0 && state.phase !== 'round_end' && state.phase !== 'match_end' ? 'active' : ''}`}>
          <div className="ks-team-header">
            <span className="ks-team-name">
              <ShieldCheck size={16} color="#f4c430" />
              {teamNames[0]}
            </span>
            <span className="ks-team-score">{state.teamScores[0]}</span>
          </div>
          <div className="ks-team-rounds">
            <span>الجولات: {state.teamRoundsWon[0]} / {state.rules.targetRounds}</span>
            {renderRoundPips(state.teamRoundsWon[0])}
          </div>
        </div>

        <div className="ks-center-meta">
          <div className="ks-round-pill">
            <span>الجولة {state.roundNumber}</span>
            <span>•</span>
            <span>{CATEGORY_LABELS[state.currentCategory] ?? 'متنوع'}</span>
          </div>
          {secondsLeft !== null && state.phase !== 'round_end' && state.phase !== 'match_end' && (
            <div className={`ks-timer-pill ${secondsLeft <= 5 ? 'urgent' : ''}`}>
              <Clock size={14} />
              <span>{secondsLeft} ث</span>
            </div>
          )}
          {(mode === 'local' || isHost) && (
            <button
              type="button"
              className="ks-btn ks-btn-ghost"
              style={{ padding: '4px 10px', fontSize: '0.78rem' }}
              onClick={() => {
                if (mode === 'local' || window.confirm('هل تريد الرجوع إلى الغرفة؟')) {
                  onReturnToLobby();
                }
              }}
              title="الرجوع للغرفة"
            >
              <Home size={14} />
              <span>الغرفة</span>
            </button>
          )}
        </div>

        <div className={`ks-team-card ${state.activeTeamIndex === 1 && state.phase !== 'round_end' && state.phase !== 'match_end' ? 'active' : ''}`}>
          <div className="ks-team-header">
            <span className="ks-team-name">
              <ShieldCheck size={16} color="#f4c430" />
              {teamNames[1]}
            </span>
            <span className="ks-team-score">{state.teamScores[1]}</span>
          </div>
          <div className="ks-team-rounds">
            <span>الجولات: {state.teamRoundsWon[1]} / {state.rules.targetRounds}</span>
            {renderRoundPips(state.teamRoundsWon[1])}
          </div>
        </div>
      </header>

      {/* Mother Word Wide Golden Banner */}
      <section className="ks-mother-banner" aria-label="الكلمة الأم">
        <span className="ks-mother-label">الكلمة الأم السرية</span>
        <div className="ks-mother-word">
          {state.revealedMotherWord ?? '؟؟؟'}
        </div>
        {state.revealedConnectionNote && (
          <div className="ks-connection-note">{state.revealedConnectionNote}</div>
        )}
      </section>

      {/* 5 Sub-Word Cards Row (RTL: 500 -> 100) */}
      <section className="ks-cards-row" aria-label="الكلمات الفرعية الخمس">
        {SUB_WORD_POINTS.map((pts, idx) => {
          const revealed = state.revealedSubWords[idx];
          const isActive =
            idx === state.currentSubIndex &&
            state.phase !== 'round_end' &&
            state.phase !== 'match_end' &&
            state.phase !== 'final_mother_chance';
          return (
            <div
              key={pts}
              className={`ks-card-slot ${isActive ? 'active' : ''} ${revealed ? 'revealed' : ''}`}
            >
              <div className="ks-points-oval">{pts}</div>
              <div className="ks-sub-card">
                {revealed ?? '؟؟؟'}
              </div>
            </div>
          );
        })}
      </section>

      {/* Status & Live Hints Bar */}
      <section className="ks-status-bar">
        <div className="ks-status-text">
          {state.lastEventMessage ?? `دور ${teamNames[state.activeTeamIndex]} — قيمة الكلمة الحالية ${currentPoints} نقطة`}
        </div>
        {state.currentHints.length > 0 && (
          <div className="ks-hints-tray">
            <span style={{ fontSize: '0.82rem', color: 'var(--ks-muted)' }}>التلميحات:</span>
            {state.currentHints.map((h, i) => (
              <span key={i} className="ks-hint-chip">
                <span>{h.hint}</span>
                <small>({teamNames[h.teamIndex]})</small>
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Interactive Action Panel */}
      {state.phase !== 'round_end' && state.phase !== 'match_end' && (
        <section className="ks-action-panel">
          {/* Online Clue-Giver Private Secret Word Display */}
          {mode === 'online' && state.viewerRole === 'clue_giver' && state.secretSubWord && (
            <div className="ks-secret-pill">
              <span>الكلمة الفرعية السرية (للملمّحين فقط):</span>
              <strong>{state.secretSubWord}</strong>
            </div>
          )}

          {/* Verbal Host Manual Controls (Local Mode) */}
          {isVerbalHost ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {(state.phase === 'giving_hint' || state.phase === 'guessing_sub') && (
                <>
                  <div style={{ fontWeight: 700, color: 'var(--ks-muted)' }}>
                    تحكم المقدم اليدوي — دور <strong>{teamNames[state.activeTeamIndex]}</strong> (الملمّح: {activeClueGiver?.name} ← المخمّن: {activeGuesser?.name})
                  </div>
                  <div className="ks-input-row">
                    <button
                      type="button"
                      className="ks-btn ks-btn-success"
                      style={{ flex: 1 }}
                      onClick={() => onAction({ type: 'host_sub_correct' })}
                    >
                      <Check size={18} />
                      <span>إجابة صحيحة (كشف الكلمة)</span>
                    </button>
                    <button
                      type="button"
                      className="ks-btn ks-btn-danger"
                      style={{ flex: 1 }}
                      onClick={() => onAction({ type: 'host_sub_wrong' })}
                    >
                      <X size={18} />
                      <span>إجابة خاطئة (انتقال الدور)</span>
                    </button>
                  </div>
                </>
              )}

              {(state.phase === 'guessing_mother' || state.phase === 'final_mother_chance') && (
                <>
                  <div style={{ fontWeight: 800, color: 'var(--ks-gold-bright)' }}>
                    محاولة الكلمة الأم لـ {teamNames[state.activeTeamIndex]} ({currentPoints} نقطة)
                  </div>
                  <div className="ks-input-row">
                    <button
                      type="button"
                      className="ks-btn ks-btn-gold"
                      style={{ flex: 1 }}
                      onClick={() => onAction({ type: 'host_mother_correct' })}
                    >
                      <Crown size={18} />
                      <span>أصابوا الكلمة الأم! (+{currentPoints})</span>
                    </button>
                    <button
                      type="button"
                      className="ks-btn ks-btn-ghost"
                      style={{ flex: 1 }}
                      onClick={() => onAction({ type: 'host_mother_wrong' })}
                    >
                      <SkipForward size={18} />
                      <span>أخطأوا / تمرير</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            /* Written Mode (Online & Local On-Device Typing) */
            <>
              {state.phase === 'giving_hint' && (
                isMyClueTurn ? (
                  <form onSubmit={handleHintSubmit} className="ks-input-row">
                    <input
                      type="text"
                      className="ks-input"
                      value={hintInput}
                      onChange={(e) => {
                        setHintInput(e.target.value);
                        setLocalError(null);
                      }}
                      placeholder={`تلميح من كلمة واحدة (${activeClueGiver?.name ?? ''})...`}
                      maxLength={32}
                      autoFocus
                    />
                    <button type="submit" className="ks-btn ks-btn-gold">
                      <Send size={17} />
                      <span>إرسال التلميح</span>
                    </button>
                  </form>
                ) : (
                  <div style={{ color: 'var(--ks-muted)', fontWeight: 700 }}>
                    بانتظار ملمّح {teamNames[state.activeTeamIndex]} ({activeClueGiver?.name}) لكتابة تلميح من كلمة واحدة...
                  </div>
                )
              )}

              {state.phase === 'guessing_sub' && (
                isMyGuessTurn ? (
                  <form onSubmit={handleSubGuessSubmit} className="ks-input-row">
                    <input
                      type="text"
                      className="ks-input"
                      value={guessInput}
                      onChange={(e) => {
                        setGuessInput(e.target.value);
                        setLocalError(null);
                      }}
                      placeholder={`تخمين الكلمة الفرعية (${activeGuesser?.name ?? ''})...`}
                      maxLength={32}
                      autoFocus
                    />
                    <button type="submit" className="ks-btn ks-btn-success">
                      <Check size={17} />
                      <span>تخمين الكلمة</span>
                    </button>
                  </form>
                ) : (
                  <div style={{ color: 'var(--ks-muted)', fontWeight: 700 }}>
                    بانتظار مخمّن {teamNames[state.activeTeamIndex]} ({activeGuesser?.name}) لكتابة الإجابة...
                  </div>
                )
              )}

              {(state.phase === 'guessing_mother' || state.phase === 'final_mother_chance') && (
                isMyMotherTurn ? (
                  <form onSubmit={handleMotherSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ fontWeight: 800, color: 'var(--ks-gold-bright)' }}>
                      {state.phase === 'final_mother_chance'
                        ? `الفرصة الأخيرة لـ ${teamNames[state.activeTeamIndex]} لتخمين الكلمة الأم (${FINAL_CHANCE_POINTS} نقطة)!`
                        : `فرصة ${teamNames[state.activeTeamIndex]} لتخمين الكلمة الأم (${currentPoints} نقطة)!`}
                    </div>
                    <div className="ks-input-row">
                      <input
                        type="text"
                        className="ks-input"
                        value={motherInput}
                        onChange={(e) => {
                          setMotherInput(e.target.value);
                          setLocalError(null);
                        }}
                        placeholder="اكتب الكلمة الأم هنا..."
                        maxLength={40}
                        autoFocus
                      />
                      <button type="submit" className="ks-btn ks-btn-gold">
                        <Sparkles size={17} />
                        <span>كشف الكلمة الأم</span>
                      </button>
                      <button
                        type="button"
                        className="ks-btn ks-btn-ghost"
                        onClick={() => onAction({ type: 'pass_mother_guess' })}
                      >
                        <SkipForward size={17} />
                        <span>تمرير</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div style={{ color: 'var(--ks-muted)', fontWeight: 700 }}>
                    يتشاور {teamNames[state.activeTeamIndex]} لتخمين الكلمة الأم...
                  </div>
                )
              )}
            </>
          )}

          {localError && <div className="ks-error-msg">{localError}</div>}
          {viewerPlayerId === '' && null}
        </section>
      )}

      {/* Round End / Match End Summary */}
      {(state.phase === 'round_end' || state.phase === 'match_end') && (
        <section className="ks-summary-card">
          {state.phase === 'match_end' ? (
            <>
              <Trophy size={42} color="#f4c430" style={{ margin: '0 auto' }} />
              <h2 style={{ margin: 0, color: 'var(--ks-gold-bright)', fontSize: '1.6rem', fontWeight: 900 }}>
                مبروك الفوز لـ {teamNames[state.winnerTeamIndex ?? 0]}!
              </h2>
              <p style={{ margin: 0, color: 'var(--ks-muted)' }}>
                النتيجة النهائية: {teamNames[0]} ({state.teamScores[0]} نقطة / {state.teamRoundsWon[0]} جولات) — {teamNames[1]} ({state.teamScores[1]} نقطة / {state.teamRoundsWon[1]} جولات)
              </p>
              <div className="ks-input-row" style={{ justifyContent: 'center', marginTop: 6 }}>
                <button type="button" className="ks-btn ks-btn-gold" onClick={onPlayAgain}>
                  <RotateCcw size={17} />
                  <span>مباراة جديدة</span>
                </button>
                <button type="button" className="ks-btn ks-btn-ghost" onClick={onReturnToLobby}>
                  <span>العودة للوبي</span>
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 style={{ margin: 0, color: 'var(--ks-gold-bright)', fontSize: '1.25rem', fontWeight: 900 }}>
                {state.roundWinnerTeamIndex !== null
                  ? `فاز ${teamNames[state.roundWinnerTeamIndex]} بالجولة (+${state.roundPointsAwarded} نقطة)`
                  : 'انتهت الجولة بدون فائز'}
              </h3>
              <div className="ks-roles-grid">
                {renderTeamRoleInfo(0)}
                {renderTeamRoleInfo(1)}
              </div>
              <div className="ks-input-row" style={{ justifyContent: 'center' }}>
                <button
                  type="button"
                  className="ks-btn ks-btn-gold"
                  onClick={() => onAction({ type: 'next_round' })}
                >
                  <Play size={17} />
                  <span>بدء الجولة {state.roundNumber + 1}</span>
                </button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
};
