import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Coins,
  Dices,
  LogOut,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ChatMessage,
  QuickReaction,
  ShapeHuntAction,
  ShapeHuntPlayer,
  ShapeHuntState,
  ShapeType,
  TileColor,
  UndoRequest,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { soundEngine } from '../../lib/sound';
import '../../styles/shape-hunt.css';

export interface ShapeHuntGameProps {
  mode: 'online' | 'local';
  state: ShapeHuntState;
  viewerPlayerId: string;
  isHost: boolean;
  turnDeadline: number | null;
  undoRequest: UndoRequest | null;
  canUndo: boolean;
  chat: ChatMessage[];
  reactions: QuickReaction[];
  onAction: (action: ShapeHuntAction) => void;
  onUndo: () => void;
  onRespondUndo?: (approve: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  onSendChat?: (text: string) => void;
  onReturnToLobby: () => void;
  onPlayAgain: () => void;
}

const COLOR_MAP: Record<TileColor, { fill: string; stroke: string; ar: string; en: string }> = {
  red: { fill: '#EF4444', stroke: '#B91C1C', ar: 'أحمر', en: 'Red' },
  blue: { fill: '#2563EB', stroke: '#1D4ED8', ar: 'أزرق', en: 'Blue' },
  green: { fill: '#16A34A', stroke: '#15803D', ar: 'أخضر', en: 'Green' },
  yellow: { fill: '#EAB308', stroke: '#CA8A04', ar: 'أصفر', en: 'Yellow' },
  purple: { fill: '#9333EA', stroke: '#7E22CE', ar: 'بنفسجي', en: 'Purple' },
  orange: { fill: '#F97316', stroke: '#C2410C', ar: 'برتقالي', en: 'Orange' },
};

const SHAPE_LABELS: Record<ShapeType, { ar: string; en: string }> = {
  circle: { ar: 'دائرة', en: 'Circle' },
  triangle: { ar: 'مثلث', en: 'Triangle' },
  star: { ar: 'نجمة', en: 'Star' },
  diamond: { ar: 'معين', en: 'Diamond' },
  hexagon: { ar: 'سداسي', en: 'Hexagon' },
  heart: { ar: 'قلب', en: 'Heart' },
};

const ShapeGlyph: React.FC<{
  shape: ShapeType;
  fill: string;
  stroke?: string;
  number?: number;
  size?: number;
}> = ({ shape, fill, stroke = 'rgba(0,0,0,0.18)', number, size = 44 }) => {
  const renderPath = () => {
    switch (shape) {
      case 'circle':
        return <circle cx="32" cy="32" r="24" fill={fill} stroke={stroke} strokeWidth="2.5" />;
      case 'triangle':
        return (
          <polygon
            points="32,7 57,54 7,54"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        );
      case 'star':
        return (
          <polygon
            points="32,5 39.5,22 58,24 44,36.5 48,55 32,45.5 16,55 20,36.5 6,24 24.5,22"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        );
      case 'diamond':
        return (
          <polygon
            points="32,6 56,32 32,58 8,32"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        );
      case 'hexagon':
        return (
          <polygon
            points="32,6 54,19 54,45 32,58 10,45 10,19"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        );
      case 'heart':
        return (
          <path
            d="M32 55 C32 55 8 40 8 23 C8 14.5 15 9 22 9 C26.8 9 30.2 11.8 32 15.2 C33.8 11.8 37.2 9 42 9 C49 9 56 14.5 56 23 C56 40 32 55 32 55 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        );
    }
  };

  const textY = shape === 'triangle' ? '43' : shape === 'heart' ? '34' : '37';

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      {renderPath()}
      {number !== undefined && (
        <text
          x="32"
          y={textY}
          textAnchor="middle"
          fill="#FFFFFF"
          fontSize="21"
          fontWeight="900"
          style={{ textShadow: '0 1px 3px rgba(0,0,0,0.55)' }}
        >
          {number}
        </text>
      )}
    </svg>
  );
};

const PawnIcon: React.FC<{ color: string; size?: number }> = ({ color, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="7" r="4.2" fill={color} stroke="#ffffff" strokeWidth="1.5" />
    <path
      d="M6.5 20.5 C6.5 16 8.5 12.5 12 12.5 C15.5 12.5 17.5 16 17.5 20.5 Z"
      fill={color}
      stroke="#ffffff"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
  </svg>
);

const NumberDieDots: React.FC<{ value: number }> = ({ value }) => {
  const pips: Record<number, Array<[number, number]>> = {
    1: [[24, 24]],
    2: [
      [14, 14],
      [34, 34],
    ],
    3: [
      [14, 14],
      [24, 24],
      [34, 34],
    ],
    4: [
      [14, 14],
      [34, 14],
      [14, 34],
      [34, 34],
    ],
    5: [
      [14, 14],
      [34, 14],
      [24, 24],
      [14, 34],
      [34, 34],
    ],
    6: [
      [14, 12],
      [34, 12],
      [14, 24],
      [34, 24],
      [14, 36],
      [34, 36],
    ],
  };

  return (
    <svg width="46" height="46" viewBox="0 0 48 48" aria-hidden="true">
      {(pips[value] ?? pips[1]).map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="4.3" fill="#1D4ED8" />
      ))}
    </svg>
  );
};

export const ShapeHuntGame: React.FC<ShapeHuntGameProps> = ({
  mode,
  state,
  viewerPlayerId,
  isHost,
  onAction,
  onReturnToLobby,
  onPlayAgain,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [muted, setMuted] = useState<boolean>(() => soundEngine.isMuted());
  const [rulesOpen, setRulesOpen] = useState(false);
  const [isRollingAnim, setIsRollingAnim] = useState(false);

  const canControl = mode === 'local' || isHost;
  const viewerPlayer = state.players.find((p) => p.id === viewerPlayerId) ?? state.players[0];
  const activeTurnPlayer = state.players[state.currentTurnSeat];

  // Animate dice briefly whenever rollCount increments
  useEffect(() => {
    if (state.rollCount === 0) return;
    soundEngine.play('marble');
    setIsRollingAnim(true);
    const id = setTimeout(() => setIsRollingAnim(false), 380);
    return () => clearTimeout(id);
  }, [state.rollCount]);

  // Play win chime when someone wins a round or the match
  useEffect(() => {
    if (state.phase === 'finished') {
      soundEngine.play('win');
    } else if (state.lastRoundWinner) {
      soundEngine.play('safe');
    }
  }, [state.phase, state.lastRoundWinner?.roundNumber]);

  // Auto-roll timer when autoRoll is enabled
  useEffect(() => {
    if (!state.rules.autoRoll || state.phase !== 'waiting_roll' || !canControl) return;
    const delay = state.rollCount === 0 ? 700 : 1500;
    const id = setTimeout(() => {
      onAction({ type: 'roll_dice', playerId: viewerPlayerId });
    }, delay);
    return () => clearTimeout(id);
  }, [state.rules.autoRoll, state.phase, state.roundNumber, state.rollCount, canControl, onAction, viewerPlayerId]);

  // Tick timer while any player or shared board is frozen
  const isAnyFrozen =
    state.sharedFrozenUntil > nowMs || state.players.some((p) => p.frozenUntil > nowMs);
  useEffect(() => {
    if (!isAnyFrozen) return;
    const id = setInterval(() => setNowMs(Date.now()), 80);
    return () => clearInterval(id);
  }, [isAnyFrozen]);

  const handleToggleMute = () => {
    setMuted(soundEngine.toggleMute());
  };

  const canRoll =
    state.phase === 'waiting_roll' &&
    (state.rules.playStyle === 'turn_based'
      ? mode === 'local' || activeTurnPlayer?.id === viewerPlayerId
      : canControl || activeTurnPlayer?.id === viewerPlayerId);

  const handleRoll = () => {
    if (!canRoll) return;
    onAction({ type: 'roll_dice', playerId: viewerPlayerId });
  };

  const handleCellTap = (cellIndex: number) => {
    if (state.phase !== 'searching' || isRollingAnim) return;
    const now = Date.now();
    setNowMs(now);

    if (mode === 'local' && state.rules.playStyle === 'race') {
      if (now < state.sharedFrozenUntil) return;
      const cell = state.board[cellIndex];
      if (
        state.dice &&
        (cell.shape !== state.dice.shape ||
          cell.color !== state.dice.color ||
          cell.number !== state.dice.number)
      ) {
        soundEngine.play('burn');
      }
      onAction({ type: 'tap_cell', cellIndex, isLocalShared: true });
      return;
    }

    const actingPlayer =
      state.rules.playStyle === 'turn_based' ? activeTurnPlayer : viewerPlayer;
    if (!actingPlayer || now < actingPlayer.frozenUntil) return;

    const cell = state.board[cellIndex];
    if (
      state.dice &&
      (cell.shape !== state.dice.shape ||
        cell.color !== state.dice.color ||
        cell.number !== state.dice.number)
    ) {
      soundEngine.play('burn');
    }

    onAction({
      type: 'tap_cell',
      cellIndex,
      playerId: actingPlayer.id,
      isLocalShared: false,
    });
  };

  const pawnsByCell = new Map<number, ShapeHuntPlayer[]>();
  for (const p of state.players) {
    if (p.pawnCellIndex !== null) {
      const list = pawnsByCell.get(p.pawnCellIndex) ?? [];
      list.push(p);
      pawnsByCell.set(p.pawnCellIndex, list);
    }
  }

  const sharedFreezeRemainingMs = Math.max(0, state.sharedFrozenUntil - nowMs);
  const viewerFreezeRemainingMs = viewerPlayer
    ? Math.max(0, viewerPlayer.frozenUntil - nowMs)
    : 0;

  return (
    <div className="shape-hunt-shell">
      {/* Top Toolbar */}
      <header className="shape-hunt-toolbar">
        <div className="shape-hunt-toolbar-group">
          <div className="shape-hunt-title-pill">
            <Sparkles size={18} color="#d97706" />
            <span>{isAr ? 'صيد الأشكال' : 'Shape Hunt'}</span>
          </div>
          <span className="shape-hunt-round-badge">
            {isAr
              ? `الجولة ${Math.min(state.roundNumber, state.rules.totalRounds)} / ${state.rules.totalRounds}`
              : `Round ${Math.min(state.roundNumber, state.rules.totalRounds)} / ${state.rules.totalRounds}`}
          </span>
        </div>

        <div className="shape-hunt-toolbar-group">
          <button
            type="button"
            className="shape-hunt-btn primary"
            onClick={handleRoll}
            disabled={!canRoll}
          >
            <Dices size={16} />
            <span>{isAr ? 'رمي النرد' : 'Roll Dice'}</span>
          </button>

          {canControl && (
            <button
              type="button"
              className={`shape-hunt-btn ${state.rules.autoRoll ? 'active-toggle' : ''}`}
              onClick={() => onAction({ type: 'toggle_auto_roll' })}
              title={isAr ? 'تفعيل/إيقاف الرمي التلقائي' : 'Toggle Auto-Roll'}
            >
              <Play size={15} />
              <span>{isAr ? 'رمي تلقائي' : 'Auto-Roll'}</span>
            </button>
          )}

          {canControl && (
            <button
              type="button"
              className="shape-hunt-btn"
              onClick={() => onAction({ type: 'reset_scores' })}
              title={isAr ? 'إعادة ضبط النتائج وبدء جولة جديدة' : 'Reset Scores & New Board'}
            >
              <RotateCcw size={15} />
              <span>{isAr ? 'إعادة ضبط' : 'Reset'}</span>
            </button>
          )}

          <button
            type="button"
            className="shape-hunt-btn"
            onClick={() => setRulesOpen(true)}
          >
            <BookOpen size={15} />
            <span>{isAr ? 'القواعد' : 'Rules'}</span>
          </button>

          <button
            type="button"
            className="shape-hunt-btn"
            onClick={handleToggleMute}
            aria-label={isAr ? 'كتم الصوت' : 'Mute'}
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          <button
            type="button"
            className="shape-hunt-btn"
            onClick={onReturnToLobby}
          >
            <LogOut size={15} />
            <span>{isAr ? 'اللوبي' : 'Lobby'}</span>
          </button>
        </div>
      </header>

      {/* Live Triple Dice + Players & Coins Strip */}
      <section className="shape-hunt-hud">
        <div className="shape-hunt-dice-panel">
          <div className="shape-hunt-dice-row">
            {/* Number Die */}
            <div className="shape-hunt-die-wrap">
              <div className={`shape-hunt-die ${isRollingAnim ? 'rolling' : ''}`}>
                {state.dice ? (
                  <NumberDieDots value={state.dice.number} />
                ) : (
                  <span style={{ fontSize: '1.5rem', fontWeight: 800, color: '#94a3b8' }}>?</span>
                )}
              </div>
              <span className="shape-hunt-die-label">
                {state.dice
                  ? isAr
                    ? `رقم ${state.dice.number}`
                    : `Number ${state.dice.number}`
                  : isAr
                    ? 'نرد الرقم'
                    : 'Number'}
              </span>
            </div>

            {/* Shape Die */}
            <div className="shape-hunt-die-wrap">
              <div className={`shape-hunt-die ${isRollingAnim ? 'rolling' : ''}`}>
                {state.dice ? (
                  <ShapeGlyph shape={state.dice.shape} fill="#111827" stroke="#111827" size={44} />
                ) : (
                  <span style={{ fontSize: '1.5rem', fontWeight: 800, color: '#94a3b8' }}>?</span>
                )}
              </div>
              <span className="shape-hunt-die-label">
                {state.dice
                  ? isAr
                    ? SHAPE_LABELS[state.dice.shape].ar
                    : SHAPE_LABELS[state.dice.shape].en
                  : isAr
                    ? 'نرد الشكل'
                    : 'Shape'}
              </span>
            </div>

            {/* Color Die */}
            <div className="shape-hunt-die-wrap">
              <div className={`shape-hunt-die ${isRollingAnim ? 'rolling' : ''}`}>
                {state.dice ? (
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: '50%',
                      background: COLOR_MAP[state.dice.color].fill,
                      border: `3px solid ${COLOR_MAP[state.dice.color].stroke}`,
                      boxShadow: 'inset 0 -3px 6px rgba(0,0,0,0.2)',
                    }}
                  />
                ) : (
                  <span style={{ fontSize: '1.5rem', fontWeight: 800, color: '#94a3b8' }}>?</span>
                )}
              </div>
              <span className="shape-hunt-die-label">
                {state.dice
                  ? isAr
                    ? COLOR_MAP[state.dice.color].ar
                    : COLOR_MAP[state.dice.color].en
                  : isAr
                    ? 'نرد اللون'
                    : 'Color'}
              </span>
            </div>
          </div>

          {/* Live Status Message */}
          {viewerFreezeRemainingMs > 0 || sharedFreezeRemainingMs > 0 ? (
            <div className="shape-hunt-status-banner frozen">
              {isAr
                ? `مجمّد! انتظر ${((viewerFreezeRemainingMs || sharedFreezeRemainingMs) / 1000).toFixed(1)} ث`
                : `Frozen! Wait ${((viewerFreezeRemainingMs || sharedFreezeRemainingMs) / 1000).toFixed(1)}s`}
            </div>
          ) : state.phase === 'waiting_roll' ? (
            <div className={`shape-hunt-status-banner ${state.lastRoundWinner ? 'win' : ''}`}>
              {state.lastRoundWinner
                ? isAr
                  ? `فاز بالجولة ${state.players[state.lastRoundWinner.seatIndex]?.name}! اضغط رمي النرد`
                  : `${state.players[state.lastRoundWinner.seatIndex]?.name} won the round! Roll next`
                : isAr
                  ? `دور ${activeTurnPlayer?.name ?? ''} لرمي النرد`
                  : `${activeTurnPlayer?.name ?? ''}'s turn to roll`}
            </div>
          ) : state.phase === 'searching' ? (
            <div className="shape-hunt-status-banner">
              {state.rules.playStyle === 'turn_based'
                ? isAr
                  ? `دور ${activeTurnPlayer?.name} لإيجاد الشكل!`
                  : `${activeTurnPlayer?.name}: find the matching tile!`
                : isAr
                  ? 'انطلقوا! أول من يضغط المربع المطابق يفوز!'
                  : 'Go! First to tap the matching tile wins!'}
            </div>
          ) : state.phase === 'finished' ? (
            <div className="shape-hunt-status-banner win">
              {isAr ? 'انتهت المباراة!' : 'Match Finished!'}
            </div>
          ) : null}
        </div>

        {/* Players & Coins */}
        <div className="shape-hunt-players-panel">
          {state.players.map((p) => {
            const isTurn =
              (state.rules.playStyle === 'turn_based' || state.phase === 'waiting_roll') &&
              p.seatIndex === state.currentTurnSeat &&
              state.phase !== 'finished';
            const isFrozen = p.frozenUntil > nowMs;
            const isWinner =
              state.phase === 'finished' && state.winnerSeats.includes(p.seatIndex);

            return (
              <div
                key={p.id}
                className={`shape-hunt-player-card ${isTurn ? 'active-turn' : ''} ${
                  isFrozen ? 'is-frozen' : ''
                } ${isWinner ? 'is-winner' : ''}`}
              >
                <div className="shape-hunt-player-info">
                  <PawnIcon color={p.color} size={22} />
                  <span className="shape-hunt-player-name">{p.name}</span>
                </div>
                <span className="shape-hunt-coin-pill">
                  <Coins size={13} />
                  <span>{p.coins}</span>
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Grid Board */}
      <section className="shape-hunt-board-wrapper">
        <div
          className="shape-hunt-board-grid"
          style={{
            gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))`,
          }}
        >
          {state.board.map((cell) => {
            const pawnsHere = pawnsByCell.get(cell.index) ?? [];
            const isLastWon = state.lastRoundWinner?.cellIndex === cell.index;
            const colorInfo = COLOR_MAP[cell.color];

            return (
              <button
                key={cell.index}
                type="button"
                className={`shape-hunt-cell ${isLastWon ? 'last-won' : ''}`}
                onClick={() => handleCellTap(cell.index)}
                disabled={state.phase !== 'searching' || isRollingAnim}
                aria-label={`${colorInfo.en} ${cell.shape} ${cell.number}`}
              >
                <ShapeGlyph
                  shape={cell.shape}
                  fill={colorInfo.fill}
                  stroke={colorInfo.stroke}
                  number={cell.number}
                  size={state.cols >= 8 ? 44 : 54}
                />

                {pawnsHere.length > 0 && (
                  <div className="shape-hunt-cell-pawns">
                    {pawnsHere.map((p) => (
                      <span key={p.id} className="shape-hunt-pawn-badge" title={p.name}>
                        <PawnIcon color={p.color} size={state.cols >= 8 ? 16 : 20} />
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {sharedFreezeRemainingMs > 0 && (
          <div className="shape-hunt-freeze-overlay">
            <div className="shape-hunt-freeze-pill">
              {isAr
                ? `مربع خاطئ! تجميد ${(sharedFreezeRemainingMs / 1000).toFixed(1)} ث`
                : `Wrong tile! ${(sharedFreezeRemainingMs / 1000).toFixed(1)}s`}
            </div>
          </div>
        )}
      </section>

      {/* Local Shared Screen: Who Found It First? */}
      {state.phase === 'claiming_local' && (
        <div className="shape-hunt-modal-backdrop">
          <div className="shape-hunt-modal">
            <div className="shape-hunt-modal-header">
              <h3>{isAr ? 'أحسنت! من وجد الشكل أولاً؟' : 'Nice! Who spotted it first?'}</h3>
            </div>
            <p style={{ margin: 0, fontSize: '0.88rem', color: '#475569' }}>
              {isAr
                ? 'اضغط على اسم اللاعب ليحصل على العملة الذهبية ويتحرك بيدقه إلى المربع.'
                : 'Tap the player who found it first to award 1 gold coin and move their pawn.'}
            </p>
            <div className="shape-hunt-picker-grid">
              {state.players.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="shape-hunt-picker-btn"
                  style={{ borderColor: p.color }}
                  onClick={() => onAction({ type: 'claim_local_win', seatIndex: p.seatIndex })}
                >
                  <PawnIcon color={p.color} size={28} />
                  <span>{p.name}</span>
                  <span className="shape-hunt-coin-pill">
                    <Coins size={12} />
                    <span>{p.coins}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Match Finished Podium Modal */}
      {state.phase === 'finished' && (
        <div className="shape-hunt-modal-backdrop">
          <div className="shape-hunt-modal">
            <div className="shape-hunt-modal-header">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Trophy size={22} color="#d97706" />
                <span>{isAr ? 'نتائج المباراة' : 'Match Results'}</span>
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {[...state.players]
                .sort((a, b) => b.coins - a.coins)
                .map((p, rank) => {
                  const isWinner = state.winnerSeats.includes(p.seatIndex);
                  return (
                    <div
                      key={p.id}
                      className={`shape-hunt-player-card ${isWinner ? 'is-winner' : ''}`}
                      style={{ padding: '0.6rem 0.85rem' }}
                    >
                      <div className="shape-hunt-player-info">
                        <span style={{ fontWeight: 900, width: 22 }}>#{rank + 1}</span>
                        <PawnIcon color={p.color} size={24} />
                        <span className="shape-hunt-player-name">{p.name}</span>
                      </div>
                      <span className="shape-hunt-coin-pill">
                        <Coins size={14} />
                        <span>{p.coins}</span>
                      </span>
                    </div>
                  );
                })}
            </div>

            <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'flex-end' }}>
              <button type="button" className="shape-hunt-btn" onClick={onReturnToLobby}>
                {isAr ? 'العودة للوبي' : 'Return to Lobby'}
              </button>
              <button type="button" className="shape-hunt-btn primary" onClick={onPlayAgain}>
                {isAr ? 'جولة جديدة' : 'Play Again'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rules Modal */}
      {rulesOpen && (
        <div className="shape-hunt-modal-backdrop" onClick={() => setRulesOpen(false)}>
          <div className="shape-hunt-modal" onClick={(e) => e.stopPropagation()}>
            <div className="shape-hunt-modal-header">
              <h3>{isAr ? 'قواعد لعبة صيد الأشكال' : 'Shape Hunt Rules'}</h3>
              <button
                type="button"
                className="shape-hunt-btn"
                onClick={() => setRulesOpen(false)}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>
            <ul className="shape-hunt-rules-list">
              <li>
                {isAr
                  ? 'في كل جولة يُرمى النرد الثلاثي ليظهر: رقم (1–6)، وشكل هندسي، ولون.'
                  : 'Each round, 3 dice roll a Number (1–6), a Shape, and a Color.'}
              </li>
              <li>
                {isAr
                  ? 'ابحث في اللوحة عن المربع الذي يطابق النرد الثلاثي واضغط عليه قبل الآخرين.'
                  : 'Scan the grid for the exact matching tile and tap it before anyone else.'}
              </li>
              <li>
                {isAr
                  ? 'أول من يجد المربع الصحيح يتحرك بيدقه إليه ويحصل على عملة ذهبية واحدة.'
                  : 'First player to find the right tile moves their pawn there and earns 1 gold coin.'}
              </li>
              <li>
                {isAr
                  ? 'الضغط على مربع خاطئ يجمّد اللاعب لمدة 0.9 ثانية.'
                  : 'Tapping a wrong tile freezes you for 0.9 seconds.'}
              </li>
              <li>
                {isAr
                  ? 'تنتهي اللعبة عند إكمال جميع الجولات ويفوز صاحب أكبر رصيد من العملات الذهبية.'
                  : 'The game ends after all rounds are completed; the player with the most gold coins wins.'}
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
