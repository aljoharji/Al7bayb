import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  RotateCcw,
  ArrowLeftRight,
  MessageSquare,
  Send,
  Trophy,
  Flame,
  Split,
  LogOut,
  Play,
} from 'lucide-react';
import {
  getBaseIndexForSeat,
  getSafeEntranceForSeat,
  QUICK_REACTIONS,
  type ChatMessage,
  type JackarooAction,
  type Marble,
  type QuickReaction,
  type SanitizedJackarooState,
  type UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { JackarooBoard, type TargetHighlight } from './JackarooBoard';
import { PlayingCard } from './PlayingCard';
import { SplitSevenPanel } from './SplitSevenPanel';
import { RulesQuickGuide } from './RulesQuickGuide';

export interface GameComponentProps {
  mode: 'online' | 'local';
  state: SanitizedJackarooState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  showHandoff?: { playerName: string; avatar: string; onReveal: () => void } | null;
  onAction: (action: JackarooAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

const SEAT_COLORS = [
  'var(--marble-0)',
  'var(--marble-1)',
  'var(--marble-2)',
  'var(--marble-3)',
  'var(--marble-4)',
  'var(--marble-5)',
];

/** Computes visual destination hole (trackIndex or safeIndex) for a legal move action */
function computeMoveDestination(
  state: SanitizedJackarooState,
  marble: Marble,
  steps: number,
  enterSafe: boolean
): { zone: 'track' | 'safe'; trackIndex?: number; ownerSeat?: number; safeIndex?: number; isCapture: boolean } | null {
  if (marble.zone === 'safe' && marble.safeIndex !== null) {
    return {
      zone: 'safe',
      ownerSeat: marble.ownerSeat,
      safeIndex: marble.safeIndex + steps,
      isCapture: false,
    };
  }
  if (marble.zone !== 'track' || marble.trackIndex === null) return null;

  const trackLen = state.trackLength;
  if (steps < 0) {
    const dest = (marble.trackIndex + steps + trackLen * 4) % trackLen;
    const occ = state.marbles.find((m) => m.zone === 'track' && m.trackIndex === dest && m.id !== marble.id);
    return { zone: 'track', trackIndex: dest, isCapture: Boolean(occ) };
  }

  const safeEntrance = getSafeEntranceForSeat(state, marble.ownerSeat);
  let cur = marble.trackIndex;
  for (let i = 1; i <= steps; i++) {
    if (enterSafe && cur === safeEntrance) {
      const remaining = steps - i + 1;
      return {
        zone: 'safe',
        ownerSeat: marble.ownerSeat,
        safeIndex: remaining - 1,
        isCapture: false,
      };
    }
    cur = (cur + 1) % trackLen;
  }

  const occ = state.marbles.find((m) => m.zone === 'track' && m.trackIndex === cur && m.id !== marble.id);
  return { zone: 'track', trackIndex: cur, isCapture: Boolean(occ) };
}

export const JackarooGame: React.FC<GameComponentProps> = ({
  mode,
  state,
  viewerPlayerId,
  isHost,
  turnDeadline,
  undoRequest,
  canUndo,
  chat,
  reactions,
  showHandoff,
  onAction,
  onUndo,
  onRespondUndo,
  onSendReaction,
  onSendChat,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { t, loc } = useI18n();
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [selectedMarbleId, setSelectedMarbleId] = useState<string | null>(null);
  const [splitSevenOpen, setSplitSevenOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [visibleActionBanner, setVisibleActionBanner] = useState<string | null>(null);

  const viewer = useMemo(
    () => state.players.find((p) => p.id === viewerPlayerId) ?? null,
    [state.players, viewerPlayerId]
  );

  // Briefly display what just happened right on top of the board
  useEffect(() => {
    if (!state.lastAction) return;
    setVisibleActionBanner(loc(state.lastAction.description));
    const timer = setTimeout(() => setVisibleActionBanner(null), 1700);
    return () => clearTimeout(timer);
  }, [state.lastAction?.timestamp, loc]);

  // Reset local selection whenever turn, phase, or hand changes
  useEffect(() => {
    setSelectedCardId(null);
    setSelectedMarbleId(null);
    setSplitSevenOpen(false);
  }, [state.currentTurnSeat, state.phase, state.discardPile.length, viewerPlayerId]);

  // Countdown timer display
  useEffect(() => {
    if (!turnDeadline) {
      setSecondsLeft(null);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((turnDeadline - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    tick();
    const id = setInterval(tick, 300);
    return () => clearInterval(id);
  }, [turnDeadline]);

  const legalActions = state.viewerLegalActions;

  const isBurnOnlyTurn =
    legalActions.length > 0 && legalActions.every((a) => a.type === 'burn_card');

  const playableCardIds = useMemo(
    () => new Set(legalActions.map((a) => a.cardId)),
    [legalActions]
  );

  const actionsForCard = useMemo(
    () => (selectedCardId ? legalActions.filter((a) => a.cardId === selectedCardId) : []),
    [legalActions, selectedCardId]
  );

  const splitActionsForCard = useMemo(
    () =>
      actionsForCard.filter(
        (a): a is Extract<JackarooAction, { type: 'split_seven' }> => a.type === 'split_seven'
      ),
    [actionsForCard]
  );

  const forceBurnAction = useMemo(
    () => actionsForCard.find((a) => a.type === 'force_burn_ten') ?? null,
    [actionsForCard]
  );

  // Determine selectable marbles & target holes on the board
  const { selectableMarbleIds, swapTargetMarbleIds, targets } = useMemo(() => {
    const selMarbles = new Set<string>();
    const swapTargets = new Set<string>();
    const destTargets: TargetHighlight[] = [];

    if (!selectedCardId || splitSevenOpen) {
      return { selectableMarbleIds: selMarbles, swapTargetMarbleIds: swapTargets, targets: destTargets };
    }

    // Spawn actions (A or K)
    const spawnActs = actionsForCard.filter(
      (a): a is Extract<JackarooAction, { type: 'spawn' }> => a.type === 'spawn'
    );
    for (const sp of spawnActs) {
      const homeOwner = state.marbles.find((m) => m.id === sp.marbleId)?.ownerSeat;
      if (homeOwner !== undefined) {
        // Highlight all home marbles of that seat so clicking any of them spawns cleanly
        for (const hm of state.marbles) {
          if (hm.ownerSeat === homeOwner && hm.zone === 'home') {
            selMarbles.add(hm.id);
          }
        }
        const baseIdx = getBaseIndexForSeat(state, homeOwner);
        const occ = state.marbles.find((m) => m.zone === 'track' && m.trackIndex === baseIdx);
        destTargets.push({
          key: `spawn_${homeOwner}`,
          zone: 'track',
          trackIndex: baseIdx,
          badge: '★',
          isCapture: Boolean(occ),
          onSelect: () => onAction(sp),
        });
      }
    }

    // Move actions
    const moveActs = actionsForCard.filter(
      (a): a is Extract<JackarooAction, { type: 'move' }> => a.type === 'move'
    );
    const uniqueMoveMarbles = Array.from(new Set(moveActs.map((a) => a.marbleId)));
    for (const mId of uniqueMoveMarbles) {
      selMarbles.add(mId);
    }

    // Auto-preview destinations if a marble is selected OR if only 1 marble can move with this card
    const previewMarbleId =
      selectedMarbleId && uniqueMoveMarbles.includes(selectedMarbleId)
        ? selectedMarbleId
        : uniqueMoveMarbles.length === 1 && spawnActs.length === 0
          ? uniqueMoveMarbles[0]
          : null;

    if (previewMarbleId) {
      const marble = state.marbles.find((m) => m.id === previewMarbleId);
      if (marble) {
        const actsForMarble = moveActs.filter((a) => a.marbleId === previewMarbleId);
        for (const act of actsForMarble) {
          const dest = computeMoveDestination(state, marble, act.steps, act.enterSafe);
          if (!dest) continue;
          destTargets.push({
            key: `move_${act.marbleId}_${act.steps}_${act.enterSafe}`,
            zone: dest.zone,
            trackIndex: dest.trackIndex,
            ownerSeat: dest.ownerSeat,
            safeIndex: dest.safeIndex,
            badge: act.steps > 0 ? `+${act.steps}` : `${act.steps}`,
            isCapture: dest.isCapture,
            onSelect: () => onAction(act),
          });
        }
      }
    }

    // Swap actions (J)
    const swapActs = actionsForCard.filter(
      (a): a is Extract<JackarooAction, { type: 'swap' }> => a.type === 'swap'
    );
    if (swapActs.length > 0) {
      const ownSwapIds = Array.from(new Set(swapActs.map((a) => a.marbleId)));
      for (const id of ownSwapIds) selMarbles.add(id);

      const activeSwapOwn =
        selectedMarbleId && ownSwapIds.includes(selectedMarbleId)
          ? selectedMarbleId
          : ownSwapIds.length === 1
            ? ownSwapIds[0]
            : null;

      if (activeSwapOwn) {
        for (const sw of swapActs) {
          if (sw.marbleId === activeSwapOwn) {
            swapTargets.add(sw.targetMarbleId);
          }
        }
      }
    }

    return {
      selectableMarbleIds: selMarbles,
      swapTargetMarbleIds: swapTargets,
      targets: destTargets,
    };
  }, [selectedCardId, splitSevenOpen, actionsForCard, selectedMarbleId, state, onAction]);

  const handleCardClick = (cardId: string) => {
    if (!playableCardIds.has(cardId)) return;

    // Immediate actions: exchange or burn-only turn
    if (state.phase === 'exchange') {
      onAction({ type: 'select_exchange', cardId });
      return;
    }
    if (isBurnOnlyTurn) {
      onAction({ type: 'burn_card', cardId });
      return;
    }

    if (selectedCardId === cardId) {
      setSelectedCardId(null);
      setSelectedMarbleId(null);
      setSplitSevenOpen(false);
    } else {
      setSelectedCardId(cardId);
      setSelectedMarbleId(null);
      setSplitSevenOpen(false);
    }
  };

  const handleMarbleClick = (marble: Marble) => {
    if (!selectedCardId) return;

    // 1. Clicking a home marble spawns immediately!
    if (marble.zone === 'home') {
      const spawnAct = actionsForCard.find(
        (a) =>
          a.type === 'spawn' &&
          state.marbles.find((m) => m.id === a.marbleId)?.ownerSeat === marble.ownerSeat
      );
      if (spawnAct) {
        onAction({ type: 'spawn', cardId: selectedCardId, marbleId: marble.id });
        return;
      }
    }

    // 2. Clicking a swap target executes swap immediately!
    if (swapTargetMarbleIds.has(marble.id)) {
      const swapActs = actionsForCard.filter(
        (a): a is Extract<JackarooAction, { type: 'swap' }> => a.type === 'swap'
      );
      const ownSwapIds = Array.from(new Set(swapActs.map((a) => a.marbleId)));
      const activeOwn =
        selectedMarbleId && ownSwapIds.includes(selectedMarbleId)
          ? selectedMarbleId
          : ownSwapIds.length === 1
            ? ownSwapIds[0]
            : null;
      const matchedSwap = swapActs.find(
        (a) => a.marbleId === activeOwn && a.targetMarbleId === marble.id
      );
      if (matchedSwap) {
        onAction(matchedSwap);
        return;
      }
    }

    // 3. Clicking a movable marble: select it (or execute if already selected & unique move)
    const movesForMarble = actionsForCard.filter(
      (a): a is Extract<JackarooAction, { type: 'move' }> =>
        a.type === 'move' && a.marbleId === marble.id
    );
    if (movesForMarble.length === 1 && selectedMarbleId === marble.id) {
      onAction(movesForMarble[0]);
      return;
    }

    setSelectedMarbleId(marble.id);
  };

  const activeSeat =
    state.phase === 'forced_burn' ? state.forcedBurnTargetSeat : state.currentTurnSeat;
  const activePlayer = activeSeat !== null ? state.players[activeSeat] : null;
  const isMyTurn =
    (state.phase === 'exchange' && viewer && !viewer.hasSelectedExchange) ||
    (activePlayer?.id === viewerPlayerId && state.phase !== 'finished');

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !onSendChat) return;
    onSendChat(chatInput);
    setChatInput('');
  };

  return (
    <div className="game-stage">
      {/* Main Column: Status, Board, Prompt, Hand */}
      <div className="game-main-col">
        {/* Top Compact Status Strip */}
        <div className="surface game-status-bar">
          <div className="turn-indicator">
            <span
              className="turn-dot"
              style={{
                background:
                  activeSeat !== null ? SEAT_COLORS[activeSeat] : 'var(--accent)',
              }}
            />
            {state.phase === 'finished' ? (
              <span>{t.winnerTitle}</span>
            ) : state.phase === 'exchange' ? (
              <span>{t.exchangeTitle}</span>
            ) : isMyTurn ? (
              <span style={{ color: 'var(--accent)' }}>
                {t.yourTurn}
                {viewer?.finished ? ` (${t.assistingPartner})` : ''}
              </span>
            ) : (
              <span>
                {t.waitingTurn} <strong>{activePlayer?.name}</strong>
              </span>
            )}

            {secondsLeft !== null && state.phase !== 'finished' && (
              <span className={`turn-timer-pill ${secondsLeft <= 6 ? 'urgent' : ''}`}>
                {secondsLeft}s
              </span>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="game-tag">
              {t.roundLabel} {state.roundNumber}
            </span>

            {state.rules.allowUndo && state.phase !== 'finished' && (
              <button
                id="undo-btn"
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!canUndo}
                onClick={onUndo}
              >
                <RotateCcw size={14} />
                <span>{mode === 'local' ? t.undoBtn : t.requestUndo}</span>
              </button>
            )}

            <button
              id="rules-guide-btn"
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setGuideOpen(true)}
            >
              <BookOpen size={14} />
              <span>{t.rulesGuide}</span>
            </button>

            {(isHost || mode === 'local') && (
              <button
                id="return-lobby-btn"
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={onReturnToLobby}
              >
                <LogOut size={14} />
                <span>{t.returnToLobby}</span>
              </button>
            )}
          </div>
        </div>

        {/* Online Undo Approval Banner */}
        {undoRequest && onRespondUndo && (
          <div className="undo-banner">
            <span>
              <strong>{undoRequest.requesterName}</strong> {t.undoRequestedBy} (
              {undoRequest.approvals.length}/{undoRequest.requiredApprovals})
            </span>
            {!undoRequest.approvals.includes(viewerPlayerId) && (
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onRespondUndo(true)}
                >
                  {t.approveUndo}
                </button>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => onRespondUndo(false)}
                >
                  {t.rejectUndo}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Board Shell + Floating Reactions & Action Banner */}
        <div className="board-shell">
          {visibleActionBanner && (
            <div
              key={state.lastAction?.timestamp}
              className={`board-action-banner ${
                visibleActionBanner.includes('حرق') || visibleActionBanner.toLowerCase().includes('burn')
                  ? 'burn'
                  : ''
              }`}
            >
              {visibleActionBanner}
            </div>
          )}

          {reactions.length > 0 && (
            <div className="reaction-float-stack">
              {reactions.slice(-3).map((rx) => (
                <div key={rx.id} className="reaction-bubble">
                  {rx.emoji} <span>{rx.playerName}:</span> {loc(rx.label)}
                </div>
              ))}
            </div>
          )}

          <JackarooBoard
            state={state}
            viewerSeatIndex={viewer?.seatIndex ?? null}
            rotateForViewer={mode === 'online'}
            selectableMarbleIds={selectableMarbleIds}
            selectedMarbleId={selectedMarbleId}
            swapTargetMarbleIds={swapTargetMarbleIds}
            targets={targets}
            onClickMarble={handleMarbleClick}
          />
        </div>

        {/* Last Action + Context-Sensitive Action Prompt Bar */}
        <div className="action-prompt-bar">
          <div className="action-prompt-text">
            {state.phase === 'exchange' ? (
              viewer?.hasSelectedExchange ? (
                <span>{t.exchangeWaiting}</span>
              ) : (
                <strong>{t.exchangeDesc}</strong>
              )
            ) : state.phase === 'forced_burn' && isMyTurn ? (
              <strong style={{ color: 'var(--danger)' }}>{t.forcedBurnNotice}</strong>
            ) : isBurnOnlyTurn && isMyTurn ? (
              <strong style={{ color: 'var(--danger)' }}>{t.noPlayableCardBurn}</strong>
            ) : selectedCardId ? (
              actionsForCard.some((a) => a.type === 'swap') ? (
                <span>
                  {selectedMarbleId || swapTargetMarbleIds.size > 0
                    ? t.swapSelectTarget
                    : t.swapSelectOwn}
                </span>
              ) : (
                <span>{t.selectMarbleOrTarget}</span>
              )
            ) : isMyTurn ? (
              <span>{t.selectCardPrompt}</span>
            ) : state.lastAction ? (
              <span>{loc(state.lastAction.description)}</span>
            ) : (
              <span>
                {t.waitingTurn} <strong>{activePlayer?.name}</strong>
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {forceBurnAction && (
              <button
                id="force-burn-ten-btn"
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => onAction(forceBurnAction)}
              >
                <Flame size={15} />
                <span>{t.forceBurnTenBtn}</span>
              </button>
            )}

            {splitActionsForCard.length > 0 && !splitSevenOpen && (
              <button
                id="open-split-seven-btn"
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setSplitSevenOpen(true)}
              >
                <Split size={15} />
                <span>{t.splitSevenBtn}</span>
              </button>
            )}

            {selectedCardId && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setSelectedCardId(null);
                  setSelectedMarbleId(null);
                  setSplitSevenOpen(false);
                }}
              >
                {t.cancelSelection}
              </button>
            )}
          </div>
        </div>

        {/* Split-7 Interactive Panel */}
        {splitSevenOpen && selectedCardId && splitActionsForCard.length > 0 && (
          <SplitSevenPanel
            state={state}
            cardId={selectedCardId}
            splitActions={splitActionsForCard}
            onConfirm={(act) => {
              onAction(act);
              setSplitSevenOpen(false);
            }}
            onCancel={() => setSplitSevenOpen(false)}
          />
        )}

        {/* Viewer Hand Dock */}
        {viewer && viewer.hand && (
          <section className={`surface hand-dock ${isMyTurn ? 'my-turn' : ''}`}>
            <div className="hand-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  className="seat-dot"
                  style={{ background: SEAT_COLORS[viewer.seatIndex] }}
                />
                <strong>
                  {t.yourHand} — {viewer.avatar} {viewer.name}
                </strong>
                {state.phase === 'exchange' && viewer.hasSelectedExchange && (
                  <span className="game-tag" style={{ color: 'var(--success)' }}>
                    {t.exchangeDone}
                  </span>
                )}
              </div>

              {state.lastAction && isMyTurn && (
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {loc(state.lastAction.description)}
                </span>
              )}
            </div>

            <div className="hand-cards-row">
              {viewer.hand.map((card) => {
                const isPlayable = playableCardIds.has(card.id);
                const isSelected = selectedCardId === card.id;
                return (
                  <PlayingCard
                    key={card.id}
                    card={card}
                    playable={isPlayable}
                    selected={isSelected}
                    dimmed={isMyTurn && !isPlayable}
                    onClick={isPlayable ? () => handleCardClick(card.id) : undefined}
                  />
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Sidebar: Players, Quick Reactions, Chat */}
      <aside className="game-sidebar">
        {/* Players List */}
        <section className="surface sidebar-card">
          <h3 className="panel-title" style={{ marginBottom: 10, fontSize: '0.95rem' }}>
            <span>{t.playersTitle}</span>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {t.deckLabel}: {state.deckCount}
            </span>
          </h3>
          <div className="players-mini-list">
            {state.players.map((p) => {
              const isTurn =
                state.phase === 'exchange'
                  ? mode === 'local'
                    ? p.id === viewerPlayerId
                    : !p.hasSelectedExchange
                  : activeSeat === p.seatIndex && state.phase !== 'finished';
              const safeCount = state.marbles.filter(
                (m) => m.ownerSeat === p.seatIndex && m.zone === 'safe'
              ).length;
              return (
                <div
                  key={p.id}
                  className={`player-mini-row ${isTurn ? 'active-turn' : ''}`}
                >
                  <div className="player-mini-left">
                    <span
                      className="seat-dot"
                      style={{ background: SEAT_COLORS[p.seatIndex] }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className="player-mini-name">
                        {p.avatar} {p.name}
                        {p.finished ? ` · ${t.finishedBadge}` : ''}
                      </div>
                      <div className="player-mini-meta">
                        {state.modeId !== '2p_1v1' && state.modeId !== '4p_ffa'
                          ? `${t.teamLabel} ${p.teamIndex + 1} · `
                          : ''}
                        {safeCount}/4 🏠 · {p.kills} ⚔️
                      </div>
                    </div>
                  </div>
                  <span className="game-tag">{p.handCount} 🃏</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Quick Majlis Reactions (online or local fun) */}
        {onSendReaction && (
          <section className="surface sidebar-card">
            <h3 className="panel-title" style={{ marginBottom: 10, fontSize: '0.95rem' }}>
              {t.reactionsTitle}
            </h3>
            <div className="reactions-grid">
              {QUICK_REACTIONS.map((rx) => (
                <button
                  key={rx.id}
                  type="button"
                  className="reaction-btn"
                  onClick={() => onSendReaction(rx.id)}
                >
                  <span>{rx.emoji}</span>
                  <span>{loc(rx.label)}</span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Collapsible Minimal Chat (online rooms) */}
        {mode === 'online' && onSendChat && (
          <section className="surface sidebar-card">
            <button
              type="button"
              className="panel-title"
              style={{ width: '100%', marginBottom: chatOpen ? 10 : 0, fontSize: '0.95rem' }}
              onClick={() => setChatOpen((o) => !o)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <MessageSquare size={15} style={{ color: 'var(--accent)' }} />
                <span>{t.chatTitle}</span>
              </span>
              <span className="game-tag">{chat.length}</span>
            </button>

            {chatOpen && (
              <div>
                <div className="chat-messages">
                  {chat.slice(-25).map((m) => (
                    <div key={m.id} className="chat-item">
                      <strong>
                        {m.avatar} {m.playerName}:
                      </strong>{' '}
                      <span>{m.text}</span>
                    </div>
                  ))}
                </div>
                <form className="chat-form" onSubmit={handleChatSubmit}>
                  <input
                    className="input"
                    style={{ padding: '7px 10px', fontSize: '0.85rem' }}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder={t.chatPlaceholder}
                    maxLength={200}
                  />
                  <button type="submit" className="btn btn-primary btn-sm" aria-label={t.send}>
                    <Send size={14} />
                  </button>
                </form>
              </div>
            )}
          </section>
        )}
      </aside>

      {/* Rules Quick Guide Modal */}
      {guideOpen && <RulesQuickGuide rules={state.rules} onClose={() => setGuideOpen(false)} />}

      {/* Local Pass-and-Play Privacy Handoff Curtain */}
      {showHandoff && (
        <div className="handoff-overlay">
          <div className="handoff-card">
            <div style={{ fontSize: '2.6rem', marginBottom: 10 }}>{showHandoff.avatar}</div>
            <p style={{ margin: '0 0 4px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              {t.handoffTitle}
            </p>
            <h2 style={{ margin: '0 0 10px', fontSize: '1.5rem' }}>{showHandoff.playerName}</h2>
            <p style={{ margin: '0 0 22px', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              {t.handoffSubtitle}
            </p>
            <button
              id="handoff-reveal-btn"
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={showHandoff.onReveal}
            >
              <ArrowLeftRight size={16} />
              <span>{t.handoffReveal}</span>
            </button>
          </div>
        </div>
      )}

      {/* Winner Celebration Modal */}
      {state.phase === 'finished' && (
        <div className="modal-backdrop">
          <div className="modal-panel" style={{ textAlign: 'center', maxWidth: 440 }}>
            <div style={{ color: 'var(--accent)', marginBottom: 10 }}>
              <Trophy size={44} />
            </div>
            <h2 style={{ margin: '0 0 8px', fontSize: '1.45rem' }}>{t.winnerTitle}</h2>
            <p style={{ margin: '0 0 18px', fontSize: '1.05rem', color: 'var(--text-secondary)' }}>
              {state.players
                .filter((p) => state.winnerPlayerIds.includes(p.id))
                .map((p) => `${p.avatar} ${p.name}`)
                .join(' & ')}
            </p>

            <div
              className="surface-elevated"
              style={{ padding: 14, marginBottom: 20, textAlign: 'start' }}
            >
              <table className="score-table">
                <thead>
                  <tr>
                    <th>{t.colPlayer}</th>
                    <th>{t.colKills}</th>
                    <th>{t.colBurns}</th>
                  </tr>
                </thead>
                <tbody>
                  {state.players.map((p) => (
                    <tr key={p.id}>
                      <td>
                        {p.avatar} <strong>{p.name}</strong>
                      </td>
                      <td>{p.kills}</td>
                      <td>{p.burns}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              {(isHost || mode === 'local') && (
                <button
                  id="play-again-btn"
                  type="button"
                  className="btn btn-primary"
                  onClick={onPlayAgain}
                >
                  <Play size={16} />
                  <span>{t.playAgain}</span>
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onReturnToLobby}
              >
                {t.returnToLobby}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
