import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  Clock,
  Eye,
  EyeOff,
  Home,
  ListPlus,
  MessageSquare,
  Play,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Vote,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  SPYFALL_CATEGORY_LABELS,
  type ChatMessage,
  type QuickReaction,
  type SanitizedSpyfallState,
  type SpyfallAction,
  type SpyfallCategoryId,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import '../../styles/spyfall.css';

export interface SpyfallGameProps {
  mode: 'online' | 'local';
  state: SanitizedSpyfallState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  canUndo?: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: SpyfallAction) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

interface SavedCustomList {
  id: string;
  name: string;
  words: string[];
}

const CUSTOM_LISTS_KEY = 'al7bayb_spyfall_custom_lists_v1';

function loadSavedCustomLists(): SavedCustomList[] {
  try {
    const raw = localStorage.getItem(CUSTOM_LISTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCustomLists(lists: SavedCustomList[]): void {
  try {
    localStorage.setItem(CUSTOM_LISTS_KEY, JSON.stringify(lists));
  } catch {
    // ignore storage errors
  }
}

function formatTimer(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

const SAMPLE_QUESTIONS = {
  ar: [
    'هل نحتاج إلى لباس خاص في هذا المكان أو هذه الحالة؟',
    'هل تزور أو تستخدم هذا الشيء في الصباح عادةً أم في المساء؟',
    'كم تبلغ التكلفة التقريبية للذهاب إلى هنا أو الحصول عليه؟',
    'هل يوجد صوت مرتفع أم هدوء تام هناك؟',
    'هل يمكن للأطفال الاستمتاع به بسهولة؟',
    'هل يرتبط هذا الشيء بالسفر أو العمل أم بالترفيه؟',
  ],
  en: [
    'Do people usually wear special clothes or gear for this?',
    'Is this more common during the day or at night?',
    'Roughly how expensive is it to visit or use this?',
    'Is it usually loud or quiet there?',
    'Would kids enjoy this easily?',
    'Is it more related to work, travel, or entertainment?',
  ],
};

function setupDialogLightDismiss(dialog: HTMLDialogElement | null): (() => void) | undefined {
  if (!dialog) return undefined;
  if ('closedBy' in HTMLDialogElement.prototype) return undefined;
  const outside = (e: PointerEvent) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedOutside = false;
  const onDown = (e: PointerEvent) => {
    pressedOutside = outside(e);
  };
  const onUp = (e: PointerEvent) => {
    if (pressedOutside && outside(e)) dialog.close();
  };
  dialog.addEventListener('pointerdown', onDown);
  dialog.addEventListener('pointerup', onUp);
  return () => {
    dialog.removeEventListener('pointerdown', onDown);
    dialog.removeEventListener('pointerup', onUp);
  };
}

export const SpyfallGame: React.FC<SpyfallGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  isHost,
  chat,
  onAction,
  onSendChat,
  onReturnToLobby,
}) => {
  const { lang, loc } = useI18n();
  const isAr = lang === 'ar';

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [muted, setMuted] = useState(() => soundEngine.isMuted());

  // Privacy toggles
  const [localRevealOpen, setLocalRevealOpen] = useState(false);
  const [localVoteOpen, setLocalVoteOpen] = useState(false);
  const [onlineCardVisible, setOnlineCardVisible] = useState(true);
  const [discussionPeekOpen, setDiscussionPeekOpen] = useState(false);

  // Imposter free-text guess
  const [guessText, setGuessText] = useState('');

  // Online chat input
  const [chatInput, setChatInput] = useState('');

  // New round quick category selector
  const [nextRoundCategory, setNextRoundCategory] = useState<'all' | SpyfallCategoryId>(
    state.rules.category
  );

  // Custom word lists modal state
  const [savedLists, setSavedLists] = useState<SavedCustomList[]>(() => loadSavedCustomLists());
  const [newListName, setNewListName] = useState('');
  const [newListWords, setNewListWords] = useState('');
  const [customError, setCustomError] = useState<string | null>(null);

  const rulesDialogRef = useRef<HTMLDialogElement | null>(null);
  const customDialogRef = useRef<HTMLDialogElement | null>(null);

  // Audio alert tracking refs per round
  const warned60Ref = useRef(false);
  const warned10Ref = useRef(false);
  const timeoutFiredRef = useRef(false);

  useEffect(() => {
    const clean1 = setupDialogLightDismiss(rulesDialogRef.current);
    const clean2 = setupDialogLightDismiss(customDialogRef.current);
    return () => {
      clean1?.();
      clean2?.();
    };
  }, []);

  // Reset local privacy & alert flags when round/phase/index changes
  useEffect(() => {
    setLocalRevealOpen(false);
  }, [state.roundNumber, state.localRevealIndex, state.phase]);

  useEffect(() => {
    setLocalVoteOpen(false);
  }, [state.roundNumber, state.localVoteIndex, state.voteRound, state.phase]);

  useEffect(() => {
    warned60Ref.current = false;
    warned10Ref.current = false;
    timeoutFiredRef.current = false;
    setGuessText('');
    setDiscussionPeekOpen(false);
  }, [state.roundNumber]);

  // Live countdown ticker during discussion
  useEffect(() => {
    if (state.phase !== 'discussion' || !state.discussionEndsAt) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [state.phase, state.discussionEndsAt]);

  const remainingMs = useMemo(() => {
    if (state.phase === 'discussion' && state.discussionEndsAt) {
      return Math.max(0, state.discussionEndsAt - nowMs);
    }
    return state.discussionRemainingMs ?? state.discussionDurationSec * 1000;
  }, [state.phase, state.discussionEndsAt, state.discussionRemainingMs, state.discussionDurationSec, nowMs]);

  const remainingSec = Math.ceil(remainingMs / 1000);
  const isUrgent = state.phase === 'discussion' && remainingSec <= 60;

  // Timer audio alerts & auto-timeout
  useEffect(() => {
    if (state.phase !== 'discussion' || !state.discussionEndsAt) return;
    if (remainingSec <= 60 && remainingSec > 10 && !warned60Ref.current) {
      warned60Ref.current = true;
      soundEngine.play('safe');
    }
    if (remainingSec <= 10 && remainingSec > 0 && !warned10Ref.current) {
      warned10Ref.current = true;
      soundEngine.play('burn');
    }
    if (remainingMs <= 0 && !timeoutFiredRef.current) {
      timeoutFiredRef.current = true;
      soundEngine.play('eat');
      if (mode === 'local' || isHost) {
        onAction({ type: 'timeout_discussion' });
      }
    }
  }, [state.phase, state.discussionEndsAt, remainingSec, remainingMs, mode, isHost, onAction]);

  // Play win sound on finish
  useEffect(() => {
    if (state.phase === 'finished') {
      soundEngine.play('win');
    }
  }, [state.phase]);

  const toggleMute = () => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  };

  const alivePlayers = useMemo(() => state.players.filter((p) => !p.eliminated), [state.players]);
  const viewerPlayer = useMemo(
    () => state.players.find((p) => p.id === viewerPlayerId) ?? null,
    [state.players, viewerPlayerId]
  );

  // Local active voter (first alive player who hasn't voted yet)
  const localPendingVoter = useMemo(() => {
    if (mode !== 'local' || state.phase !== 'voting') return null;
    return alivePlayers.find((p) => !state.votedPlayerIds.includes(p.id)) ?? null;
  }, [mode, state.phase, alivePlayers, state.votedPlayerIds]);

  const currentLocalRevealPlayer = state.players[state.localRevealIndex] ?? null;
  const askerPlayer = state.players[state.askerIndex] ?? state.players[0];
  const targetPlayer = state.players[state.targetIndex] ?? state.players[1] ?? state.players[0];
  const guessingImposter = state.players.find((p) => p.id === state.guessingImposterId) ?? null;

  const progressPct = Math.min(
    100,
    Math.max(0, (remainingMs / (state.discussionDurationSec * 1000)) * 100)
  );

  const sampleTip = useMemo(() => {
    const list = isAr ? SAMPLE_QUESTIONS.ar : SAMPLE_QUESTIONS.en;
    return list[(state.askerIndex + state.roundNumber) % list.length];
  }, [isAr, state.askerIndex, state.roundNumber]);

  const handleSaveCustomList = (e: React.FormEvent) => {
    e.preventDefault();
    const words = newListWords
      .split(/[\n,،]+/)
      .map((w) => w.trim())
      .filter((w) => w.length > 0);
    if (words.length < 2) {
      setCustomError(
        isAr ? 'أضف كلمتين على الأقل مفصولة بفاصلة أو سطر جديد' : 'Add at least 2 words separated by commas or new lines'
      );
      return;
    }
    const name =
      newListName.trim() || (isAr ? `قائمة مخصصة ${savedLists.length + 1}` : `Custom List ${savedLists.length + 1}`);
    const next: SavedCustomList[] = [
      { id: `${Date.now()}`, name, words: Array.from(new Set(words)) },
      ...savedLists,
    ];
    setSavedLists(next);
    saveCustomLists(next);
    setNewListName('');
    setNewListWords('');
    setCustomError(null);
  };

  const handleDeleteCustomList = (id: string) => {
    const next = savedLists.filter((l) => l.id !== id);
    setSavedLists(next);
    saveCustomLists(next);
  };

  const handlePlayCustomList = (words: string[]) => {
    customDialogRef.current?.close();
    onAction({ type: 'set_custom_words', words, startImmediately: true });
  };

  const phaseLabel = (() => {
    switch (state.phase) {
      case 'reveal':
        return isAr ? 'كشف الأدوار' : 'Role Reveal';
      case 'discussion':
        return isAr ? 'الأسئلة والنقاش' : 'Discussion';
      case 'voting':
        return isAr ? 'التصويت' : 'Voting';
      case 'imposter_guess':
        return isAr ? 'تخمين الجاسوس' : 'Imposter Guess';
      case 'finished':
        return isAr ? 'النتيجة النهائية' : 'Final Result';
    }
  })();

  const canActAsOnlineVoter =
    mode === 'online' &&
    state.phase === 'voting' &&
    viewerPlayer &&
    !viewerPlayer.eliminated &&
    !state.votedPlayerIds.includes(viewerPlayerId);

  const canGuessAsImposter =
    state.phase === 'imposter_guess' &&
    (mode === 'local' || viewerPlayerId === state.guessingImposterId);

  return (
    <div className="spyfall-shell">
      {/* Top HUD */}
      <div className="spyfall-hud">
        <div className="spyfall-stats">
          <span className="spyfall-pill">
            <Sparkles size={15} />
            {isAr ? `الجولة ${state.roundNumber}` : `Round ${state.roundNumber}`}
          </span>
          <span className="spyfall-pill">{phaseLabel}</span>
          <span className={`spyfall-pill spyfall-pill--timer ${isUrgent ? 'is-urgent' : ''}`}>
            <Clock size={15} />
            {formatTimer(remainingMs)}
          </span>
        </div>

        <div className="spyfall-toolbar">
          {state.rules.allowCustomWords && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => customDialogRef.current?.showModal()}
              title={isAr ? 'قوائم كلمات مخصصة' : 'Custom word lists'}
            >
              <ListPlus size={16} />
              <span>{isAr ? 'كلمات مخصصة' : 'Custom Words'}</span>
            </button>
          )}
          <button
            type="button"
            className="btn-secondary"
            onClick={() => rulesDialogRef.current?.showModal()}
            title={isAr ? 'قواعد اللعبة' : 'Game Rules'}
          >
            <BookOpen size={16} />
            <span>{isAr ? 'القواعد' : 'Rules'}</span>
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={toggleMute}
            aria-label={muted ? (isAr ? 'تفعيل الصوت' : 'Unmute') : isAr ? 'كتم الصوت' : 'Mute'}
            title={muted ? (isAr ? 'تفعيل الصوت' : 'Unmute') : isAr ? 'كتم الصوت' : 'Mute'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          {(mode === 'local' || isHost) && (
            <>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onAction({ type: 'new_round', category: nextRoundCategory })}
                title={isAr ? 'بدء جولة جديدة' : 'New Round'}
              >
                <RotateCcw size={16} />
                <span>{isAr ? 'جولة جديدة' : 'New Round'}</span>
              </button>
              <button
                type="button"
                className="btn-secondary"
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
                <Home size={16} />
                <span>{isAr ? 'الغرفة' : 'Lobby'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Stage */}
      <div className="spyfall-stage">
        {/* PHASE 1: ROLE REVEAL */}
        {state.phase === 'reveal' && mode === 'local' && currentLocalRevealPlayer && (
          <div className="spyfall-center-card">
            <div className="spyfall-pill">
              <Users size={15} />
              {isAr
                ? `اللاعب ${state.localRevealIndex + 1} من ${state.players.length}`
                : `Player ${state.localRevealIndex + 1} of ${state.players.length}`}
            </div>

            <h2 style={{ margin: 0, fontSize: '1.45rem' }}>
              {currentLocalRevealPlayer.avatar} {currentLocalRevealPlayer.name}
            </h2>

            {!localRevealOpen ? (
              <>
                <p style={{ opacity: 0.8, maxWidth: 420, margin: 0 }}>
                  {isAr
                    ? 'تأكد أن لا أحد ينظر إلى الشاشة غيرك، ثم اضغط لكشف دورك السري.'
                    : 'Make sure no one else is looking at the screen, then tap to reveal your secret role.'}
                </p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    soundEngine.play('card');
                    setLocalRevealOpen(true);
                  }}
                >
                  <Eye size={18} />
                  <span>{isAr ? 'اضغط لكشف دورك' : 'Tap to Reveal Role'}</span>
                </button>
              </>
            ) : (
              <>
                <div
                  className={`spyfall-role-card ${
                    state.viewerRole === 'imposter' ? 'is-imposter' : 'is-civilian'
                  }`}
                >
                  {state.viewerRole === 'imposter' ? (
                    <>
                      <ShieldAlert size={36} color="#ef4444" />
                      <div className="spyfall-secret-word" style={{ color: '#ef4444' }}>
                        {isAr ? 'أنت الجاسوس!' : 'You are the Imposter!'}
                      </div>
                      {state.categoryLabel ? (
                        <div className="spyfall-pill">
                          {isAr ? `الفئة: ${loc(state.categoryLabel)}` : `Category: ${loc(state.categoryLabel)}`}
                        </div>
                      ) : (
                        <div className="spyfall-pill">
                          {isAr ? 'الفئة مخفية' : 'Category Hidden'}
                        </div>
                      )}
                      <p style={{ margin: 0, opacity: 0.85, fontSize: '0.92rem' }}>
                        {isAr
                          ? 'تظاهر بمعرفة الكلمة وأجب بذكاء دون أن تكشف نفسك، وحاول استنتاجها من أسئلة الآخرين!'
                          : 'Blend in, answer convincingly, and figure out the secret word from their questions!'}
                      </p>
                    </>
                  ) : (
                    <>
                      <UserCheck size={34} color="#16a34a" />
                      <div style={{ fontSize: '0.9rem', opacity: 0.8 }}>
                        {isAr ? 'الكلمة السرية هي:' : 'Secret Word:'}
                      </div>
                      <div className="spyfall-secret-word">
                        {state.secretWord ? loc(state.secretWord) : '—'}
                      </div>
                      {state.categoryLabel && (
                        <div className="spyfall-pill">
                          {isAr ? `الفئة: ${loc(state.categoryLabel)}` : `Category: ${loc(state.categoryLabel)}`}
                        </div>
                      )}
                      <p style={{ margin: 0, opacity: 0.85, fontSize: '0.92rem' }}>
                        {isAr
                          ? 'اسأل أسئلة ذكية وغير مباشرة للتأكد من أن البقية يعرفونها، دون كشفها للجاسوس!'
                          : 'Ask clever indirect questions to spot who does not know the word without giving it away!'}
                      </p>
                    </>
                  )}
                </div>

                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    soundEngine.play('card');
                    setLocalRevealOpen(false);
                    onAction({ type: 'next_local_reveal' });
                  }}
                >
                  <EyeOff size={18} />
                  <span>
                    {state.localRevealIndex + 1 >= state.players.length
                      ? isAr
                        ? 'إخفاء وبدء النقاش'
                        : 'Hide & Start Discussion'
                      : isAr
                        ? 'إخفاء وتمرير للاعب التالي'
                        : 'Hide & Pass to Next Player'}
                  </span>
                </button>
              </>
            )}
          </div>
        )}

        {state.phase === 'reveal' && mode === 'online' && (
          <div className="spyfall-center-card">
            <h2 style={{ margin: 0 }}>
              {isAr ? 'بطاقتك السرية (شاشة خاصة)' : 'Your Secret Card (Private Screen)'}
            </h2>

            <button
              type="button"
              className="btn-secondary"
              onClick={() => setOnlineCardVisible((v) => !v)}
            >
              {onlineCardVisible ? <EyeOff size={16} /> : <Eye size={16} />}
              <span>
                {onlineCardVisible
                  ? isAr
                    ? 'إخفاء البطاقة'
                    : 'Hide Card'
                  : isAr
                    ? 'إظهار البطاقة'
                    : 'Show Card'}
              </span>
            </button>

            {onlineCardVisible ? (
              <div
                className={`spyfall-role-card ${
                  state.viewerRole === 'imposter' ? 'is-imposter' : 'is-civilian'
                }`}
              >
                {state.viewerRole === 'imposter' ? (
                  <>
                    <ShieldAlert size={36} color="#ef4444" />
                    <div className="spyfall-secret-word" style={{ color: '#ef4444' }}>
                      {isAr ? 'أنت الجاسوس!' : 'You are the Imposter!'}
                    </div>
                    {state.categoryLabel && (
                      <div className="spyfall-pill">
                        {isAr ? `الفئة: ${loc(state.categoryLabel)}` : `Category: ${loc(state.categoryLabel)}`}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <UserCheck size={34} color="#16a34a" />
                    <div style={{ fontSize: '0.9rem', opacity: 0.8 }}>
                      {isAr ? 'الكلمة السرية:' : 'Secret Word:'}
                    </div>
                    <div className="spyfall-secret-word">
                      {state.secretWord ? loc(state.secretWord) : '—'}
                    </div>
                    {state.categoryLabel && (
                      <div className="spyfall-pill">
                        {isAr ? `الفئة: ${loc(state.categoryLabel)}` : `Category: ${loc(state.categoryLabel)}`}
                      </div>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="spyfall-role-card">
                <EyeOff size={28} />
                <span>{isAr ? 'البطاقة مخفية للحماية' : 'Card hidden for privacy'}</span>
              </div>
            )}

            <div className="spyfall-players-grid" style={{ width: '100%' }}>
              {state.players.map((p) => (
                <div
                  key={p.id}
                  className="spyfall-pill"
                  style={{
                    justifyContent: 'space-between',
                    borderColor: p.readyForDiscussion ? 'rgba(22,163,74,0.5)' : undefined,
                  }}
                >
                  <span>
                    {p.avatar} {p.name}
                  </span>
                  <span>{p.readyForDiscussion ? '✅' : '⏳'}</span>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
              {viewerPlayer && !viewerPlayer.readyForDiscussion && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => onAction({ type: 'ready_for_discussion' })}
                >
                  <Check size={18} />
                  <span>{isAr ? 'جاهز للنقاش' : 'Ready for Discussion'}</span>
                </button>
              )}
              {isHost && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => onAction({ type: 'start_discussion' })}
                >
                  <Play size={16} />
                  <span>{isAr ? 'بدء النقاش الآن' : 'Start Discussion Now'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* PHASE 2: DISCUSSION & QUESTIONS */}
        {state.phase === 'discussion' && (
          <>
            <div className="spyfall-timer-hero">
              <div style={{ fontSize: '0.9rem', opacity: 0.8 }}>
                {isAr ? 'الوقت المتبقي للأسئلة والنقاش' : 'Discussion Time Remaining'}
              </div>
              <div className={`spyfall-timer-digits ${isUrgent ? 'is-urgent' : ''}`}>
                {formatTimer(remainingMs)}
              </div>
              <div className="spyfall-progress-track">
                <div
                  className={`spyfall-progress-fill ${isUrgent ? 'is-urgent' : ''}`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    soundEngine.play('eat');
                    onAction({ type: 'start_voting' });
                  }}
                >
                  <Vote size={18} />
                  <span>{isAr ? 'إيقاف المؤقّت وبدء التصويت' : 'Stop Timer & Start Voting'}</span>
                </button>

                {(mode === 'local' || isHost) && (
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => onAction({ type: 'extend_timer', extraSeconds: 120 })}
                  >
                    <Plus size={16} />
                    <span>{isAr ? '+2 دقيقة' : '+2 Min'}</span>
                  </button>
                )}
              </div>
            </div>

            {state.rules.questionTurnTracker && (
              <div className="spyfall-turn-box">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ fontWeight: 800, fontSize: '1.02rem' }}>
                    {askerPlayer?.avatar} {askerPlayer?.name}{' '}
                    <span style={{ opacity: 0.75 }}>{isAr ? 'يسأل ⬅️' : 'asks ➡️'}</span>{' '}
                    {targetPlayer?.avatar} {targetPlayer?.name}
                  </div>
                  <div style={{ fontSize: '0.86rem', opacity: 0.85 }}>
                    {isAr ? `فكرة سؤال: "${sampleTip}"` : `Sample question: "${sampleTip}"`}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => onAction({ type: 'next_question_turn' })}
                >
                  <span>{isAr ? 'السؤال التالي' : 'Next Turn'}</span>
                </button>
              </div>
            )}

            {/* Online privacy peek */}
            {mode === 'online' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  type="button"
                  className="btn-secondary"
                  style={{ alignSelf: 'flex-start' }}
                  onClick={() => setDiscussionPeekOpen((v) => !v)}
                >
                  {discussionPeekOpen ? <EyeOff size={16} /> : <Eye size={16} />}
                  <span>
                    {discussionPeekOpen
                      ? isAr
                        ? 'إخفاء بطاقتي السرية'
                        : 'Hide My Secret Card'
                      : isAr
                        ? 'معاينة بطاقتي السرية'
                        : 'Peek My Secret Card'}
                  </span>
                </button>
                {discussionPeekOpen && (
                  <div className="spyfall-banner spyfall-banner--win">
                    {state.viewerRole === 'imposter'
                      ? isAr
                        ? `أنت الجاسوس! ${state.categoryLabel ? `(الفئة: ${loc(state.categoryLabel)})` : ''}`
                        : `You are the Imposter! ${state.categoryLabel ? `(Category: ${loc(state.categoryLabel)})` : ''}`
                      : isAr
                        ? `الكلمة السرية: ${state.secretWord ? loc(state.secretWord) : '—'} ${
                            state.categoryLabel ? `(${loc(state.categoryLabel)})` : ''
                          }`
                        : `Secret Word: ${state.secretWord ? loc(state.secretWord) : '—'} ${
                            state.categoryLabel ? `(${loc(state.categoryLabel)})` : ''
                          }`}
                  </div>
                )}
              </div>
            )}

            {/* Online optional text chat */}
            {mode === 'online' && onSendChat && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  padding: 12,
                  borderRadius: 14,
                  border: '1px solid var(--border-subtle, rgba(255,255,255,0.12))',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.9rem' }}>
                  <MessageSquare size={15} />
                  <span>{isAr ? 'شات الأسئلة النصي (اختياري)' : 'Text Q&A Chat (Optional)'}</span>
                </div>
                <div style={{ maxHeight: 140, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {chat.length === 0 ? (
                    <span style={{ opacity: 0.6, fontSize: '0.85rem' }}>
                      {isAr ? 'يمكنكم استخدام الشات أو النقاش الصوتي...' : 'Use voice or chat to ask questions...'}
                    </span>
                  ) : (
                    chat.slice(-15).map((m) => (
                      <div key={m.id} style={{ fontSize: '0.88rem' }}>
                        <strong>{m.playerName}:</strong> {m.text}
                      </div>
                    ))
                  )}
                </div>
                <form
                  style={{ display: 'flex', gap: 8 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!chatInput.trim()) return;
                    onSendChat(chatInput.trim());
                    setChatInput('');
                  }}
                >
                  <input
                    type="text"
                    className="input-field"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={isAr ? 'اكتب سؤالاً أو إجابة...' : 'Type a question or answer...'}
                    style={{ flex: 1 }}
                  />
                  <button type="submit" className="btn-secondary">
                    <Send size={15} />
                  </button>
                </form>
              </div>
            )}
          </>
        )}

        {/* PHASE 3: VOTING */}
        {state.phase === 'voting' && (
          <div className="spyfall-center-card">
            {state.lastVoteSummary?.wasTie && (
              <div className="spyfall-banner spyfall-banner--warn" style={{ width: '100%' }}>
                {isAr
                  ? 'تعادلت الأصوات في الجولة الأولى! هذه جولة تصويت فاصلة.'
                  : 'First vote tied! This is a tie-breaker revote.'}
              </div>
            )}

            <div className="spyfall-pill">
              <Vote size={15} />
              {isAr
                ? `التصويت السري (${state.votedPlayerIds.length} / ${alivePlayers.length})`
                : `Secret Voting (${state.votedPlayerIds.length} / ${alivePlayers.length})`}
            </div>

            {mode === 'local' && localPendingVoter && (
              <>
                <h2 style={{ margin: 0 }}>
                  {localPendingVoter.avatar} {localPendingVoter.name}
                </h2>
                {!localVoteOpen ? (
                  <>
                    <p style={{ opacity: 0.8, margin: 0 }}>
                      {isAr
                        ? 'مرّر الجهاز لهذا اللاعب ليصوّت بسرية على من يشك أنه الجاسوس.'
                        : 'Pass the device to this player to cast their secret vote.'}
                    </p>
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => setLocalVoteOpen(true)}
                    >
                      <Vote size={18} />
                      <span>{isAr ? 'اضغط للتصويت بسرية' : 'Tap to Vote Secretly'}</span>
                    </button>
                  </>
                ) : (
                  <div className="spyfall-players-grid" style={{ width: '100%' }}>
                    {alivePlayers
                      .filter((p) => p.id !== localPendingVoter.id)
                      .map((suspect) => (
                        <button
                          key={suspect.id}
                          type="button"
                          className="spyfall-suspect-btn"
                          onClick={() => {
                            soundEngine.play('card');
                            setLocalVoteOpen(false);
                            onAction({ type: 'cast_vote', targetId: suspect.id });
                          }}
                        >
                          <span>
                            {suspect.avatar} {suspect.name}
                          </span>
                          <Vote size={16} />
                        </button>
                      ))}
                  </div>
                )}
              </>
            )}

            {mode === 'online' && (
              <>
                <h2 style={{ margin: 0 }}>
                  {canActAsOnlineVoter
                    ? isAr
                      ? 'صوّت على من تشك أنه الجاسوس'
                      : 'Vote for who you suspect is the Imposter'
                    : isAr
                      ? 'تم تسجيل صوتك — بانتظار بقية اللاعبين'
                      : 'Vote recorded — waiting for other players'}
                </h2>

                <div className="spyfall-players-grid" style={{ width: '100%' }}>
                  {alivePlayers.map((p) => {
                    const hasVoted = state.votedPlayerIds.includes(p.id);
                    const isSelf = p.id === viewerPlayerId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        className="spyfall-suspect-btn"
                        disabled={!canActAsOnlineVoter || isSelf}
                        onClick={() => {
                          soundEngine.play('card');
                          onAction({ type: 'cast_vote', targetId: p.id });
                        }}
                      >
                        <span>
                          {p.avatar} {p.name} {isSelf ? (isAr ? '(أنت)' : '(You)') : ''}
                        </span>
                        <span>{hasVoted ? '✅' : isSelf ? '—' : '🎯'}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {/* PHASE 4: IMPOSTER LAST-CHANCE GUESS */}
        {state.phase === 'imposter_guess' && (
          <div className="spyfall-center-card">
            <div className="spyfall-banner spyfall-banner--imposter" style={{ width: '100%' }}>
              {isAr
                ? `🎯 تم كشف الجاسوس: ${guessingImposter?.avatar ?? ''} ${guessingImposter?.name ?? ''}!`
                : `🎯 Imposter Caught: ${guessingImposter?.avatar ?? ''} ${guessingImposter?.name ?? ''}!`}
            </div>

            <h2 style={{ margin: 0 }}>
              {isAr ? 'الفرصة الأخيرة للجاسوس!' : "Imposter's Last-Chance Guess!"}
            </h2>
            <p style={{ margin: 0, opacity: 0.85, maxWidth: 460 }}>
              {isAr
                ? 'إذا استطاع الجاسوس تخمين الكلمة السرية الآن، سيفوز بالجولة فوراً!'
                : 'If the caught Imposter guesses the secret word now, they steal the win!'}
            </p>

            {canGuessAsImposter ? (
              state.rules.guessMode === 'choices' ? (
                <div className="spyfall-choices-grid">
                  {state.guessChoices.map((choice, idx) => (
                    <button
                      key={`${choice.ar}_${idx}`}
                      type="button"
                      className="spyfall-choice-btn"
                      onClick={() => onAction({ type: 'submit_imposter_guess', guess: loc(choice) })}
                    >
                      {loc(choice)}
                    </button>
                  ))}
                </div>
              ) : (
                <form
                  style={{ display: 'flex', gap: 10, width: '100%', maxWidth: 420 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!guessText.trim()) return;
                    onAction({ type: 'submit_imposter_guess', guess: guessText.trim() });
                  }}
                >
                  <input
                    type="text"
                    className="input-field"
                    value={guessText}
                    onChange={(e) => setGuessText(e.target.value)}
                    placeholder={isAr ? 'اكتب الكلمة السرية...' : 'Type the secret word...'}
                    style={{ flex: 1 }}
                  />
                  <button type="submit" className="btn-primary">
                    {isAr ? 'تخمين' : 'Guess'}
                  </button>
                </form>
              )
            ) : (
              <div className="spyfall-pill">
                {isAr ? 'بانتظار تخمين الجاسوس...' : 'Waiting for the Imposter to guess...'}
              </div>
            )}
          </div>
        )}

        {/* PHASE 5: FINISHED */}
        {state.phase === 'finished' && (
          <div className="spyfall-center-card">
            <div
              className={`spyfall-banner ${
                state.winnerRole === 'civilians' ? 'spyfall-banner--win' : 'spyfall-banner--imposter'
              }`}
              style={{ width: '100%', fontSize: '1.15rem' }}
            >
              {state.winnerRole === 'civilians'
                ? isAr
                  ? '🎉 فاز اللاعبون! تم كشف الجاسوس بنجاح'
                  : '🎉 Civilians Win! The Imposter was caught!'
                : isAr
                  ? '🕵️ فاز الجاسوس!'
                  : '🕵️ The Imposter Wins!'}
            </div>

            <div style={{ opacity: 0.9, fontWeight: 600 }}>
              {(() => {
                switch (state.winReason) {
                  case 'imposter_caught':
                    return isAr
                      ? 'أخطأ الجاسوس في تخمين الكلمة السرية.'
                      : 'The Imposter guessed the wrong word.';
                  case 'imposter_guessed_word':
                    return isAr
                      ? `خمن الجاسوس الكلمة السرية (${state.imposterGuessText ?? ''}) في الفرصة الأخيرة!`
                      : `The Imposter guessed the secret word (${state.imposterGuessText ?? ''}) on their last chance!`;
                  case 'innocent_voted_out':
                    return isAr
                      ? 'صوّت اللاعبون على شخص بريء، ففاز الجاسوس فوراً!'
                      : 'An innocent player was voted out — Imposter wins immediately!';
                  case 'timer_expired':
                    return isAr
                      ? 'انتهى الوقت قبل كشف الجاسوس.'
                      : 'Time expired before the Imposter was caught.';
                  case 'tie_vote_imposter_wins':
                    return isAr
                      ? 'تكرر التعادل في التصويت، فنجا الجاسوس!'
                      : 'Votes tied twice — the Imposter escaped!';
                  case 'imposter_parity':
                    return isAr
                      ? 'تساوى عدد الجواسيس مع اللاعبين المتبقين.'
                      : 'Remaining Imposters reached parity with Civilians.';
                  default:
                    return '';
                }
              })()}
            </div>

            <div className="spyfall-role-card is-civilian">
              <div style={{ fontSize: '0.9rem', opacity: 0.8 }}>
                {isAr ? 'الكلمة السرية كانت:' : 'The Secret Word was:'}
              </div>
              <div className="spyfall-secret-word">
                {state.secretWord ? loc(state.secretWord) : '—'}
              </div>
              {state.categoryLabel && (
                <div className="spyfall-pill">
                  {isAr ? `الفئة: ${loc(state.categoryLabel)}` : `Category: ${loc(state.categoryLabel)}`}
                </div>
              )}
            </div>

            <div className="spyfall-players-grid" style={{ width: '100%' }}>
              {state.players.map((p) => {
                const isImp = state.imposterIds.includes(p.id);
                return (
                  <div
                    key={p.id}
                    className={`spyfall-pill ${isImp ? 'spyfall-banner--imposter' : ''}`}
                    style={{ justifyContent: 'space-between' }}
                  >
                    <span>
                      {p.avatar} {p.name}
                    </span>
                    <span>{isImp ? (isAr ? '🕵️ جاسوس' : '🕵️ Imposter') : isAr ? 'مدني' : 'Civilian'}</span>
                  </div>
                );
              })}
            </div>

            {(mode === 'local' || isHost) && (
              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  gap: 10,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 8,
                }}
              >
                <select
                  className="input-field"
                  value={nextRoundCategory}
                  onChange={(e) => setNextRoundCategory(e.target.value as 'all' | SpyfallCategoryId)}
                  aria-label={isAr ? 'فئة الجولة القادمة' : 'Next round category'}
                >
                  <option value="all">{isAr ? 'كل الفئات (عشوائي)' : 'All Categories'}</option>
                  {(Object.keys(SPYFALL_CATEGORY_LABELS) as SpyfallCategoryId[])
                    .filter((c) => c !== 'custom')
                    .map((cat) => (
                      <option key={cat} value={cat}>
                        {loc(SPYFALL_CATEGORY_LABELS[cat])}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => onAction({ type: 'new_round', category: nextRoundCategory })}
                >
                  <RotateCcw size={16} />
                  <span>{isAr ? 'جولة جديدة' : 'New Round'}</span>
                </button>
                <button type="button" className="btn-secondary" onClick={onReturnToLobby}>
                  <span>{isAr ? 'العودة للّوبي' : 'Back to Lobby'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Rules Modal */}
      <dialog
        ref={rulesDialogRef}
        className="spyfall-dialog"
        aria-labelledby="spyfall-rules-title"
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h1 id="spyfall-rules-title" style={{ margin: 0, fontSize: '1.25rem' }}>
            {isAr ? 'قواعد لعبة الجاسوس (The Imposter)' : 'The Imposter Rules'}
          </h1>
          <form method="dialog">
            <button type="submit" className="btn-secondary" aria-label={isAr ? 'إغلاق' : 'Close'}>
              <X size={16} />
            </button>
          </form>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.94rem', lineHeight: 1.6 }}>
          <p style={{ margin: 0 }}>
            {isAr
              ? '1. الأدوار: يحصل جميع اللاعبين على نفس الكلمة أو المكان السري، باستثناء الجاسوس الذي لا يعرف الكلمة.'
              : '1. Roles: Everyone gets the same secret word/location except the Imposter(s).'}
          </p>
          <p style={{ margin: 0 }}>
            {isAr
              ? '2. النقاش: اسألوا بعضكم أسئلة ذكية وغير مباشرة للتأكد من أن الآخرين يعرفون الكلمة دون كشفها للجاسوس.'
              : '2. Discussion: Ask clever indirect questions to verify others know the word without giving it away.'}
          </p>
          <p style={{ margin: 0 }}>
            {isAr
              ? '3. التصويت والفرصة الأخيرة: إذا صوّت اللاعبون على بريء يفوز الجاسوس فوراً! وإذا كُشف الجاسوس يُمنح فرصة أخيرة لتخمين الكلمة السرية.'
              : '3. Voting & Last Chance: Voting out an innocent hands an instant win to the Imposter. If caught, the Imposter gets one last chance to guess the word!'}
          </p>
        </div>
      </dialog>

      {/* Custom Words Modal */}
      <dialog
        ref={customDialogRef}
        className="spyfall-dialog"
        aria-labelledby="spyfall-custom-title"
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <h1 id="spyfall-custom-title" style={{ margin: 0, fontSize: '1.2rem' }}>
            {isAr ? 'قوائم الكلمات المخصصة' : 'Custom Word Lists'}
          </h1>
          <form method="dialog">
            <button type="submit" className="btn-secondary" aria-label={isAr ? 'إغلاق' : 'Close'}>
              <X size={16} />
            </button>
          </form>
        </div>

        <form onSubmit={handleSaveCustomList} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <input
            type="text"
            className="input-field"
            value={newListName}
            onChange={(e) => setNewListName(e.target.value)}
            placeholder={isAr ? 'اسم القائمة (مثلاً: أماكن الجامعة)' : 'List name (e.g. Family Jokes)'}
          />
          <textarea
            className="input-field"
            rows={3}
            value={newListWords}
            onChange={(e) => setNewListWords(e.target.value)}
            placeholder={
              isAr
                ? 'أدخل الكلمات مفصولة بفاصلة أو سطر جديد...'
                : 'Enter words separated by commas or new lines...'
            }
          />
          {customError && <div style={{ color: '#ef4444', fontSize: '0.85rem' }}>{customError}</div>}
          <button type="submit" className="btn-primary">
            <Plus size={16} />
            <span>{isAr ? 'حفظ القائمة' : 'Save List'}</span>
          </button>
        </form>

        {savedLists.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 16 }}>
            <strong style={{ fontSize: '0.9rem' }}>
              {isAr ? 'القوائم المحفوظة:' : 'Saved Lists:'}
            </strong>
            {savedLists.map((list) => (
              <div key={list.id} className="spyfall-custom-list-item">
                <div>
                  <div style={{ fontWeight: 700 }}>{list.name}</div>
                  <div style={{ fontSize: '0.8rem', opacity: 0.75 }}>
                    {isAr ? `${list.words.length} كلمة` : `${list.words.length} words`}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {(mode === 'local' || isHost) && (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={() => handlePlayCustomList(list.words)}
                    >
                      {isAr ? 'العب الآن' : 'Play'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => handleDeleteCustomList(list.id)}
                    aria-label={isAr ? 'حذف' : 'Delete'}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </dialog>
    </div>
  );
};
