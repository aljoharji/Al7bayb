import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  History,
  Layers,
  Lightbulb,
  LogOut,
  Play,
  PlusCircle,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import type {
  ChatMessage,
  QuickReaction,
  SetAction,
  SetCard,
  SetPlayer,
  SetState,
  UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import { SetCardView } from './SetCardView';
import '../../styles/set.css';

export interface SetGameProps {
  mode: 'online' | 'local';
  state: SetState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: SetAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

const VALID_EXAMPLE_CARDS: [SetCard, SetCard, SetCard] = [
  { id: 'ex_v1', shape: 'oval', color: 'red', count: 1, shading: 'solid' },
  { id: 'ex_v2', shape: 'squiggle', color: 'green', count: 2, shading: 'striped' },
  { id: 'ex_v3', shape: 'diamond', color: 'purple', count: 3, shading: 'open' },
];

const INVALID_EXAMPLE_CARDS: [SetCard, SetCard, SetCard] = [
  { id: 'ex_i1', shape: 'oval', color: 'red', count: 1, shading: 'solid' },
  { id: 'ex_i2', shape: 'oval', color: 'red', count: 2, shading: 'solid' },
  { id: 'ex_i3', shape: 'oval', color: 'purple', count: 3, shading: 'solid' },
];

export const SetGame: React.FC<SetGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  onAction,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [localClaimCards, setLocalClaimCards] = useState<[string, string, string] | null>(null);
  const [showHelpers, setShowHelpers] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [muted, setMuted] = useState(() => soundEngine.isMuted());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasAnyFrozen = state.players.some((p) => p.frozenUntil > nowMs);
  useEffect(() => {
    if (!hasAnyFrozen) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(timer);
  }, [hasAnyFrozen]);

  // Keep selectedIds synced with cards actually still on the board
  useEffect(() => {
    const boardIds = new Set(state.board.map((c) => c.id));
    setSelectedIds((prev) => prev.filter((id) => boardIds.has(id)));
  }, [state.board]);

  // Sound feedback on notifications
  useEffect(() => {
    if (!state.lastNotification) return;
    switch (state.lastNotification.type) {
      case 'valid':
        soundEngine.play('safe');
        break;
      case 'invalid':
        soundEngine.play('burn');
        break;
      case 'add_three':
        soundEngine.play('marble');
        break;
      case 'round_end':
        soundEngine.play('win');
        break;
      default:
        break;
    }
  }, [state.lastNotification?.id]);

  const viewerPlayer = useMemo(
    () => state.players.find((p) => p.id === viewerPlayerId),
    [state.players, viewerPlayerId],
  );

  const viewerFrozenSecs =
    mode === 'online' && viewerPlayer && viewerPlayer.frozenUntil > nowMs
      ? Math.ceil((viewerPlayer.frozenUntil - nowMs) / 1000)
      : 0;

  const sortedPlayers = useMemo(() => {
    return [...state.players].sort((a, b) => b.score - a.score || b.setsFound - a.setsFound);
  }, [state.players]);

  const teamScores = useMemo(() => {
    if (state.teamCount <= 0) return [];
    const totals = Array.from({ length: state.teamCount }, () => 0);
    for (const p of state.players) {
      if (p.teamIndex >= 0 && p.teamIndex < state.teamCount) {
        totals[p.teamIndex] += p.score;
      }
    }
    return totals;
  }, [state.players, state.teamCount]);

  const handleToggleMute = () => {
    const next = soundEngine.toggleMute();
    setMuted(next);
  };

  const handleCardClick = (cardId: string) => {
    if (state.phase !== 'playing') return;
    if (viewerFrozenSecs > 0) return;
    if (localClaimCards) return;

    soundEngine.play('card');

    if (selectedIds.includes(cardId)) {
      setSelectedIds((prev) => prev.filter((id) => id !== cardId));
      return;
    }

    const next = [...selectedIds, cardId];
    if (next.length < 3) {
      setSelectedIds(next);
      return;
    }

    const triple: [string, string, string] = [next[0], next[1], next[2]];
    setSelectedIds([]);

    if (mode === 'local') {
      setLocalClaimCards(triple);
    } else {
      onAction({ type: 'claim_set', cardIds: triple });
    }
  };

  const handleLocalPickPlayer = (player: SetPlayer) => {
    if (!localClaimCards) return;
    if (player.frozenUntil > Date.now()) return;
    onAction({
      type: 'claim_set',
      cardIds: localClaimCards,
      claimedByPlayerId: player.id,
    });
    setLocalClaimCards(null);
  };

  const toastClass =
    state.lastNotification?.type === 'valid'
      ? 'valid'
      : state.lastNotification?.type === 'invalid'
        ? 'invalid'
        : 'info';

  return (
    <div className="set-shell">
      {/* Toolbar */}
      <header className="set-toolbar">
        <div className="set-toolbar-group">
          <span className="set-title-pill">
            <Sparkles size={16} />
            {isAr ? 'سِت • SET' : 'SET'}
          </span>
          <span className="set-meta-pill">
            <Layers size={15} />
            {isAr ? `الرزمة: ${state.deck.length}` : `Deck: ${state.deck.length}`}
          </span>
          {state.totalRounds > 1 && (
            <span className="set-meta-pill">
              {isAr
                ? `الجولة ${state.round} / ${state.totalRounds}`
                : `Round ${state.round} / ${state.totalRounds}`}
            </span>
          )}
          {state.rules.winCondition === 'target_score' && (
            <span className="set-meta-pill">
              {isAr ? `الهدف: ${state.rules.targetScore}` : `Target: ${state.rules.targetScore}`}
            </span>
          )}
        </div>

        <div className="set-toolbar-group">
          <button
            type="button"
            className={`set-btn ${showHelpers ? 'active-toggle' : ''}`}
            onClick={() => setShowHelpers((v) => !v)}
            title={isAr ? 'إظهار رموز مساعدة لعمى الألوان' : 'Toggle colorblind helper badges'}
          >
            {showHelpers ? <Eye size={16} /> : <EyeOff size={16} />}
            <span>{isAr ? 'رموز مساعدة' : 'Helpers'}</span>
          </button>

          <button type="button" className="set-btn" onClick={() => setRulesOpen(true)}>
            <BookOpen size={16} />
            <span>{isAr ? 'القواعد' : 'Rules'}</span>
          </button>

          <button
            type="button"
            className="set-btn"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          <button type="button" className="set-btn" onClick={onReturnToLobby}>
            <LogOut size={16} />
            <span>{isAr ? 'اللّوبي' : 'Lobby'}</span>
          </button>
        </div>
      </header>

      {/* Live notification banner */}
      {state.lastNotification && (
        <div className={`set-toast ${toastClass}`}>
          {state.lastNotification.type === 'valid' && <CheckCircle2 size={18} />}
          {state.lastNotification.type === 'invalid' && <XCircle size={18} />}
          <span>{isAr ? state.lastNotification.message.ar : state.lastNotification.message.en}</span>
        </div>
      )}

      {/* Main layout: Board + Sidebar */}
      <div className="set-main-layout">
        <section className="set-board-section">
          {viewerFrozenSecs > 0 && (
            <div className="set-freeze-overlay">
              <div className="set-freeze-pill">
                {isAr
                  ? `تجميد مؤقت: ${viewerFrozenSecs} ثوانٍ`
                  : `Frozen: ${viewerFrozenSecs}s remaining`}
              </div>
            </div>
          )}

          <div className="set-board-grid">
            {state.board.map((card) => (
              <SetCardView
                key={card.id}
                card={card}
                selected={selectedIds.includes(card.id)}
                hinted={state.hintCardIds.includes(card.id)}
                disabled={state.phase !== 'playing' || viewerFrozenSecs > 0}
                showHelpers={showHelpers}
                onClick={() => handleCardClick(card.id)}
              />
            ))}
          </div>

          <div className="set-action-bar">
            <div className="set-toolbar-group">
              <button
                type="button"
                className="set-btn primary"
                disabled={state.phase !== 'playing' || state.deck.length === 0}
                onClick={() => onAction({ type: 'add_three' })}
              >
                <PlusCircle size={16} />
                <span>{isAr ? 'أضف 3 بطاقات' : 'Add 3 Cards'}</span>
              </button>

              {state.rules.trainingHints && (
                <button
                  type="button"
                  className="set-btn"
                  disabled={state.phase !== 'playing'}
                  onClick={() => onAction({ type: 'request_hint' })}
                >
                  <Lightbulb size={16} />
                  <span>{isAr ? 'تلميح' : 'Hint'}</span>
                </button>
              )}

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  className="set-btn"
                  onClick={() => setSelectedIds([])}
                >
                  <RotateCcw size={16} />
                  <span>{isAr ? `مسح (${selectedIds.length})` : `Clear (${selectedIds.length})`}</span>
                </button>
              )}
            </div>

            <span style={{ fontSize: '0.82rem', opacity: 0.72, fontWeight: 600 }}>
              {mode === 'local'
                ? isAr
                  ? 'اضغط 3 بطاقات ثم اختر اسم اللاعب'
                  : 'Tap 3 cards, then pick who found it'
                : isAr
                  ? 'اضغط 3 بطاقات لتسجيل السِت فوراً'
                  : 'Tap 3 cards to claim a SET instantly'}
            </span>
          </div>
        </section>

        {/* Sidebar: Scoreboard & Recent History */}
        <aside className="set-sidebar">
          <div className="set-panel">
            <div className="set-panel-title">
              <span>{isAr ? 'لوحة النتائج' : 'Scoreboard'}</span>
              <Trophy size={16} />
            </div>

            {state.teamCount > 0 && (
              <div className="set-teams-row">
                {teamScores.map((total, idx) => (
                  <div key={idx} className={`set-team-box team-${idx}`}>
                    <span>{isAr ? `فريق ${idx + 1}` : `Team ${idx + 1}`}</span>
                    <span>{total}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="set-player-list">
              {sortedPlayers.map((p) => {
                const frozenSecs =
                  p.frozenUntil > nowMs ? Math.ceil((p.frozenUntil - nowMs) / 1000) : 0;
                const isMe = mode === 'online' && p.id === viewerPlayerId;
                return (
                  <div
                    key={p.id}
                    className={`set-player-row ${isMe ? 'is-me' : ''} ${frozenSecs > 0 ? 'is-frozen' : ''}`}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', minWidth: 0 }}>
                      <span>{p.avatar}</span>
                      <span style={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p.name}
                      </span>
                      {state.teamCount > 0 && (
                        <span style={{ fontSize: '0.72rem', opacity: 0.7 }}>
                          ({isAr ? `ف${p.teamIndex + 1}` : `T${p.teamIndex + 1}`})
                        </span>
                      )}
                      {frozenSecs > 0 && (
                        <span style={{ fontSize: '0.75rem', color: '#be123c', fontWeight: 800 }}>
                          ❄ {frozenSecs}s
                        </span>
                      )}
                    </div>
                    <span className="set-score-pill">{p.score}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="set-panel">
            <div className="set-panel-title">
              <span>{isAr ? 'آخر المجموعات الملتقطة' : 'Recent SETs'}</span>
              <History size={16} />
            </div>

            {state.recentSets.length === 0 ? (
              <p style={{ fontSize: '0.82rem', opacity: 0.65, margin: 0 }}>
                {isAr ? 'لم يُلتقط أي سِت بعد.' : 'No SETs captured yet.'}
              </p>
            ) : (
              <div className="set-history-list">
                {state.recentSets.map((entry) => (
                  <div key={entry.id} className="set-history-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 700 }}>
                      <span>{entry.playerName}</span>
                      {state.totalRounds > 1 && (
                        <span style={{ opacity: 0.65 }}>
                          {isAr ? `ج${entry.round}` : `R${entry.round}`}
                        </span>
                      )}
                    </div>
                    <div className="set-history-cards">
                      {entry.cards.map((c) => (
                        <SetCardView key={c.id} card={c} compact />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Local Pass & Play: Who found the SET? modal */}
      {localClaimCards && (
        <div className="set-modal-backdrop" onClick={() => setLocalClaimCards(null)}>
          <div className="set-modal" onClick={(e) => e.stopPropagation()}>
            <div className="set-modal-header">
              <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800 }}>
                {isAr ? 'من التقط السِت؟' : 'Who found the SET?'}
              </h3>
              <button type="button" className="set-btn" onClick={() => setLocalClaimCards(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="set-history-cards">
              {localClaimCards.map((id) => {
                const c = state.board.find((card) => card.id === id);
                return c ? <SetCardView key={id} card={c} compact /> : null;
              })}
            </div>

            <div className="set-picker-grid">
              {state.players.map((p) => {
                const frozenSecs =
                  p.frozenUntil > nowMs ? Math.ceil((p.frozenUntil - nowMs) / 1000) : 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className="set-picker-btn"
                    disabled={frozenSecs > 0}
                    onClick={() => handleLocalPickPlayer(p)}
                  >
                    <span style={{ fontSize: '1.4rem' }}>{p.avatar}</span>
                    <span>{p.name}</span>
                    <span style={{ fontSize: '0.78rem', opacity: 0.75 }}>
                      {frozenSecs > 0
                        ? isAr
                          ? `مجمّد ${frozenSecs}ث`
                          : `Frozen ${frozenSecs}s`
                        : isAr
                          ? `${p.score} نقطة`
                          : `${p.score} pts`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Round Over Modal */}
      {state.phase === 'round_over' && (
        <div className="set-modal-backdrop">
          <div className="set-modal">
            <div className="set-modal-header">
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                {isAr
                  ? `انتهت الجولة ${state.round} من ${state.totalRounds}`
                  : `Round ${state.round} of ${state.totalRounds} Complete`}
              </h3>
              <Trophy size={22} color="#7c3aed" />
            </div>

            <div className="set-player-list">
              {sortedPlayers.map((p) => (
                <div key={p.id} className="set-player-row">
                  <span style={{ fontWeight: 700 }}>
                    {p.avatar} {p.name}
                  </span>
                  <span className="set-score-pill">
                    {isAr ? `${p.score} نقطة` : `${p.score} pts`}
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="set-btn primary"
              onClick={() => onAction({ type: 'next_round' })}
            >
              <Play size={16} />
              <span>{isAr ? 'بدء الجولة التالية' : 'Start Next Round'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Match Over Modal */}
      {state.phase === 'match_over' && (
        <div className="set-modal-backdrop">
          <div className="set-modal">
            <div className="set-modal-header">
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 800 }}>
                {state.winnerTeamIndex !== null
                  ? isAr
                    ? `فاز الفريق ${state.winnerTeamIndex + 1}!`
                    : `Team ${state.winnerTeamIndex + 1} Wins!`
                  : isAr
                    ? 'انتهت المباراة!'
                    : 'Match Complete!'}
              </h3>
              <Trophy size={24} color="#d97706" />
            </div>

            <div className="set-player-list">
              {sortedPlayers.map((p) => {
                const isWinner = state.winnerPlayerIds.includes(p.id);
                return (
                  <div
                    key={p.id}
                    className="set-player-row"
                    style={
                      isWinner
                        ? { borderColor: '#d97706', background: 'rgba(245, 158, 11, 0.1)' }
                        : undefined
                    }
                  >
                    <span style={{ fontWeight: 800 }}>
                      {isWinner ? '🏆 ' : ''}
                      {p.avatar} {p.name}
                    </span>
                    <span style={{ fontSize: '0.8rem', opacity: 0.75 }}>
                      {isAr
                        ? `${p.setsFound} سِت • ${p.mistakes} خطأ`
                        : `${p.setsFound} SETs • ${p.mistakes} miss`}
                    </span>
                    <span className="set-score-pill">{p.score}</span>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
              <button type="button" className="set-btn" onClick={onReturnToLobby}>
                <LogOut size={16} />
                <span>{isAr ? 'اللّوبي' : 'Lobby'}</span>
              </button>
              <button type="button" className="set-btn primary" onClick={onPlayAgain}>
                <RotateCcw size={16} />
                <span>{isAr ? 'لعب مجدداً' : 'Play Again'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules & Visual Examples Modal */}
      {rulesOpen && (
        <div className="set-modal-backdrop" onClick={() => setRulesOpen(false)}>
          <div className="set-modal" onClick={(e) => e.stopPropagation()}>
            <div className="set-modal-header">
              <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 800 }}>
                {isAr ? 'قواعد لعبة سِت (SET)' : 'How to Play SET'}
              </h3>
              <button type="button" className="set-btn" onClick={() => setRulesOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.6 }}>
              {isAr
                ? 'تتكون كل بطاقة من 4 خصائص: الشكل (بيضاوي، متموج، معين)، اللون (أحمر، أخضر، بنفسجي)، العدد (1، 2، 3)، والتظليل (ممتلئ، مخطط، مفرغ). لتكوين «سِت» صحيح من 3 بطاقات، يجب أن تكون كل خاصية إما متطابقة تماماً في البطاقات الثلاث أو مختلفة تماماً في البطاقات الثلاث.'
                : 'Each card has 4 features: Shape (oval, squiggle, diamond), Color (red, green, purple), Count (1, 2, 3), and Shading (solid, striped, open). A valid SET is 3 cards where each feature is either ALL the same or ALL different across the 3 cards.'}
            </p>

            <div className="set-example-box valid">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800, color: '#047857' }}>
                <CheckCircle2 size={17} />
                <span>{isAr ? 'مثال سِت صحيح' : 'Valid SET Example'}</span>
              </div>
              <div className="set-history-cards">
                {VALID_EXAMPLE_CARDS.map((c) => (
                  <SetCardView key={c.id} card={c} compact />
                ))}
              </div>
              <span style={{ fontSize: '0.8rem', opacity: 0.85 }}>
                {isAr
                  ? 'الأشكال مختلفة، الألوان مختلفة، الأعداد مختلفة، والتظليل مختلف — جميع الخصائص مطابقة للقاعدة!'
                  : 'Different shapes, different colors, different counts, and different shadings — every feature is all-different!'}
              </span>
            </div>

            <div className="set-example-box invalid">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 800, color: '#be123c' }}>
                <XCircle size={17} />
                <span>{isAr ? 'مثال سِت خاطئ' : 'Invalid SET Example'}</span>
              </div>
              <div className="set-history-cards">
                {INVALID_EXAMPLE_CARDS.map((c) => (
                  <SetCardView key={c.id} card={c} compact />
                ))}
              </div>
              <span style={{ fontSize: '0.8rem', opacity: 0.85 }}>
                {isAr
                  ? 'بطاقتان باللون الأحمر وبطاقة باللون البنفسجي — اللون هنا ليس متطابقاً كله ولا مختلفاً كله!'
                  : 'Two red cards and one purple card — color is neither all-same nor all-different!'}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
