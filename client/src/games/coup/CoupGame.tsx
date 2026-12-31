import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Coins,
  Crown,
  Home,
  LogOut,
  RotateCcw,
  ScrollText,
  Shield,
  Swords,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ROLE_LABELS,
  type ChatMessage,
  type CoupActionKind,
  type CoupClientAction,
  type CoupPlayer,
  type CoupRole,
  type CoupState,
  type QuickReaction,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { CoupCardView } from './CoupCard';
import { CoupRulesDialog } from './CoupModals';
import '../../styles/coup.css';

export interface CoupGameProps {
  mode: 'online' | 'local';
  state: CoupState & { deckCount?: number };
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: CoupClientAction) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

type SeatSlot =
  | 'bottom'
  | 'left'
  | 'top-left'
  | 'top'
  | 'top-right'
  | 'right'
  | 'bottom-left'
  | 'bottom-right';

function getSeatLayoutSlots(count: number): SeatSlot[] {
  switch (count) {
    case 2:
      return ['bottom', 'top'];
    case 3:
      return ['bottom', 'top-left', 'top-right'];
    case 4:
      return ['bottom', 'left', 'top', 'right'];
    case 5:
      return ['bottom', 'left', 'top-left', 'top-right', 'right'];
    default:
      return ['bottom', 'bottom-left', 'top-left', 'top', 'top-right', 'bottom-right'];
  }
}

function playCoupBeep(freq: number, duration = 0.08, muted = false) {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.06, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // ignore audio context restrictions
  }
}

export const CoupGame: React.FC<CoupGameProps> = ({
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
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [pendingTargetAction, setPendingTargetAction] = useState<CoupActionKind | null>(null);
  const [selectedExchangeIds, setSelectedExchangeIds] = useState<string[]>([]);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const lastLogIdRef = useRef<string | null>(null);

  // Sync live countdown timer
  useEffect(() => {
    if (!turnDeadline) {
      setSecondsLeft(null);
      return;
    }
    const update = () => {
      const rem = Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    update();
    const id = setInterval(update, 300);
    return () => clearInterval(id);
  }, [turnDeadline]);

  // Reset local selection states when phase changes
  useEffect(() => {
    setPendingTargetAction(null);
    setSelectedExchangeIds([]);
  }, [state.phase, state.turnNumber]);

  // Subtle sound cue on new log entry
  useEffect(() => {
    const newest = state.logs[0];
    if (!newest || newest.id === lastLogIdRef.current) return;
    lastLogIdRef.current = newest.id;
    if (newest.tone === 'challenge') playCoupBeep(620, 0.12, muted);
    else if (newest.tone === 'loss') playCoupBeep(240, 0.16, muted);
    else if (newest.tone === 'win') playCoupBeep(780, 0.2, muted);
    else playCoupBeep(440, 0.06, muted);
  }, [state.logs, muted]);

  const viewer = useMemo(
    () => state.players.find((p) => p.id === viewerPlayerId) ?? state.players[0],
    [state.players, viewerPlayerId],
  );

  // Rotate players so viewer is always at index 0 ('bottom')
  const seatedPlayers = useMemo(() => {
    const idx = state.players.findIndex((p) => p.id === viewer?.id);
    const rotated =
      idx >= 0
        ? [...state.players.slice(idx), ...state.players.slice(0, idx)]
        : [...state.players];
    const slots = getSeatLayoutSlots(rotated.length);
    return rotated.map((player, i) => ({
      player,
      slot: slots[i] ?? 'top',
    }));
  }, [state.players, viewer?.id]);

  const activeTurnPlayerId = state.turnOrder[state.currentTurnIndex];
  const isMyTurn = state.phase === 'choose_action' && activeTurnPlayerId === viewer?.id && !viewer?.eliminated;
  const mustCoup = (viewer?.coins ?? 0) >= 10;

  const pending = state.pendingAction;
  const pendingActor = pending ? state.players.find((p) => p.id === pending.actorId) : null;
  const pendingTarget = pending?.targetId ? state.players.find((p) => p.id === pending.targetId) : null;
  const pendingBlocker = pending?.blockerId ? state.players.find((p) => p.id === pending.blockerId) : null;

  const canRespondChallenge =
    state.phase === 'awaiting_challenge' &&
    Boolean(pending) &&
    !viewer?.eliminated &&
    viewer?.id !== pending?.actorId &&
    !pending?.respondedPlayerIds.includes(viewer?.id ?? '');

  const canRespondBlock =
    state.phase === 'awaiting_block' &&
    Boolean(pending) &&
    !viewer?.eliminated &&
    !pending?.respondedPlayerIds.includes(viewer?.id ?? '') &&
    (pending?.kind === 'income_2'
      ? viewer?.id !== pending.actorId
      : viewer?.id === pending?.targetId);

  const canRespondBlockChallenge =
    state.phase === 'awaiting_block_challenge' &&
    Boolean(pending) &&
    !viewer?.eliminated &&
    viewer?.id !== pending?.blockerId &&
    !pending?.respondedPlayerIds.includes(viewer?.id ?? '');

  const isLossChooser = state.phase === 'choose_loss' && state.pendingLoss?.chooserId === viewer?.id;
  const lossTargetPlayer = state.pendingLoss
    ? state.players.find((p) => p.id === state.pendingLoss?.playerId)
    : null;

  const isExchanging =
    (state.phase === 'ambassador_exchange' || state.phase === 'inquisitor_exchange') &&
    pending?.actorId === viewer?.id &&
    Boolean(state.exchangePool);

  const isExamineChoose =
    state.phase === 'inquisitor_examine_choose' && pending?.targetId === viewer?.id;
  const isExamineDecide =
    state.phase === 'inquisitor_examine_decide' &&
    pending?.actorId === viewer?.id &&
    Boolean(state.examinedCard);

  const handleActionClick = (kind: CoupActionKind) => {
    const needsTarget: CoupActionKind[] = ['coup', 'assassinate', 'steal', 'inquisitor_examine'];
    if (needsTarget.includes(kind)) {
      setPendingTargetAction((prev) => (prev === kind ? null : kind));
      return;
    }
    onAction({ type: 'declare_action', kind });
  };

  const handleTargetSelect = (target: CoupPlayer) => {
    if (!pendingTargetAction || target.eliminated || target.id === viewer?.id) return;
    onAction({ type: 'declare_action', kind: pendingTargetAction, targetId: target.id });
    setPendingTargetAction(null);
  };

  const toggleExchangeCard = (cardId: string) => {
    setSelectedExchangeIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= state.exchangeKeepCount) {
        return [...prev.slice(1), cardId];
      }
      return [...prev, cardId];
    });
  };

  const renderCenterStatus = () => {
    if (state.phase === 'finished') {
      const winner = state.players.find((p) => p.id === state.winnerPlayerId);
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.65rem' }}>
          <Trophy size={36} color="#fbbf24" />
          <div className="coup-center-prompt">
            {lang === 'ar'
              ? `فاز ${winner?.name ?? ''} بالجولة!`
              : `${winner?.name ?? ''} wins the match!`}
          </div>
          <div className="coup-reaction-bar">
            {isHost && (
              <button type="button" className="btn btn-primary" onClick={onPlayAgain}>
                <RotateCcw size={16} />
                <span>{lang === 'ar' ? 'جولة جديدة' : 'New Round'}</span>
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={onReturnToLobby}>
              <LogOut size={16} />
              <span>{lang === 'ar' ? 'العودة للغرفة' : 'Return to Lobby'}</span>
            </button>
          </div>
        </div>
      );
    }

    if (state.phase === 'awaiting_challenge' && pending && pendingActor) {
      const roleName = pending.claimedRole ? ROLE_LABELS[pending.claimedRole][lang] : '';
      return (
        <>
          <div className="coup-center-prompt">
            {lang === 'ar'
              ? `يدّعي ${pendingActor.name} شخصية (${roleName})${pendingTarget ? ` ضد ${pendingTarget.name}` : ''}`
              : `${pendingActor.name} claims ${roleName}${pendingTarget ? ` against ${pendingTarget.name}` : ''}`}
          </div>
          {canRespondChallenge ? (
            <div className="coup-reaction-bar">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onAction({ type: 'accept' })}
              >
                {lang === 'ar' ? 'قبول ✓' : 'Accept ✓'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: '#dc2626', borderColor: '#ef4444' }}
                onClick={() => onAction({ type: 'challenge' })}
              >
                <Swords size={16} />
                <span>{lang === 'ar' ? 'كذاب! (اعتراض)' : 'Liar! (Challenge)'}</span>
              </button>
            </div>
          ) : (
            <span style={{ fontSize: '0.82rem', color: '#cfc6ba' }}>
              {lang === 'ar' ? 'بانتظار رد اللاعبين...' : 'Waiting for players to respond...'}
            </span>
          )}
        </>
      );
    }

    if (state.phase === 'awaiting_block' && pending && pendingActor) {
      return (
        <>
          <div className="coup-center-prompt">
            {pending.kind === 'income_2'
              ? lang === 'ar'
                ? `يطلب ${pendingActor.name} أخذ عملتين — هل يمنعه الدوق؟`
                : `${pendingActor.name} attempts 2-coin Income — any Duke block?`
              : pending.kind === 'assassinate'
              ? lang === 'ar'
                ? `يحاول ${pendingActor.name} اغتيال ${pendingTarget?.name ?? ''} — هل تمنع بالكونتيسة؟`
                : `${pendingActor.name} attempts to assassinate ${pendingTarget?.name ?? ''} — Contessa block?`
              : lang === 'ar'
              ? `يحاول ${pendingActor.name} سرقة عملتين من ${pendingTarget?.name ?? ''}`
              : `${pendingActor.name} attempts to steal 2 coins from ${pendingTarget?.name ?? ''}`}
          </div>
          {canRespondBlock ? (
            <div className="coup-reaction-bar">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onAction({ type: 'accept' })}
              >
                {lang === 'ar' ? 'سماح ✓' : 'Allow ✓'}
              </button>
              {pending.kind === 'income_2' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onAction({ type: 'block', role: 'duke' })}
                >
                  <Shield size={16} />
                  <span>{lang === 'ar' ? 'منع بالدوق' : 'Block (Duke)'}</span>
                </button>
              )}
              {pending.kind === 'assassinate' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => onAction({ type: 'block', role: 'contessa' })}
                >
                  <Shield size={16} />
                  <span>{lang === 'ar' ? 'منع بالكونتيسة' : 'Block (Contessa)'}</span>
                </button>
              )}
              {pending.kind === 'steal' && (
                <>
                  {(['captain', 'ambassador', 'inquisitor'] as CoupRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      className="btn btn-primary"
                      onClick={() => onAction({ type: 'block', role: r })}
                    >
                      <Shield size={16} />
                      <span>
                        {lang === 'ar' ? `منع بـ ${ROLE_LABELS[r].ar}` : `Block (${ROLE_LABELS[r].en})`}
                      </span>
                    </button>
                  ))}
                </>
              )}
            </div>
          ) : (
            <span style={{ fontSize: '0.82rem', color: '#cfc6ba' }}>
              {lang === 'ar' ? 'بانتظار قرار المنع...' : 'Waiting for block decision...'}
            </span>
          )}
        </>
      );
    }

    if (state.phase === 'awaiting_block_challenge' && pending && pendingBlocker) {
      const roleName = pending.blockClaimedRole ? ROLE_LABELS[pending.blockClaimedRole][lang] : '';
      return (
        <>
          <div className="coup-center-prompt">
            {lang === 'ar'
              ? `يمنع ${pendingBlocker.name} الإجراء بادّعاء (${roleName})`
              : `${pendingBlocker.name} blocks by claiming ${roleName}`}
          </div>
          {canRespondBlockChallenge ? (
            <div className="coup-reaction-bar">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onAction({ type: 'accept' })}
              >
                {lang === 'ar' ? 'قبول المنع ✓' : 'Accept Block ✓'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ background: '#dc2626', borderColor: '#ef4444' }}
                onClick={() => onAction({ type: 'challenge' })}
              >
                <Swords size={16} />
                <span>{lang === 'ar' ? 'كذاب! (تحدي المنع)' : 'Liar! (Challenge Block)'}</span>
              </button>
            </div>
          ) : (
            <span style={{ fontSize: '0.82rem', color: '#cfc6ba' }}>
              {lang === 'ar' ? 'بانتظار الرد على المنع...' : 'Waiting for challenge decision...'}
            </span>
          )}
        </>
      );
    }

    if (state.phase === 'choose_loss' && lossTargetPlayer) {
      return (
        <>
          <div className="coup-center-prompt">
            {isLossChooser
              ? lang === 'ar'
                ? `اختر البطاقة التي ستُكشف وتُستبعد من ${lossTargetPlayer.name}:`
                : `Choose which card ${lossTargetPlayer.name} loses:`
              : lang === 'ar'
              ? `يختار اللاعب بطاقة لخسارتها...`
              : `Waiting for card loss selection...`}
          </div>
          {isLossChooser && (
            <div className="coup-reaction-bar">
              {lossTargetPlayer.cards.map((card, idx) => {
                if (card.revealed) return null;
                const showRole = lossTargetPlayer.id === viewer?.id ? card.role : 'hidden';
                return (
                  <CoupCardView
                    key={card.id}
                    role={showRole}
                    size="lg"
                    selectable
                    onClick={() => onAction({ type: 'choose_loss', cardIndex: idx })}
                  />
                );
              })}
            </div>
          )}
        </>
      );
    }

    if (isExchanging && state.exchangePool) {
      return (
        <>
          <div className="coup-center-prompt">
            {lang === 'ar'
              ? `اختر ${state.exchangeKeepCount} بطاقة للاحتفاظ بها (والباقي يعود للرزمة):`
              : `Select ${state.exchangeKeepCount} card(s) to keep:`}
          </div>
          <div className="coup-reaction-bar">
            {state.exchangePool.map((card) => (
              <CoupCardView
                key={card.id}
                role={card.role}
                size="lg"
                selectable
                selected={selectedExchangeIds.includes(card.id)}
                onClick={() => toggleExchangeCard(card.id)}
              />
            ))}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            disabled={selectedExchangeIds.length !== state.exchangeKeepCount}
            onClick={() => onAction({ type: 'confirm_exchange', keepCardIds: selectedExchangeIds })}
          >
            {lang === 'ar' ? 'تأكيد التبديل' : 'Confirm Exchange'}
          </button>
        </>
      );
    }

    if (isExamineChoose && pendingTarget) {
      return (
        <>
          <div className="coup-center-prompt">
            {lang === 'ar'
              ? 'اختر إحدى بطاقتيك لعرضها للمحقق:'
              : 'Pick one of your cards to show the Inquisitor:'}
          </div>
          <div className="coup-reaction-bar">
            {pendingTarget.cards.map((card, idx) => {
              if (card.revealed) return null;
              return (
                <CoupCardView
                  key={card.id}
                  role={card.role}
                  size="lg"
                  selectable
                  onClick={() => onAction({ type: 'examine_choose_card', cardIndex: idx })}
                />
              );
            })}
          </div>
        </>
      );
    }

    if (isExamineDecide && state.examinedCard) {
      return (
        <>
          <div className="coup-center-prompt">
            {lang === 'ar'
              ? `فحصت بطاقة الخصم (${ROLE_LABELS[state.examinedCard.role].ar}) — ما قرارك؟`
              : `Examined rival card (${ROLE_LABELS[state.examinedCard.role].en}) — your decision?`}
          </div>
          <CoupCardView role={state.examinedCard.role} size="lg" />
          <div className="coup-reaction-bar">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => onAction({ type: 'examine_decide', forceSwap: false })}
            >
              {lang === 'ar' ? 'إبقاء البطاقة' : 'Let Keep'}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onAction({ type: 'examine_decide', forceSwap: true })}
            >
              {lang === 'ar' ? 'إجبار على التبديل' : 'Force Swap'}
            </button>
          </div>
        </>
      );
    }

    const activePlayer = state.players.find((p) => p.id === activeTurnPlayerId);
    return (
      <div className="coup-center-prompt">
        {pendingTargetAction
          ? lang === 'ar'
            ? 'اختر الخصم المستهدف من الطاولة...'
            : 'Click an opponent around the table to target...'
          : isMyTurn
          ? mustCoup
            ? lang === 'ar'
              ? 'لديك 10 عملات أو أكثر — يجب تنفيذ انقلاب (Coup)!'
              : 'You have 10+ coins — you MUST launch a Coup!'
            : lang === 'ar'
            ? 'دورك الآن — اختر إجراءً من الأسفل'
            : 'Your turn — choose an action below'
          : lang === 'ar'
          ? `دور ${activePlayer?.name ?? ''}...`
          : `${activePlayer?.name ?? ''}'s turn...`}
      </div>
    );
  };

  return (
    <div className="coup-shell">
      {/* Top HUD */}
      <div className="coup-hud">
        <div className="coup-hud-stats">
          <span className="coup-pill">
            <Crown size={15} />
            <span>{lang === 'ar' ? `الجولة #${state.turnNumber}` : `Turn #${state.turnNumber}`}</span>
          </span>
          <span className="coup-pill">
            <Coins size={15} />
            <span>
              {lang === 'ar'
                ? `الرزمة: ${state.deckCount ?? 0} بطاقة`
                : `Deck: ${state.deckCount ?? 0}`}
            </span>
          </span>
          {secondsLeft !== null && (
            <span className={`coup-pill coup-pill--timer ${secondsLeft <= 5 ? 'is-urgent' : ''}`}>
              <Clock size={15} />
              <span>{secondsLeft}s</span>
            </span>
          )}
        </div>

        <div className="coup-hud-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setRulesOpen(true)}
          >
            <BookOpen size={15} />
            <span>{lang === 'ar' ? 'القواعد والشخصيات' : 'Rules & Roles'}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setMuted((m) => !m)}
            aria-label={lang === 'ar' ? 'كتم الصوت' : 'Toggle Sound'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            <span>{muted ? (lang === 'ar' ? 'مكتوم' : 'Muted') : (lang === 'ar' ? 'الصوت' : 'Sound')}</span>
          </button>
          {(mode === 'local' || isHost) && (
            <>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onPlayAgain}
                title={lang === 'ar' ? 'بدء جولة جديدة' : 'Start New Round'}
              >
                <RotateCcw size={15} />
                <span>{lang === 'ar' ? 'جولة جديدة' : 'New Round'}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  if (
                    mode === 'local' ||
                    window.confirm(lang === 'ar' ? 'هل تريد الرجوع إلى الغرفة؟' : 'Return everyone to the lobby?')
                  ) {
                    onReturnToLobby();
                  }
                }}
                title={lang === 'ar' ? 'الرجوع للغرفة' : 'Back to Room'}
              >
                <Home size={15} />
                <span>{lang === 'ar' ? 'الغرفة' : 'Lobby'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Main Grid: Baloot Table + Event Log Sidebar */}
      <div className="coup-main-grid">
        <div className="coup-table">
          {/* Opponents positioned around the table */}
          {seatedPlayers
            .filter(({ slot }) => slot !== 'bottom')
            .map(({ player, slot }) => {
              const isTurn = player.id === activeTurnPlayerId && state.phase === 'choose_action';
              const isTargetable = Boolean(pendingTargetAction && !player.eliminated && isMyTurn);
              return (
                <div key={player.id} className={`coup-seat-area--${slot}`}>
                  <div
                    className={[
                      'coup-seat',
                      isTurn ? 'is-active' : '',
                      player.eliminated ? 'is-eliminated' : '',
                      isTargetable ? 'is-targetable' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={isTargetable ? () => handleTargetSelect(player) : undefined}
                    role={isTargetable ? 'button' : undefined}
                    tabIndex={isTargetable ? 0 : undefined}
                  >
                    <div className="coup-seat-header">
                      <div className="coup-seat-identity">
                        <span className="coup-seat-avatar">{player.avatar}</span>
                        <span className="coup-seat-name">{player.name}</span>
                      </div>
                      <span className="coup-coins-badge">🪙 {player.coins}</span>
                    </div>
                    <div className="coup-seat-cards">
                      {player.cards.map((card) => (
                        <CoupCardView
                          key={card.id}
                          role={card.role}
                          revealed={card.revealed}
                          size="sm"
                        />
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}

          {/* Center Arena */}
          <div className="coup-center">
            <div className="coup-deck-badge">
              🃏 {lang === 'ar' ? `بطاقات الرزمة: ${state.deckCount ?? 0}` : `Court Deck: ${state.deckCount ?? 0}`}
            </div>
            {renderCenterStatus()}
          </div>

          {/* Bottom Viewer Seat & Action Dock */}
          {viewer && (
            <div className="coup-seat-area--bottom">
              <div className={`coup-viewer-dock ${isMyTurn ? 'is-my-turn' : ''}`}>
                <div className="coup-viewer-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                    <span style={{ fontSize: '1.4rem' }}>{viewer.avatar}</span>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>
                        {viewer.name} {lang === 'ar' ? '(أنت)' : '(You)'}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#cfc6ba' }}>
                        {viewer.eliminated
                          ? lang === 'ar'
                            ? 'خارج الجولة'
                            : 'Eliminated'
                          : isMyTurn
                          ? lang === 'ar'
                            ? 'دورك الآن'
                            : 'Your Turn'
                          : lang === 'ar'
                          ? 'في الانتظار'
                          : 'Waiting'}
                      </div>
                    </div>
                    <span className="coup-coins-badge" style={{ fontSize: '0.9rem', padding: '0.28rem 0.7rem' }}>
                      🪙 {viewer.coins}
                    </span>
                  </div>

                  <div className="coup-viewer-hand">
                    {viewer.cards.map((card) => (
                      <CoupCardView
                        key={card.id}
                        role={card.role}
                        revealed={card.revealed}
                        size="lg"
                      />
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                {isMyTurn && (
                  <div className="coup-actions-grid">
                    <button
                      type="button"
                      className="coup-action-btn"
                      disabled={mustCoup}
                      onClick={() => handleActionClick('income_1')}
                    >
                      <span className="coup-action-title">🪙 {lang === 'ar' ? 'دخل (+1)' : 'Income (+1)'}</span>
                      <span className="coup-action-sub">{lang === 'ar' ? 'آمن — لا يُمنع' : 'Safe — unblockable'}</span>
                    </button>

                    <button
                      type="button"
                      className="coup-action-btn"
                      disabled={mustCoup}
                      onClick={() => handleActionClick('income_2')}
                    >
                      <span className="coup-action-title">💰 {lang === 'ar' ? 'دخل (+2)' : 'Income (+2)'}</span>
                      <span className="coup-action-sub">{lang === 'ar' ? 'يمنعه الدوق' : 'Blockable by Duke'}</span>
                    </button>

                    <button
                      type="button"
                      className={`coup-action-btn ${mustCoup ? 'is-mandatory' : ''}`}
                      disabled={viewer.coins < 7}
                      onClick={() => handleActionClick('coup')}
                    >
                      <span className="coup-action-title">💥 {lang === 'ar' ? 'انقلاب (-7)' : 'Coup (-7)'}</span>
                      <span className="coup-action-sub">{lang === 'ar' ? 'يفقد خصم بطاقة' : 'Target loses card'}</span>
                    </button>

                    <button
                      type="button"
                      className="coup-action-btn"
                      disabled={mustCoup}
                      onClick={() => handleActionClick('tax')}
                    >
                      <span className="coup-action-title">👑 {lang === 'ar' ? 'ضريبة (+3)' : 'Tax (+3)'}</span>
                      <span className="coup-action-sub">{lang === 'ar' ? 'ادّعاء الدوق' : 'Claim Duke'}</span>
                    </button>

                    <button
                      type="button"
                      className="coup-action-btn"
                      disabled={mustCoup || viewer.coins < 3}
                      onClick={() => handleActionClick('assassinate')}
                    >
                      <span className="coup-action-title">🗡️ {lang === 'ar' ? 'اغتيال (-3)' : 'Assassinate (-3)'}</span>
                      <span className="coup-action-sub">{lang === 'ar' ? 'ادّعاء القاتل' : 'Claim Assassin'}</span>
                    </button>

                    <button
                      type="button"
                      className="coup-action-btn"
                      disabled={mustCoup}
                      onClick={() => handleActionClick('steal')}
                    >
                      <span className="coup-action-title">🏴‍☠️ {lang === 'ar' ? 'سرقة (+2)' : 'Steal (+2)'}</span>
                      <span className="coup-action-sub">{lang === 'ar' ? 'ادّعاء الكابتن' : 'Claim Captain'}</span>
                    </button>

                    <button
                      type="button"
                      className="coup-action-btn"
                      disabled={mustCoup}
                      onClick={() => handleActionClick('exchange')}
                    >
                      <span className="coup-action-title">📜 {lang === 'ar' ? 'استبدال (2)' : 'Exchange (2)'}</span>
                      <span className="coup-action-sub">{lang === 'ar' ? 'ادّعاء السفيرة' : 'Claim Ambassador'}</span>
                    </button>

                    <button
                      type="button"
                      className="coup-action-btn"
                      disabled={mustCoup}
                      onClick={() => handleActionClick('inquisitor_exchange')}
                    >
                      <span className="coup-action-title">🔍 {lang === 'ar' ? 'تبديل (1)' : 'Swap (1)'}</span>
                      <span className="coup-action-sub">{lang === 'ar' ? 'ادّعاء المحقق' : 'Claim Inquisitor'}</span>
                    </button>

                    <button
                      type="button"
                      className="coup-action-btn"
                      disabled={mustCoup}
                      onClick={() => handleActionClick('inquisitor_examine')}
                    >
                      <span className="coup-action-title">👁️ {lang === 'ar' ? 'فحص خصم' : 'Examine'}</span>
                      <span className="coup-action-sub">{lang === 'ar' ? 'ادّعاء المحقق' : 'Claim Inquisitor'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Event Log Sidebar */}
        <aside className="coup-sidebar">
          <div className="coup-panel">
            <div className="coup-panel-title">
              <ScrollText size={16} />
              <span>{lang === 'ar' ? 'سجل الأحداث' : 'Event Log'}</span>
            </div>
            <div className="coup-log-list">
              {state.logs.map((entry) => (
                <div key={entry.id} className={`coup-log-item tone-${entry.tone}`}>
                  {entry.message[lang]}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      <CoupRulesDialog open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
};
