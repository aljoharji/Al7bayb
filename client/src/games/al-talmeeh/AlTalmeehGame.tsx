import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Crown,
  Eye,
  EyeOff,
  Home,
  Lock,
  Plus,
  RotateCcw,
  Send,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {
  getCooperativeRating,
  isPureNumber,
  isSingleWord,
  TALMEEH_CATEGORY_LABELS,
  type ChatMessage,
  type QuickReaction,
  type SanitizedTalmeehState,
  type TalmeehAction,
  type TalmeehWordCategory,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import '../../styles/al-talmeeh.css';

export interface AlTalmeehGameProps {
  mode: 'online' | 'local';
  state: SanitizedTalmeehState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  canUndo?: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  showHandoff?: { playerName: string; avatar: string; onReveal: () => void } | null;
  onAction: (action: TalmeehAction) => void;
  onUndo?: () => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

const CUSTOM_CARDS_STORAGE_KEY = 'al7bayb_talmeeh_custom_cards_v1';

export const AlTalmeehGame: React.FC<AlTalmeehGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  isHost,
  turnDeadline,
  showHandoff,
  onAction,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { lang, loc } = useI18n();
  const isAr = lang === 'ar';
  const canHostControl = mode === 'local' || state.controlMode !== 'host' || isHost;
  const canReviewClues =
    mode === 'local' ||
    (!state.viewerIsGuesser &&
      (state.controlMode !== 'host' || isHost || state.hostId === state.guesserId));

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [clueInputs, setClueInputs] = useState<[string, string]>(['', '']);
  const [clueError, setClueError] = useState<string | null>(null);
  const [guessInput, setGuessInput] = useState('');
  const [guessError, setGuessError] = useState<string | null>(null);
  const [showCardToHelpers, setShowCardToHelpers] = useState(true);

  // Custom words modal state
  const [customWordsText, setCustomWordsText] = useState('');
  const [customCategory, setCustomCategory] = useState<TalmeehWordCategory>('general');
  const [customError, setCustomError] = useState<string | null>(null);

  const rulesDialogRef = useRef<HTMLDialogElement | null>(null);
  const customDialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    if (!turnDeadline) return;
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [turnDeadline]);

  useEffect(() => {
    setClueInputs(['', '']);
    setClueError(null);
    setGuessInput('');
    setGuessError(null);
  }, [viewerPlayerId, state.phase, state.roundNumber]);

  const secondsLeft = turnDeadline ? Math.max(0, Math.ceil((turnDeadline - nowMs) / 1000)) : null;

  const guesser = useMemo(
    () => state.players[state.guesserSeatIndex] ?? state.players[0],
    [state.players, state.guesserSeatIndex]
  );

  const viewerPlayer = useMemo(
    () => state.players.find((p) => p.id === viewerPlayerId) ?? state.players[0],
    [state.players, viewerPlayerId]
  );

  const viewerIsGuesser = viewerPlayer?.id === guesser?.id;
  const viewerSubmittedCount = viewerPlayer ? state.submittedClueCounts[viewerPlayer.id] ?? 0 : 0;
  const viewerDoneWriting = viewerSubmittedCount >= state.requiredCluesPerHelper;

  const handleToggleMute = () => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  };

  const handleSubmitClue = (slotIndex: number, e: React.FormEvent) => {
    e.preventDefault();
    const raw = (clueInputs[slotIndex] ?? '').trim();
    if (!raw) {
      setClueError(isAr ? 'اكتب كلمة التلميح أولاً' : 'Please enter a clue word');
      return;
    }
    if (!isSingleWord(raw)) {
      setClueError(
        isAr ? 'يجب أن يكون التلميح كلمة واحدة فقط بدون مسافات' : 'Clue must be a single word without spaces'
      );
      return;
    }
    if (!state.rules.allowNumbersAndNames && isPureNumber(raw)) {
      setClueError(isAr ? 'الأرقام غير مسموحة حسب الإعدادات' : 'Numbers are not allowed by current rules');
      return;
    }
    setClueError(null);
    onAction({ type: 'submit_clue', slotIndex, text: raw });
  };

  const handleSubmitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = guessInput.trim();
    if (!raw) {
      setGuessError(isAr ? 'اكتب تخمينك أولاً' : 'Enter your guess first');
      return;
    }
    setGuessError(null);
    onAction({ type: 'submit_guess', text: raw });
  };

  const handleAddCustomWords = (e: React.FormEvent) => {
    e.preventDefault();
    const lines = customWordsText
      .split(/[\n,،]+/)
      .map((w) => w.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      setCustomError(isAr ? 'أدخل كلمة واحدة على الأقل' : 'Enter at least one word');
      return;
    }

    // Group words into 5-word cards (pad by cycling if < 5)
    const cards: Array<{ category: TalmeehWordCategory; words: [string, string, string, string, string] }> = [];
    for (let i = 0; i < lines.length; i += 5) {
      const slice = lines.slice(i, i + 5);
      while (slice.length < 5) {
        slice.push(lines[slice.length % lines.length]);
      }
      cards.push({
        category: customCategory,
        words: [slice[0], slice[1], slice[2], slice[3], slice[4]],
      });
    }

    try {
      const existing = JSON.parse(localStorage.getItem(CUSTOM_CARDS_STORAGE_KEY) ?? '[]');
      localStorage.setItem(CUSTOM_CARDS_STORAGE_KEY, JSON.stringify([...existing, ...cards]));
    } catch {
      // ignore storage errors
    }

    setCustomError(null);
    setCustomWordsText('');
    onAction({ type: 'add_custom_cards', cards });
    customDialogRef.current?.close();
  };

  const getCancelReasonLabel = (reason?: string) => {
    if (reason === 'duplicate') return isAr ? 'متطابق' : 'Duplicate';
    if (reason === 'similar') return isAr ? 'متشابه' : 'Similar';
    if (reason === 'secret_match') return isAr ? 'يطابق الكلمة السرية' : 'Secret Match';
    if (reason === 'invalid_number') return isAr ? 'رقم ممنوع' : 'Number Blocked';
    return isAr ? 'ملغى يدوياً' : 'Cancelled';
  };

  if (showHandoff) {
    return (
      <div className="talmeeh-shell">
        <div className="talmeeh-handoff-box">
          <div style={{ fontSize: '3rem' }}>{showHandoff.avatar}</div>
          <h2 style={{ margin: 0 }}>
            {isAr ? `مرّر الجهاز إلى ${showHandoff.playerName}` : `Pass device to ${showHandoff.playerName}`}
          </h2>
          <p style={{ margin: 0, opacity: 0.8 }}>
            {viewerIsGuesser
              ? isAr
                ? 'أنت المخمّن في هذه الجولة — تأكد أن الشاشة أمامك وحدك'
                : 'You are the Guesser this round — keep your screen private'
              : isAr
                ? 'دورك كمساعد لكتابة تلميح سري من كلمة واحدة'
                : 'Your turn as Helper to write a secret 1-word clue'}
          </p>
          <button type="button" className="btn btn-primary" onClick={showHandoff.onReveal}>
            <Eye size={16} />
            {isAr ? 'كشف شاشتي' : 'Reveal My Screen'}
          </button>
        </div>
      </div>
    );
  }

  const rating = getCooperativeRating(state.score, state.totalRoundsTarget);

  return (
    <div className="talmeeh-shell">
      {/* Top HUD */}
      <header className="talmeeh-hud">
        <div className="talmeeh-stats">
          <span className="talmeeh-pill">
            {isAr ? `الجولة ${state.roundNumber}` : `Round ${state.roundNumber}`}
          </span>
          <span className="talmeeh-pill talmeeh-pill--score">
            <Sparkles size={14} />
            {isAr ? `الرصيد: ${state.score}` : `Score: ${state.score}`}
          </span>
          <span className="talmeeh-pill">
            {isAr ? `البطاقات المتبقية: ${state.cardsRemaining}` : `Cards Left: ${state.cardsRemaining}`}
          </span>
          {secondsLeft !== null && (state.phase === 'writing_clues' || state.phase === 'guessing') && (
            <span className={`talmeeh-pill talmeeh-pill--timer ${secondsLeft <= 10 ? 'is-urgent' : ''}`}>
              <Clock size={14} />
              {secondsLeft}s
            </span>
          )}
        </div>

        <div className="talmeeh-toolbar">
          {canHostControl && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => customDialogRef.current?.showModal()}
              title={isAr ? 'إضافة كلمات مخصصة' : 'Add Custom Words'}
            >
              <Plus size={15} />
              {isAr ? 'كلمات مخصصة' : 'Custom Words'}
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => rulesDialogRef.current?.showModal()}
            title={isAr ? 'عرض القواعد' : 'Rules'}
          >
            <BookOpen size={15} />
            {isAr ? 'القواعد' : 'Rules'}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={handleToggleMute}
            aria-label={muted ? (isAr ? 'تشغيل الصوت' : 'Unmute') : isAr ? 'كتم الصوت' : 'Mute'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          {canHostControl && state.phase !== 'round_result' && state.phase !== 'finished' && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => onAction({ type: 'skip_round' })}
              title={isAr ? 'تخطّي الكلمة' : 'Skip Word'}
            >
              <SkipForward size={15} />
              {isAr ? 'تخطّي' : 'Skip'}
            </button>
          )}
          {(mode === 'local' || isHost) && (
            <>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={onPlayAgain}
                title={isAr ? 'إعادة ضبط النتائج / جولة جديدة' : 'Reset Score / New Match'}
              >
                <RotateCcw size={15} />
                {isAr ? 'إعادة ضبط' : 'Reset'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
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
            </>
          )}
        </div>
      </header>

      {/* Players Strip */}
      <div className="talmeeh-players" aria-label={isAr ? 'اللاعبون' : 'Players'}>
        {state.players.map((p) => {
          const isGuesser = p.id === guesser?.id;
          const count = state.submittedClueCounts[p.id] ?? 0;
          const locked = !isGuesser && count >= state.requiredCluesPerHelper;
          return (
            <div
              key={p.id}
              className={`talmeeh-player-chip ${isGuesser ? 'is-guesser' : ''} ${locked ? 'is-locked' : ''}`}
            >
              <span>{p.avatar}</span>
              <strong>{p.name}</strong>
              {isGuesser ? (
                <span style={{ fontSize: '0.75rem', color: '#f59e0b', fontWeight: 700 }}>
                  <Crown size={12} style={{ display: 'inline', marginInlineEnd: 3 }} />
                  {isAr ? 'المخمّن' : 'Guesser'}
                </span>
              ) : state.phase === 'writing_clues' ? (
                <span style={{ fontSize: '0.75rem', opacity: 0.85 }}>
                  {locked ? (isAr ? '✓ مقفل' : '✓ Locked') : `${count}/${state.requiredCluesPerHelper}`}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      {/* Main Stage */}
      <main className="talmeeh-stage">
        {/* PHASE 1: PICKING NUMBER */}
        {state.phase === 'picking_number' && (
          <>
            <div className="talmeeh-stage-header">
              <div>
                <h2 className="talmeeh-stage-title">
                  {viewerIsGuesser
                    ? isAr
                      ? 'اختر رقماً من 1 إلى 5 لتحديد كلمتك السرية'
                      : 'Pick a number (1–5) for your secret word'
                    : isAr
                      ? `بانتظار ${guesser?.name} لاختيار رقم الكلمة...`
                      : `Waiting for ${guesser?.name} to pick a number...`}
                </h2>
                <p className="talmeeh-stage-subtitle">
                  {state.currentCardCategory
                    ? `${isAr ? 'الفئة:' : 'Category:'} ${loc(TALMEEH_CATEGORY_LABELS[state.currentCardCategory])}`
                    : ''}
                </p>
              </div>
            </div>

            {viewerIsGuesser ? (
              <div className="talmeeh-number-grid">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    className="talmeeh-number-btn"
                    onClick={() => onAction({ type: 'pick_number', number: num })}
                  >
                    {num}
                  </button>
                ))}
              </div>
            ) : (
              <p style={{ textAlign: 'center', opacity: 0.8, padding: '20px 0' }}>
                {isAr
                  ? 'سيتم كشف بطاقة الكلمات الخمس فور اختيار المخمّن للرقم.'
                  : 'The 5-word card will appear as soon as the Guesser picks a number.'}
              </p>
            )}
          </>
        )}

        {/* PHASE 2: WRITING CLUES */}
        {state.phase === 'writing_clues' && (
          <>
            <div className="talmeeh-stage-header">
              <div>
                <h2 className="talmeeh-stage-title">
                  {viewerIsGuesser
                    ? isAr
                      ? 'المساعدون يكتبون تلميحاتهم سراً...'
                      : 'Helpers are writing secret clues...'
                    : isAr
                      ? 'اكتب تلميحاً من كلمة واحدة فقط!'
                      : 'Write a single-word clue!'}
                </h2>
                <p className="talmeeh-stage-subtitle">
                  {viewerIsGuesser
                    ? isAr
                      ? `اخترت الرقم ${state.chosenNumber}. استعد للتخمين!`
                      : `You picked #${state.chosenNumber}. Get ready to guess!`
                    : isAr
                      ? 'ممنوع استخدام الكلمة السرية أو جذرها أو ترجمتها — والتلميحات المتشابهة ستُلغى!'
                      : 'Do not use the secret word, its root, or translation — duplicate clues cancel out!'}
                </p>
              </div>
              {!viewerIsGuesser && state.cardWords && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowCardToHelpers((v) => !v)}
                >
                  {showCardToHelpers ? <EyeOff size={15} /> : <Eye size={15} />}
                  {showCardToHelpers ? (isAr ? 'إخفاء البطاقة' : 'Hide Card') : isAr ? 'إظهار البطاقة' : 'Show Card'}
                </button>
              )}
            </div>

            {!viewerIsGuesser && state.cardWords && showCardToHelpers && (
              <div className="talmeeh-word-card">
                {state.cardWords.map((word, idx) => {
                  const num = idx + 1;
                  const isSecret = num === state.chosenNumber;
                  return (
                    <div key={num} className={`talmeeh-word-row ${isSecret ? 'is-secret' : ''}`}>
                      <span className="talmeeh-word-num">{num}</span>
                      <span>{word}</span>
                      {isSecret && (
                        <span style={{ marginInlineStart: 'auto', fontSize: '0.78rem', color: '#f59e0b' }}>
                          {isAr ? 'الكلمة السرية' : 'Secret Word'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {!viewerIsGuesser && !viewerDoneWriting && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {Array.from({ length: state.requiredCluesPerHelper }).map((_, slotIdx) => {
                  const alreadySent = state.clues.some(
                    (c) => c.playerId === viewerPlayer?.id && c.slotIndex === slotIdx
                  );
                  if (alreadySent) {
                    return (
                      <div key={slotIdx} className="talmeeh-clue-card" style={{ maxWidth: 460, margin: '0 auto', width: '100%' }}>
                        <Lock size={16} />
                        <strong>{isAr ? `تم قفل التلميح #${slotIdx + 1} سراً` : `Clue #${slotIdx + 1} locked`}</strong>
                      </div>
                    );
                  }
                  return (
                    <form
                      key={slotIdx}
                      className="talmeeh-clue-form"
                      onSubmit={(e) => handleSubmitClue(slotIdx, e)}
                      noValidate
                    >
                      <label htmlFor={`clue-input-${slotIdx}`} style={{ fontWeight: 700, fontSize: '0.9rem' }}>
                        {state.requiredCluesPerHelper > 1
                          ? isAr
                            ? `التلميح #${slotIdx + 1} (كلمة واحدة)`
                            : `Clue #${slotIdx + 1} (1 word)`
                          : isAr
                            ? 'تلميحك السري (كلمة واحدة)'
                            : 'Your secret clue (1 word)'}
                      </label>
                      <div className="talmeeh-input-row">
                        <input
                          id={`clue-input-${slotIdx}`}
                          type="text"
                          className="talmeeh-input"
                          value={clueInputs[slotIdx] ?? ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setClueInputs((prev) =>
                              slotIdx === 0 ? [val, prev[1]] : [prev[0], val]
                            );
                            if (clueError) setClueError(null);
                          }}
                          placeholder={isAr ? 'اكتب كلمة واحدة...' : 'Type one word...'}
                          autoComplete="off"
                        />
                        <button type="submit" className="btn btn-primary">
                          <Lock size={15} />
                          {isAr ? 'قفل التلميح' : 'Lock Clue'}
                        </button>
                      </div>
                    </form>
                  );
                })}
                {clueError && (
                  <p className="talmeeh-error-msg" role="alert" style={{ textAlign: 'center' }}>
                    {clueError}
                  </p>
                )}
              </div>
            )}

            {!viewerIsGuesser && viewerDoneWriting && (
              <div style={{ textAlign: 'center', padding: '16px 0', opacity: 0.9 }}>
                <Lock size={22} style={{ marginBottom: 6 }} />
                <div>
                  {isAr
                    ? 'تم قفل تلميحك سراً! بانتظار بقية المساعدين...'
                    : 'Your clue is locked! Waiting for other helpers...'}
                </div>
              </div>
            )}
          </>
        )}

        {/* PHASE 3: REVIEW CLUES (JUST ONE FILTERING) */}
        {state.phase === 'review_clues' && (
          <>
            <div className="talmeeh-stage-header">
              <div>
                <h2 className="talmeeh-stage-title">
                  {viewerIsGuesser
                    ? isAr
                      ? 'المساعدون يصفّون التلميحات المتشابهة...'
                      : 'Helpers are filtering duplicate clues...'
                    : isAr
                      ? 'مرحلة التصفية: راجع التلميحات المتشابهة'
                      : 'Filtering Phase: Review Duplicate Clues'}
                </h2>
                <p className="talmeeh-stage-subtitle">
                  {viewerIsGuesser
                    ? isAr
                      ? 'لحظات وتظهر لك التلميحات الصالحة فقط!'
                      : 'Valid clues will be revealed to you shortly!'
                    : isAr
                      ? 'التلميحات المتشابهة أُلغيت تلقائياً بعلامة حذف. اضغط على أي تلميح لتبديل حالته ثم اكشفها للمخمّن.'
                      : 'Similar clues were auto-cancelled. Click any clue to toggle, then reveal to the guesser.'}
                </p>
              </div>
            </div>

            {!viewerIsGuesser && (
              <>
                <div className="talmeeh-clues-grid">
                  {state.clues.map((clue) => {
                    const author = state.players.find((p) => p.id === clue.playerId);
                    return (
                      <button
                        key={clue.id}
                        type="button"
                        disabled={!canReviewClues}
                        className={`talmeeh-clue-card ${canReviewClues ? 'is-clickable' : ''} ${clue.isCancelled ? 'is-cancelled' : ''}`}
                        onClick={() => canReviewClues && onAction({ type: 'toggle_clue_cancel', clueId: clue.id })}
                      >
                        <span className="talmeeh-clue-author">
                          {author?.avatar} {author?.name}
                        </span>
                        <span className="talmeeh-clue-word">{clue.text}</span>
                        {clue.isCancelled && (
                          <span className="talmeeh-cancel-badge">{getCancelReasonLabel(clue.cancelReason)}</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="talmeeh-actions-row">
                  {canReviewClues ? (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => onAction({ type: 'reveal_to_guesser' })}
                    >
                      <Eye size={16} />
                      {isAr ? 'كشف التلميحات المتبقية للمخمّن' : 'Reveal Remaining Clues to Guesser'}
                    </button>
                  ) : (
                    <span className="talmeeh-waiting-note" style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                      {isAr ? 'بانتظار المضيف لمراجعة التلميحات وكشفها للمخمّن...' : 'Waiting for the host to review and reveal clues...'}
                    </span>
                  )}
                </div>
              </>
            )}
          </>
        )}

        {/* PHASE 4: GUESSING */}
        {state.phase === 'guessing' && (
          <>
            <div className="talmeeh-stage-header">
              <div>
                <h2 className="talmeeh-stage-title">
                  {viewerIsGuesser
                    ? isAr
                      ? 'حان دورك! ما هي الكلمة السرية؟'
                      : 'Your turn! What is the secret word?'
                    : isAr
                      ? `${guesser?.name} يحاول تخمين: "${state.secretWord}"`
                      : `${guesser?.name} is guessing: "${state.secretWord}"`}
                </h2>
                <p className="talmeeh-stage-subtitle">
                  {isAr
                    ? `التلميحات المتبقية: ${state.clues.filter((c) => !c.isCancelled).length} من ${state.clues.length}`
                    : `Surviving clues: ${state.clues.filter((c) => !c.isCancelled).length} of ${state.clues.length}`}
                </p>
              </div>
            </div>

            <div className="talmeeh-clues-grid">
              {state.clues
                .filter((c) => !viewerIsGuesser || !c.isCancelled)
                .map((clue) => {
                  const author = state.players.find((p) => p.id === clue.playerId);
                  return (
                    <div key={clue.id} className={`talmeeh-clue-card ${clue.isCancelled ? 'is-cancelled' : ''}`}>
                      <span className="talmeeh-clue-author">
                        {author?.avatar} {author?.name}
                      </span>
                      <span className="talmeeh-clue-word">{clue.text}</span>
                      {clue.isCancelled && (
                        <span className="talmeeh-cancel-badge">{isAr ? 'ملغى (مخفي عن المخمّن)' : 'Hidden from Guesser'}</span>
                      )}
                    </div>
                  );
                })}
              {state.clues.every((c) => c.isCancelled) && (
                <p style={{ gridColumn: '1 / -1', textAlign: 'center', opacity: 0.8 }}>
                  {isAr
                    ? 'أُلغيت جميع التلميحات! يمكنك المحاولة بالحظ أو التخطي.'
                    : 'All clues were cancelled! Take a lucky shot or skip.'}
                </p>
              )}
            </div>

            {/* Typed mode input for Guesser */}
            {state.rules.guessMode === 'typed' && viewerIsGuesser && (
              <form className="talmeeh-clue-form" onSubmit={handleSubmitGuess} noValidate>
                <div className="talmeeh-input-row">
                  <input
                    type="text"
                    className="talmeeh-input"
                    value={guessInput}
                    onChange={(e) => {
                      setGuessInput(e.target.value);
                      if (guessError) setGuessError(null);
                    }}
                    placeholder={isAr ? 'اكتب تخمينك هنا...' : 'Type your guess...'}
                    autoComplete="off"
                  />
                  <button type="submit" className="btn btn-primary">
                    <Send size={15} />
                    {isAr ? 'تأكيد التخمين' : 'Submit Guess'}
                  </button>
                </div>
                {guessError && (
                  <p className="talmeeh-error-msg" role="alert">
                    {guessError}
                  </p>
                )}
              </form>
            )}

            {/* Verbal mode buttons for Host / Helpers */}
            {state.rules.guessMode === 'verbal' && (!viewerIsGuesser || mode === 'local') && canHostControl && (
              <div className="talmeeh-actions-row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onAction({ type: 'mark_verbal_result', outcome: 'correct' })}
                >
                  <Check size={16} />
                  {isAr ? 'تخمين صحيح (+1)' : 'Correct (+1)'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ color: '#f87171', borderColor: 'rgba(239,68,68,0.45)' }}
                  onClick={() => onAction({ type: 'mark_verbal_result', outcome: 'wrong' })}
                >
                  <XCircle size={16} />
                  {isAr ? 'تخمين خاطئ' : 'Wrong Guess'}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => onAction({ type: 'mark_verbal_result', outcome: 'skipped' })}
                >
                  <SkipForward size={16} />
                  {isAr ? 'تخطّي' : 'Skip'}
                </button>
              </div>
            )}
          </>
        )}

        {/* PHASE 5: ROUND RESULT */}
        {state.phase === 'round_result' && (
          <>
            <div className={`talmeeh-outcome-banner is-${state.lastOutcome ?? 'skipped'}`}>
              <h2 style={{ margin: '0 0 6px' }}>
                {state.lastOutcome === 'correct'
                  ? isAr
                    ? 'إجابة صحيحة! +1 نقطة'
                    : 'Correct Guess! +1 Point'
                  : state.lastOutcome === 'wrong'
                    ? isAr
                      ? 'تخمين خاطئ!'
                      : 'Wrong Guess!'
                    : isAr
                      ? 'تم تخطّي الجولة'
                      : 'Round Skipped'}
              </h2>
              <p style={{ margin: 0, fontSize: '1.05rem' }}>
                {isAr ? 'الكلمة السرية كانت:' : 'Secret Word:'}{' '}
                <strong style={{ fontSize: '1.25rem' }}>{state.secretWord}</strong>
              </p>
              {state.lastGuessText && (
                <p style={{ margin: '4px 0 0', opacity: 0.85 }}>
                  {isAr ? `تخمين ${guesser?.name}: ${state.lastGuessText}` : `${guesser?.name}'s guess: ${state.lastGuessText}`}
                </p>
              )}
            </div>

            <div className="talmeeh-clues-grid">
              {state.clues.map((clue) => {
                const author = state.players.find((p) => p.id === clue.playerId);
                return (
                  <div key={clue.id} className={`talmeeh-clue-card ${clue.isCancelled ? 'is-cancelled' : ''}`}>
                    <span className="talmeeh-clue-author">
                      {author?.avatar} {author?.name}
                    </span>
                    <span className="talmeeh-clue-word">{clue.text}</span>
                    {clue.isCancelled && (
                      <span className="talmeeh-cancel-badge">{getCancelReasonLabel(clue.cancelReason)}</span>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="talmeeh-actions-row">
              {canHostControl ? (
                <button type="button" className="btn btn-primary" onClick={() => onAction({ type: 'next_round' })}>
                  {isAr ? 'الجولة التالية' : 'Next Round'}
                </button>
              ) : (
                <span style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                  {isAr ? 'بانتظار المضيف لبدء الجولة التالية...' : 'Waiting for host to start next round...'}
                </span>
              )}
            </div>
          </>
        )}

        {/* PHASE 6: FINISHED */}
        {state.phase === 'finished' && (
          <>
            <div className="talmeeh-outcome-banner is-correct">
              <div style={{ fontSize: '2.6rem', marginBottom: 6 }}>{rating.badge}</div>
              <h2 style={{ margin: '0 0 4px' }}>{loc(rating.title)}</h2>
              <p style={{ margin: '0 0 8px', opacity: 0.85 }}>{loc(rating.description)}</p>
              <div style={{ fontSize: '1.3rem', fontWeight: 900 }}>
                {isAr
                  ? `النتيجة النهائية: ${state.score} من ${state.totalRoundsTarget}`
                  : `Final Score: ${state.score} / ${state.totalRoundsTarget}`}
              </div>
            </div>

            <h3 style={{ margin: '6px 0 0', fontSize: '1rem' }}>
              {isAr ? 'سجل الجولات والتلميحات الملغاة:' : 'Round Log & Cancelled Clues:'}
            </h3>
            <div className="talmeeh-history-list">
              {state.history.map((rec) => {
                const g = state.players.find((p) => p.id === rec.guesserId);
                return (
                  <div key={rec.roundNumber} className="talmeeh-history-item">
                    <div className="talmeeh-history-top">
                      <span>
                        #{rec.roundNumber} — {rec.secretWord} ({g?.name})
                      </span>
                      <span>
                        {rec.outcome === 'correct'
                          ? '✅'
                          : rec.outcome === 'wrong'
                            ? '❌'
                            : '⏭️'}
                      </span>
                    </div>
                    <div className="talmeeh-history-clues">
                      {rec.clues.map((c) => (
                        <span key={c.id} className={`talmeeh-mini-clue ${c.isCancelled ? 'is-cancelled' : ''}`}>
                          {c.text}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="talmeeh-actions-row">
              <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
                <RotateCcw size={16} />
                {isAr ? 'مباراة جديدة' : 'Play Again'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={onReturnToLobby}>
                {isAr ? 'العودة للغرفة' : 'Return to Lobby'}
              </button>
            </div>
          </>
        )}
      </main>

      {/* Rules Modal (<dialog>) */}
      <dialog ref={rulesDialogRef} className="talmeeh-dialog" aria-labelledby="talmeeh-rules-title">
        <div className="talmeeh-dialog-header">
          <h1 id="talmeeh-rules-title">{isAr ? 'قواعد لعبة التلميح' : 'Al-Talmeeh Rules'}</h1>
          <form method="dialog">
            <button type="submit" className="btn btn-ghost" aria-label={isAr ? 'إغلاق' : 'Close'}>
              <X size={16} />
            </button>
          </form>
        </div>
        <ul style={{ margin: 0, paddingInlineStart: 20, lineHeight: 1.7, fontSize: '0.94rem' }}>
          <li>
            {isAr
              ? 'في كل جولة يكون هناك مخمّن واحد وبقية اللاعبين مساعدون.'
              : 'Each round has 1 Guesser and the rest are Helpers.'}
          </li>
          <li>
            {isAr
              ? 'يختار المخمّن رقماً من 1 إلى 5 دون رؤية البطاقة لتحديد الكلمة السرية.'
              : 'The Guesser picks a number 1–5 blindly to choose the secret word.'}
          </li>
          <li>
            {isAr
              ? 'يكتب كل مساعد تلميحاً من كلمة واحدة سراً (ممنوع الكلمة السرية أو جذرها أو ترجمتها).'
              : 'Each Helper secretly writes a 1-word clue (no secret word, roots, or translations).'}
          </li>
          <li>
            {isAr
              ? 'أي تلميحين متطابقين أو متشابهين جداً يُلغيان تلقائياً ولا يراهما المخمّن!'
              : 'Identical or very similar clues cancel each other out and are hidden from the Guesser!'}
          </li>
          <li>
            {isAr
              ? 'التخمين الصحيح = +1 نقطة. التخطي يخسر البطاقة الحالية، والخطأ يخصم بطاقة إضافية (حسب الإعدادات).'
              : 'Correct = +1 point. Skip loses the current card; wrong guess loses an extra card (configurable).'}
          </li>
        </ul>
      </dialog>

      {/* Custom Words Modal (<dialog>) */}
      <dialog ref={customDialogRef} className="talmeeh-dialog" aria-labelledby="talmeeh-custom-title">
        <div className="talmeeh-dialog-header">
          <h1 id="talmeeh-custom-title">{isAr ? 'إضافة كلمات مخصصة' : 'Add Custom Words'}</h1>
          <form method="dialog">
            <button type="submit" className="btn btn-ghost" aria-label={isAr ? 'إغلاق' : 'Close'}>
              <X size={16} />
            </button>
          </form>
        </div>
        <form onSubmit={handleAddCustomWords} style={{ display: 'flex', flexDirection: 'column', gap: 12 }} noValidate>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.9rem', fontWeight: 700 }}>
            {isAr ? 'الفئة' : 'Category'}
            <select
              className="talmeeh-input"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value as TalmeehWordCategory)}
            >
              {(['general', 'food', 'places', 'objects', 'nature', 'culture'] as TalmeehWordCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {loc(TALMEEH_CATEGORY_LABELS[cat])}
                </option>
              ))}
            </select>
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.9rem', fontWeight: 700 }}>
            {isAr ? 'اكتب الكلمات (افصل بينها بفاصلة أو سطر جديد)' : 'Enter words (comma or newline separated)'}
            <textarea
              className="talmeeh-input"
              rows={4}
              value={customWordsText}
              onChange={(e) => {
                setCustomWordsText(e.target.value);
                if (customError) setCustomError(null);
              }}
              placeholder={isAr ? 'مثال: كبسة، سفينة، مجرة، قهوة، سيف' : 'e.g. Compass, Falcon, Coffee, Galaxy, Lantern'}
            />
          </label>
          {customError && (
            <p className="talmeeh-error-msg" role="alert">
              {customError}
            </p>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="submit" className="btn btn-primary">
              <Plus size={15} />
              {isAr ? 'إضافة للسحب' : 'Add to Deck'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
};
