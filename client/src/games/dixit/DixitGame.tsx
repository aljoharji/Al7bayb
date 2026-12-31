import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Crown,
  HelpCircle,
  Home,
  Layers,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trophy,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  getPlayerColorHex,
  type ChatMessage,
  type DixitAction,
  type DixitCardDef,
  type DixitClueMode,
  type DixitState,
  type QuickReaction,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import { DixitScoreTrack, BunnyTokenSvg } from './DixitScoreTrack';
import { DixitCustomPackModal } from './DixitCustomPackModal';
import {
  playBunnyHopSound,
  playCardPlaceSound,
  playRevealFanfare,
  playShuffleSound,
  playVictoryFanfare,
  playVoteClickSound,
} from './dixitAudio';
import '../../styles/dixit.css';

export interface DixitGameProps {
  mode: 'online' | 'local';
  state: DixitState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: DixitAction) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

function resolveCardSrc(card: DixitCardDef | undefined): string {
  if (!card) return '';
  if (card.imagePath.startsWith('data:') || card.imagePath.startsWith('http')) {
    return card.imagePath;
  }
  return `${import.meta.env.BASE_URL}${card.imagePath}`;
}

export const DixitGame: React.FC<DixitGameProps> = ({
  state,
  viewerPlayerId,
  isHost,
  turnDeadline,
  onAction,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { lang } = useI18n();
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);
  const [clueText, setClueText] = useState('');
  const [clueMode, setClueMode] = useState<DixitClueMode>('text');
  const [clueAudioDataUrl, setClueAudioDataUrl] = useState<string | undefined>(undefined);
  const [isRecording, setIsRecording] = useState(false);
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [zoomCard, setZoomCard] = useState<{ card: DixitCardDef; slot?: number } | null>(null);
  const [packModalOpen, setPackModalOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const zoomDialogRef = useRef<HTMLDialogElement>(null);
  const rulesDialogRef = useRef<HTMLDialogElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const prevPhaseRef = useRef<string>(state.phase);

  const viewer = state.players.find((p) => p.id === viewerPlayerId);
  const storyteller = state.players[state.storytellerIndex];
  const isStoryteller = viewer?.id === storyteller?.id;

  // Reset local selection when round or phase changes
  useEffect(() => {
    setSelectedCardIds([]);
    if (state.phase === 'clue') {
      setClueText('');
      setClueMode('text');
      setClueAudioDataUrl(undefined);
    }
  }, [state.round, state.phase]);

  // Phase transition sound effects
  useEffect(() => {
    const prev = prevPhaseRef.current;
    if (prev !== state.phase) {
      if (state.phase === 'vote') {
        playShuffleSound();
      } else if (state.phase === 'reveal') {
        const positive = state.lastRoundResult?.outcome === 'some_guessed';
        playRevealFanfare(Boolean(positive));
        setTimeout(() => playBunnyHopSound(), 280);
      } else if (state.phase === 'finished') {
        playVictoryFanfare();
      }
      prevPhaseRef.current = state.phase;
    }
  }, [state.phase, state.lastRoundResult?.outcome]);

  // Live countdown ticker
  useEffect(() => {
    if (!turnDeadline) return;
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [turnDeadline]);

  // Zoom dialog sync
  useEffect(() => {
    const dlg = zoomDialogRef.current;
    if (!dlg) return;
    if (zoomCard && !dlg.open) dlg.showModal();
    else if (!zoomCard && dlg.open) dlg.close();
  }, [zoomCard]);

  // Rules dialog sync
  useEffect(() => {
    const dlg = rulesDialogRef.current;
    if (!dlg) return;
    if (rulesOpen && !dlg.open) dlg.showModal();
    else if (!rulesOpen && dlg.open) dlg.close();
  }, [rulesOpen]);

  const secondsLeft = turnDeadline ? Math.max(0, Math.ceil((turnDeadline - nowMs) / 1000)) : null;

  const toggleMute = () => {
    const next = !muted;
    soundEngine.setMuted(next);
    setMuted(next);
  };

  const toggleSelectHandCard = (cardId: string) => {
    const maxPick = state.phase === 'clue' && isStoryteller ? 1 : state.requiredSubmissions;
    setSelectedCardIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (maxPick === 1) return [cardId];
      if (prev.length >= maxPick) return [...prev.slice(1), cardId];
      return [...prev, cardId];
    });
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          setClueAudioDataUrl(String(reader.result));
          setClueMode('audio');
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setTimeout(() => {
        if (recorder.state === 'recording') {
          recorder.stop();
          setIsRecording(false);
        }
      }, 8000);
    } catch {
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleSubmitClue = () => {
    if (selectedCardIds.length !== 1) return;
    playCardPlaceSound();
    onAction({
      type: 'submit_clue',
      cardId: selectedCardIds[0],
      clueText: clueText.trim(),
      clueMode,
      clueAudioDataUrl,
    });
  };

  const handleSubmitPlayerCards = () => {
    if (selectedCardIds.length !== state.requiredSubmissions) return;
    playCardPlaceSound();
    onAction({
      type: 'submit_cards',
      cardIds: selectedCardIds,
    });
  };

  const handleCastVote = (slotNumber: number) => {
    playVoteClickSound();
    onAction({ type: 'cast_vote', slotNumber });
  };

  const hasSubmitted = viewer ? state.submittedPlayerIds.includes(viewer.id) : false;
  const hasVoted = viewer ? state.votedPlayerIds.includes(viewer.id) : false;
  const myVoteSlot = viewer ? state.votes[viewer.id] : undefined;
  const isReadyNext = viewer ? state.readyForNextRound.includes(viewer.id) : false;

  const sortedStandings = useMemo(
    () => [...state.players].sort((a, b) => b.score - a.score),
    [state.players]
  );

  const playerMap = useMemo(
    () => Object.fromEntries(state.players.map((p, idx) => [p.id, { player: p, idx }])),
    [state.players]
  );

  const phaseTitle = useMemo(() => {
    if (state.phase === 'clue') {
      return isStoryteller
        ? lang === 'ar'
          ? 'دورك كراوٍ: اختر بطاقة واكتب تلميحاً ملهماً'
          : 'Your turn as Storyteller: pick a card & give a clue'
        : lang === 'ar'
          ? `ينسج ${storyteller?.name ?? ''} تلميحه الآن...`
          : `${storyteller?.name ?? ''} is crafting a clue...`;
    }
    if (state.phase === 'submit') {
      if (isStoryteller) {
        return lang === 'ar'
          ? 'ينتظر البقية لاختيار بطاقاتهم السرية...'
          : 'Waiting for players to pick their secret cards...';
      }
      return hasSubmitted
        ? lang === 'ar'
          ? 'تم وضع بطاقتك! بانتظار بقية اللاعبين...'
          : 'Card placed! Waiting for others...'
        : lang === 'ar'
          ? `اختر ${state.requiredSubmissions === 2 ? 'بطاقتين' : 'بطاقة'} من يدك تناسب التلميح`
          : `Pick ${state.requiredSubmissions} card(s) from your hand matching the clue`;
    }
    if (state.phase === 'vote') {
      if (isStoryteller) {
        return lang === 'ar'
          ? 'اللاعبون يصوّتون سراً الآن على البطاقة الصحيحة...'
          : 'Players are voting secretly...';
      }
      return hasVoted
        ? lang === 'ar'
          ? 'تم تسجيل صوتك السري! بانتظار البقية...'
          : 'Secret vote cast! Waiting for others...'
        : lang === 'ar'
          ? 'صوّت للرقم الذي تعتقد أنه بطاقة الراوي!'
          : "Vote for the number you think is the Storyteller's card!";
    }
    if (state.phase === 'reveal') {
      return lang === 'ar' ? 'كشف البطاقات والأصوات والنقاط!' : 'Cards, Votes & Points Revealed!';
    }
    return lang === 'ar' ? 'انتهت الحكاية!' : 'Story Complete!';
  }, [state.phase, state.requiredSubmissions, isStoryteller, hasSubmitted, hasVoted, storyteller?.name, lang]);

  return (
    <div className="dixit-shell">
      {/* Top HUD */}
      <header className="dixit-topbar">
        <div className="dixit-topbar-left">
          <span className="dixit-round-pill">
            <Sparkles size={15} />
            <span>
              {lang === 'ar' ? `الجولة ${state.round}` : `Round ${state.round}`}
            </span>
          </span>
          {secondsLeft !== null && (
            <span className={`dixit-timer-pill ${secondsLeft <= 10 ? 'urgent' : ''}`}>
              <Clock size={14} />
              <span>{secondsLeft}s</span>
            </span>
          )}
        </div>

        <div className="dixit-topbar-actions">
          <button
            type="button"
            className="dixit-icon-btn"
            onClick={() => setPackModalOpen(true)}
            title={lang === 'ar' ? 'حزم البطاقات المخصصة' : 'Custom Card Packs'}
          >
            <Layers size={16} />
            <span className="dixit-btn-label">{lang === 'ar' ? 'الحزم' : 'Packs'}</span>
          </button>

          <button
            type="button"
            className="dixit-icon-btn"
            onClick={() => setRulesOpen(true)}
            title={lang === 'ar' ? 'القوانين' : 'Rules'}
          >
            <HelpCircle size={16} />
          </button>

          <button
            type="button"
            className="dixit-icon-btn"
            onClick={toggleMute}
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          <button
            type="button"
            className="dixit-icon-btn"
            onClick={onReturnToLobby}
            title={lang === 'ar' ? 'العودة للغرفة' : 'Return to Lobby'}
          >
            <Home size={16} />
          </button>
        </div>
      </header>

      {/* Score Track 0..30 */}
      <DixitScoreTrack
        players={state.players}
        targetScore={state.rules.targetScore}
        storytellerId={storyteller?.id ?? ''}
      />

      {/* Phase Banner & Clue Display */}
      <section className="dixit-phase-banner">
        <p className="dixit-phase-text">{phaseTitle}</p>

        {state.phase !== 'clue' && state.clueText && (
          <div className="dixit-clue-showcase">
            <span className="dixit-clue-label">
              {lang === 'ar' ? `تلميح ${storyteller?.name ?? 'الراوي'}:` : `${storyteller?.name ?? 'Storyteller'}'s clue:`}
            </span>
            <blockquote className="dixit-clue-quote">« {state.clueText} »</blockquote>
            {state.clueAudioDataUrl && (
              <audio controls src={state.clueAudioDataUrl} className="dixit-clue-audio" />
            )}
          </div>
        )}
      </section>

      {/* Main Table Area */}
      <main className="dixit-table-stage">
        {/* CLUE PHASE */}
        {state.phase === 'clue' && (
          <div className="dixit-clue-stage">
            {isStoryteller ? (
              <div className="dixit-storyteller-panel">
                <p className="dixit-helper-note">
                  {selectedCardIds.length === 1
                    ? lang === 'ar'
                      ? 'تم اختيار البطاقة! اكتب تلميحك أو سجّل صوتك ثم أرسله:'
                      : 'Card selected! Enter your clue and send:'
                    : lang === 'ar'
                      ? 'أولاً: اختر بطاقة واحدة من يدك بالأسفل'
                      : 'First: select 1 card from your hand below'}
                </p>

                <div className="dixit-clue-input-row">
                  <input
                    type="text"
                    className="dixit-clue-input"
                    maxLength={120}
                    placeholder={
                      lang === 'ar'
                        ? 'كلمة، جملة، شطر شعر، اسم فيلم، أو مثل...'
                        : 'A word, phrase, poem line, movie title...'
                    }
                    value={clueText}
                    onChange={(e) => {
                      setClueText(e.target.value);
                      if (clueMode === 'voice_live') setClueMode('text');
                    }}
                  />

                  {state.rules.allowVoiceClue && (
                    <div className="dixit-voice-controls">
                      <button
                        type="button"
                        className={`dixit-voice-btn ${clueMode === 'voice_live' ? 'active' : ''}`}
                        onClick={() => {
                          setClueMode(clueMode === 'voice_live' ? 'text' : 'voice_live');
                          if (!clueText.trim()) setClueText('🎙️ تلميح صوتي مباشر');
                        }}
                        title={lang === 'ar' ? 'تلميح صوتي مباشر (في المكالمة)' : 'Live voice clue'}
                      >
                        <Mic size={16} />
                        <span>{lang === 'ar' ? 'صوتي مباشر' : 'Live Voice'}</span>
                      </button>

                      {!isRecording ? (
                        <button
                          type="button"
                          className="dixit-voice-btn"
                          onClick={startRecording}
                          title={lang === 'ar' ? 'تسجيل مقطع صوتي قصير' : 'Record short audio clip'}
                        >
                          <Play size={15} />
                          <span>{lang === 'ar' ? 'تسجيل' : 'Record'}</span>
                        </button>
                      ) : (
                        <button type="button" className="dixit-voice-btn recording" onClick={stopRecording}>
                          <Square size={14} />
                          <span>{lang === 'ar' ? 'إيقاف' : 'Stop'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {clueAudioDataUrl && (
                  <div className="dixit-recorded-preview">
                    <audio controls src={clueAudioDataUrl} />
                    <button
                      type="button"
                      className="dixit-clear-audio"
                      onClick={() => {
                        setClueAudioDataUrl(undefined);
                        setClueMode('text');
                      }}
                    >
                      <MicOff size={14} />
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  className="btn btn-primary dixit-primary-cta"
                  disabled={selectedCardIds.length !== 1 || (!clueText.trim() && clueMode === 'text')}
                  onClick={handleSubmitClue}
                >
                  <Send size={16} />
                  <span>{lang === 'ar' ? 'إرسال التلميح والبطاقة' : 'Send Clue & Card'}</span>
                </button>
              </div>
            ) : (
              <div className="dixit-waiting-orb">
                <div className="dixit-orb-glow" />
                <p>
                  {lang === 'ar'
                    ? `تأمل بطاقاتك ريثما يختار ${storyteller?.name ?? 'الراوي'} بطاقته...`
                    : `Admire your cards while ${storyteller?.name ?? 'the Storyteller'} picks...`}
                </p>
              </div>
            )}
          </div>
        )}

        {/* SUBMIT PHASE */}
        {state.phase === 'submit' && (
          <div className="dixit-submit-stage">
            <div className="dixit-status-pills">
              {state.players
                .filter((p) => p.id !== storyteller?.id)
                .map((p) => {
                  const done = state.submittedPlayerIds.includes(p.id);
                  return (
                    <span key={p.id} className={`dixit-status-pill ${done ? 'done' : ''}`}>
                      <span>{p.avatar}</span>
                      <span>{p.name}</span>
                      {done ? <Check size={14} /> : <span className="dixit-dot-pulse" />}
                    </span>
                  );
                })}
            </div>

            {!isStoryteller && !hasSubmitted && (
              <div className="dixit-submit-cta-wrap">
                <button
                  type="button"
                  className="btn btn-primary dixit-primary-cta"
                  disabled={selectedCardIds.length !== state.requiredSubmissions}
                  onClick={handleSubmitPlayerCards}
                >
                  <Check size={16} />
                  <span>
                    {lang === 'ar'
                      ? `وضع ${state.requiredSubmissions === 2 ? 'البطاقتين' : 'البطاقة'} مقلوبة (${selectedCardIds.length}/${state.requiredSubmissions})`
                      : `Place Card(s) Face-Down (${selectedCardIds.length}/${state.requiredSubmissions})`}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* VOTE & REVEAL PHASE: NUMBERED TABLE CARDS */}
        {(state.phase === 'vote' || state.phase === 'reveal') && (
          <div className="dixit-table-cards-area">
            <div className="dixit-numbered-grid">
              {state.tableCards.map((tc) => {
                const cardDef = state.cardCatalog[tc.cardId];
                const isRevealed = state.phase === 'reveal';
                const isWinnerCard = isRevealed && tc.isStoryteller;
                const ownerEntry = tc.ownerId ? playerMap[tc.ownerId] : undefined;
                const ownerColor = ownerEntry
                  ? getPlayerColorHex(ownerEntry.player.color, ownerEntry.idx)
                  : undefined;
                const isMyVotedSlot = myVoteSlot === tc.slotNumber;

                return (
                  <article
                    key={tc.slotNumber}
                    className={`dixit-table-card ${isWinnerCard ? 'is-storyteller-card' : ''} ${
                      isMyVotedSlot ? 'is-my-vote' : ''
                    } ${tc.isOwnCard && state.phase === 'vote' ? 'is-own-card' : ''}`}
                  >
                    <div className="dixit-slot-badge">{tc.slotNumber}</div>

                    {isWinnerCard && (
                      <div className="dixit-storyteller-ribbon">
                        <Crown size={13} />
                        <span>{lang === 'ar' ? 'بطاقة الراوي' : 'Storyteller'}</span>
                      </div>
                    )}

                    {tc.isOwnCard && state.phase === 'vote' && (
                      <div className="dixit-own-tag">{lang === 'ar' ? 'بطاقتك' : 'Yours'}</div>
                    )}

                    <button
                      type="button"
                      className="dixit-card-art-btn"
                      onClick={() => cardDef && setZoomCard({ card: cardDef, slot: tc.slotNumber })}
                      title={lang === 'ar' ? 'تكبير البطاقة' : 'Zoom card'}
                    >
                      <img src={resolveCardSrc(cardDef)} alt={cardDef?.title[lang] ?? ''} loading="lazy" />
                      <span className="dixit-zoom-hint">
                        <ZoomIn size={14} />
                      </span>
                    </button>

                    {isRevealed && (
                      <div className="dixit-card-reveal-footer">
                        {ownerEntry && (
                          <div className="dixit-owner-tag" style={{ borderColor: ownerColor }}>
                            <span className="dixit-owner-dot" style={{ backgroundColor: ownerColor }} />
                            <span>{ownerEntry.player.name}</span>
                          </div>
                        )}

                        {tc.voters.length > 0 && (
                          <div className="dixit-voters-row">
                            {tc.voters.map((vid) => {
                              const vEntry = playerMap[vid];
                              if (!vEntry) return null;
                              const vColor = getPlayerColorHex(vEntry.player.color, vEntry.idx);
                              return (
                                <span
                                  key={vid}
                                  className="dixit-voter-pill"
                                  style={{ backgroundColor: vColor }}
                                  title={vEntry.player.name}
                                >
                                  <BunnyTokenSvg color={vColor} size={14} />
                                  <span>{vEntry.player.name}</span>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* Sequential Voting Buttons */}
            {state.phase === 'vote' && !isStoryteller && (
              <div className="dixit-voting-bar">
                <span className="dixit-voting-prompt">
                  {hasVoted
                    ? lang === 'ar'
                      ? `صوّتَّ للبطاقة رقم ${myVoteSlot}`
                      : `You voted for #${myVoteSlot}`
                    : lang === 'ar'
                      ? 'اختر رقم بطاقة الراوي:'
                      : "Pick the Storyteller's card number:"}
                </span>
                <div className="dixit-vote-buttons">
                  {state.tableCards.map((tc) => {
                    const disabled = hasVoted || Boolean(tc.isOwnCard);
                    const chosen = myVoteSlot === tc.slotNumber;
                    return (
                      <button
                        key={tc.slotNumber}
                        type="button"
                        className={`dixit-vote-num-btn ${chosen ? 'chosen' : ''} ${
                          tc.isOwnCard ? 'own' : ''
                        }`}
                        disabled={disabled}
                        onClick={() => handleCastVote(tc.slotNumber)}
                      >
                        {tc.slotNumber}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Reveal Round Breakdown + Next Round */}
            {state.phase === 'reveal' && state.lastRoundResult && (
              <div className="dixit-reveal-summary">
                <div className="dixit-reveal-scores-grid">
                  {state.lastRoundResult.entries.map((entry) => {
                    const pEntry = playerMap[entry.playerId];
                    if (!pEntry) return null;
                    const color = getPlayerColorHex(pEntry.player.color, pEntry.idx);
                    return (
                      <div key={entry.playerId} className="dixit-score-delta-card" style={{ borderColor: color }}>
                        <div className="dixit-delta-head">
                          <span>{pEntry.player.avatar}</span>
                          <strong>{pEntry.player.name}</strong>
                          <span className="dixit-delta-plus">+{entry.totalGained}</span>
                        </div>
                        <p className="dixit-delta-reason">
                          {entry.reason[lang]}
                          {entry.decoyBonus > 0
                            ? lang === 'ar'
                              ? ` + ${entry.decoyBonus} خداع`
                              : ` + ${entry.decoyBonus} decoy`
                            : ''}
                        </p>
                      </div>
                    );
                  })}
                </div>

                <div className="dixit-next-round-actions">
                  <button
                    type="button"
                    className="btn btn-primary dixit-primary-cta"
                    disabled={isReadyNext}
                    onClick={() => onAction({ type: 'ready_next_round' })}
                  >
                    <Check size={16} />
                    <span>
                      {isReadyNext
                        ? lang === 'ar'
                          ? `بانتظار البقية (${state.readyForNextRound.length}/${state.players.length})`
                          : `Waiting (${state.readyForNextRound.length}/${state.players.length})`
                        : lang === 'ar'
                          ? `جاهز للجولة التالية (${state.readyForNextRound.length}/${state.players.length})`
                          : `Ready for Next Round (${state.readyForNextRound.length}/${state.players.length})`}
                    </span>
                  </button>

                  {isHost && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => onAction({ type: 'force_next_round' })}
                    >
                      {lang === 'ar' ? 'انتقال فوري (المضيف)' : 'Advance Now (Host)'}
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* FINISHED CELEBRATION */}
        {state.phase === 'finished' && (
          <section className="dixit-victory-panel">
            <div className="dixit-victory-crown">
              <Trophy size={42} />
            </div>
            <h2>
              {state.endReason === 'deck_exhausted'
                ? lang === 'ar'
                  ? 'نفدت بطاقات السحب — حسمها صاحب أعلى نقاط!'
                  : 'Deck Exhausted — Highest Score Wins!'
                : lang === 'ar'
                  ? 'مبروك! وصلنا إلى نهاية مسار الحكايات!'
                  : 'Congratulations! Story Track Complete!'}
            </h2>
            <div className="dixit-podium-list">
              {sortedStandings.map((p, rank) => {
                const idx = state.players.findIndex((x) => x.id === p.id);
                const color = getPlayerColorHex(p.color, idx);
                const isWinner = state.winnerPlayerIds.includes(p.id);
                return (
                  <div
                    key={p.id}
                    className={`dixit-podium-row ${isWinner ? 'winner' : ''}`}
                    style={{ borderColor: color }}
                  >
                    <span className="dixit-podium-rank">#{rank + 1}</span>
                    <BunnyTokenSvg color={color} size={24} hopping={isWinner} />
                    <span className="dixit-podium-name">
                      {p.avatar} {p.name}
                    </span>
                    <strong className="dixit-podium-score">{p.score}</strong>
                  </div>
                );
              })}
            </div>

            <div className="dixit-victory-buttons">
              {isHost && (
                <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
                  <RotateCcw size={16} />
                  <span>{lang === 'ar' ? 'العب مرة أخرى' : 'Play Again'}</span>
                </button>
              )}
              <button type="button" className="btn btn-secondary" onClick={onReturnToLobby}>
                <Home size={16} />
                <span>{lang === 'ar' ? 'العودة للغرفة' : 'Back to Lobby'}</span>
              </button>
            </div>
          </section>
        )}
      </main>

      {/* Viewer's Private Hand */}
      {viewer && state.phase !== 'finished' && (
        <section className="dixit-hand-tray" aria-label={lang === 'ar' ? 'بطاقاتك الخاصة' : 'Your Hand'}>
          <div className="dixit-hand-header">
            <h3>
              {lang === 'ar' ? `يدك الخاصة (${viewer.hand.length})` : `Your Hand (${viewer.hand.length})`}
            </h3>
            <span className="dixit-hand-tip">
              {lang === 'ar' ? 'اضغط للاختيار • أيقونة العدسة للتكبير' : 'Tap to select • Zoom icon to inspect'}
            </span>
          </div>

          <div className="dixit-hand-cards">
            {viewer.hand.map((cardId) => {
              const cardDef = state.cardCatalog[cardId];
              const isSelected = selectedCardIds.includes(cardId);
              const canPick =
                (state.phase === 'clue' && isStoryteller) ||
                (state.phase === 'submit' && !isStoryteller && !hasSubmitted);

              return (
                <article
                  key={cardId}
                  className={`dixit-hand-card ${isSelected ? 'selected' : ''} ${canPick ? 'pickable' : ''}`}
                >
                  <button
                    type="button"
                    className="dixit-hand-card-select"
                    disabled={!canPick}
                    onClick={() => toggleSelectHandCard(cardId)}
                    aria-pressed={isSelected}
                  >
                    <img src={resolveCardSrc(cardDef)} alt={cardDef?.title[lang] ?? ''} />
                    {isSelected && (
                      <span className="dixit-selected-check">
                        <Check size={16} />
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    className="dixit-hand-zoom-btn"
                    onClick={() => cardDef && setZoomCard({ card: cardDef })}
                    aria-label="Zoom"
                  >
                    <ZoomIn size={14} />
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Card Zoom Lightbox (<dialog>) */}
      <dialog
        ref={zoomDialogRef}
        className="dixit-dialog dixit-zoom-dialog"
        closedby="any"
        onClose={() => setZoomCard(null)}
      >
        {zoomCard && (
          <div className="dixit-zoom-body">
            <button
              type="button"
              className="dixit-dialog-close dixit-zoom-close"
              onClick={() => setZoomCard(null)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            {zoomCard.slot !== undefined && (
              <span className="dixit-zoom-slot">#{zoomCard.slot}</span>
            )}
            <img src={resolveCardSrc(zoomCard.card)} alt={zoomCard.card.title[lang]} />
            <p className="dixit-zoom-caption">{zoomCard.card.title[lang]}</p>
          </div>
        )}
      </dialog>

      {/* Rules Quick Reference (<dialog>) */}
      <dialog
        ref={rulesDialogRef}
        className="dixit-dialog dixit-rules-dialog"
        aria-labelledby="dixit-rules-title"
        closedby="any"
        onClose={() => setRulesOpen(false)}
      >
        <div className="dixit-dialog-header">
          <h2 id="dixit-rules-title">{lang === 'ar' ? 'قواعد ديكسيت' : 'Dixit Rules'}</h2>
          <button type="button" className="dixit-dialog-close" onClick={() => setRulesOpen(false)}>
            <X size={18} />
          </button>
        </div>
        <ul className="dixit-rules-list">
          <li>
            {lang === 'ar'
              ? 'الهدف: أول لاعب يصل أرنبه إلى 30 نقطة على المسار يفوز.'
              : 'Goal: First player to reach 30 points wins.'}
          </li>
          <li>
            {lang === 'ar'
              ? 'يختار الراوي بطاقة ويعطي تلميحاً (كلمة، جملة، شطر شعر، مثل، أو صوت). يختار البقية بطاقة أقرب للتلميح (بطاقتين في لعبة 3 لاعبين).'
              : 'Storyteller picks a card and gives a clue. Others secretly pick a matching card (2 cards in 3-player mode).'}
          </li>
          <li>
            {lang === 'ar'
              ? 'إذا خمّن الجميع بطاقة الراوي أو لم يخمنها أحد: الراوي 0، والبقية +2 نقطة.'
              : 'If all or none guess the Storyteller: Storyteller gets 0, others get +2.'}
          </li>
          <li>
            {lang === 'ar'
              ? 'إذا خمّنها البعض فقط: الراوي +3، وكل من خمّنها صح +3.'
              : 'If some (not all) guess it: Storyteller +3, correct guessers +3.'}
          </li>
          <li>
            {lang === 'ar'
              ? 'مكافأة الخداع: +1 نقطة إضافية لكل صوت تحصل عليه بطاقتك من اللاعبين!'
              : 'Decoy bonus: +1 point for every vote your own card receives!'}
          </li>
        </ul>
      </dialog>

      {/* Custom Card Pack Modal */}
      <DixitCustomPackModal
        open={packModalOpen}
        onClose={() => setPackModalOpen(false)}
        existingCustomCards={state.customCards}
        existingMode={state.customPackMode}
        onSavePack={(cards, mode) => onAction({ type: 'update_custom_pack', cards, mode })}
      />
    </div>
  );
};
