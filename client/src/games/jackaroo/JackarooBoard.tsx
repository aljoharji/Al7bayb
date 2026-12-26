import React, { useMemo } from 'react';
import {
  getBoardGeometry,
  type Card,
  type Marble,
  type Point2D,
  type SanitizedJackarooState,
  type Suit,
} from '@al7bayb/shared';

export interface TargetHighlight {
  key: string;
  zone: 'track' | 'safe';
  trackIndex?: number;
  ownerSeat?: number;
  safeIndex?: number;
  badge?: string;
  isCapture?: boolean;
  onSelect: () => void;
}

interface JackarooBoardProps {
  state: SanitizedJackarooState;
  viewerSeatIndex: number | null;
  rotateForViewer: boolean;
  selectableMarbleIds: Set<string>;
  selectedMarbleId: string | null;
  swapTargetMarbleIds: Set<string>;
  targets: TargetHighlight[];
  onClickMarble: (marble: Marble) => void;
}

const SEAT_COLORS = [
  'var(--marble-0)',
  'var(--marble-1)',
  'var(--marble-2)',
  'var(--marble-3)',
  'var(--marble-4)',
  'var(--marble-5)',
];

const SUIT_SYMBOLS: Record<Suit, string> = {
  spades: '♠',
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
};

function getRotationDeg(
  boardVariant: 'tri3' | 'square4' | 'pent5' | 'hex6',
  viewerBoardSlot: number | null
): number {
  if (viewerBoardSlot === null) return 0;
  // Slot 0 is at the bottom; clockwise slots rotate counter-clockwise to sit at bottom
  if (boardVariant === 'tri3') return -viewerBoardSlot * 120;
  if (boardVariant === 'square4') return -viewerBoardSlot * 90;
  if (boardVariant === 'pent5') return -viewerBoardSlot * 72;
  return -viewerBoardSlot * 60;
}

function regularPolygonPoints(sides: number, radius: number, offsetDeg: number): string {
  return Array.from({ length: sides }, (_, i) => {
    const rad = ((offsetDeg + (i * 360) / sides) * Math.PI) / 180;
    return `${500 + radius * Math.cos(rad)},${500 + radius * Math.sin(rad)}`;
  }).join(' ');
}

/** Smooth chamfered triangular wooden slab framing the 3-player Jackaroo petals */
function buildTriangularSlabPoints(): string {
  // 3 wide flat sides facing bottom (90°), top-left (210°), top-right (330°)
  // with chamfered corners at 30°, 150°, 270°
  const angles = [16, 44, 136, 164, 256, 284];
  const radius = 486;
  return angles
    .map((deg) => {
      const rad = (deg * Math.PI) / 180;
      return `${500 + radius * Math.cos(rad)},${500 + radius * Math.sin(rad)}`;
    })
    .join(' ');
}

function getMarblePoint(
  marble: Marble,
  state: SanitizedJackarooState
): Point2D {
  const geom = getBoardGeometry(state.boardVariant);
  const owner = state.players[marble.ownerSeat];
  const slot = owner?.boardSlot ?? 0;

  if (marble.zone === 'home') {
    return geom.homePoints[slot][marble.marbleIndex];
  }
  if (marble.zone === 'safe' && marble.safeIndex !== null) {
    return geom.safePoints[slot][marble.safeIndex];
  }
  if (marble.zone === 'track' && marble.trackIndex !== null) {
    return geom.trackPoints[marble.trackIndex];
  }
  return { x: 500, y: 500 };
}

export const JackarooBoard: React.FC<JackarooBoardProps> = ({
  state,
  viewerSeatIndex,
  rotateForViewer,
  selectableMarbleIds,
  selectedMarbleId,
  swapTargetMarbleIds,
  targets,
  onClickMarble,
}) => {
  const geom = useMemo(() => getBoardGeometry(state.boardVariant), [state.boardVariant]);

  const viewerBoardSlot =
    rotateForViewer && viewerSeatIndex !== null
      ? (state.players[viewerSeatIndex]?.boardSlot ?? 0)
      : null;
  const rotationDeg = getRotationDeg(state.boardVariant, viewerBoardSlot);

  const holeRadius =
    state.boardVariant === 'tri3'
      ? 13
      : state.boardVariant === 'square4'
        ? 12
        : state.boardVariant === 'pent5'
          ? 10.6
          : 9.6;
  const marbleRadius =
    state.boardVariant === 'tri3'
      ? 15.2
      : state.boardVariant === 'square4'
        ? 14.2
        : state.boardVariant === 'pent5'
          ? 12.4
          : 11.2;

  // Map boardSlot -> player (for 2p, slots 1 & 3 are unused)
  const slotToPlayer = useMemo(() => {
    const map = new Map<number, (typeof state.players)[number]>();
    for (const p of state.players) {
      map.set(p.boardSlot, p);
    }
    return map;
  }, [state.players]);

  const topDiscard: Card | null =
    state.discardPile.length > 0 ? state.discardPile[state.discardPile.length - 1] : null;
  const topDiscardRed = topDiscard && (topDiscard.suit === 'hearts' || topDiscard.suit === 'diamonds');

  const triSlabPoints = useMemo(() => buildTriangularSlabPoints(), []);
  const octagonPoints = useMemo(() => regularPolygonPoints(8, 476, 22.5), []);
  const pentSlabPoints = useMemo(() => regularPolygonPoints(10, 474, 18), []);

  const trackPathD = useMemo(() => {
    if (geom.trackPoints.length === 0) return '';
    const pts = geom.trackPoints;
    return (
      `M ${pts[0].x} ${pts[0].y} ` +
      pts
        .slice(1)
        .map((p) => `L ${p.x} ${p.y}`)
        .join(' ') +
      ' Z'
    );
  }, [geom.trackPoints]);

  const recentAffectedIds = useMemo(
    () => new Set(state.lastAction?.affectedMarbleIds ?? []),
    [state.lastAction]
  );
  const recentEatenIds = useMemo(
    () => new Set(state.lastAction?.eatenMarbleIds ?? []),
    [state.lastAction]
  );

  return (
    <svg
      id="jackaroo-board-svg"
      className="jackaroo-svg"
      viewBox="-115 -75 1230 1150"
      role="img"
      aria-label="Jackaroo Game Board"
    >
      <defs>
        <radialGradient id="boardWoodGrad" cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor="var(--board-wood)" />
          <stop offset="100%" stopColor="var(--board-wood-inner)" />
        </radialGradient>
        <radialGradient id="marbleShine" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.42)" />
          <stop offset="45%" stopColor="rgba(255,255,255,0.06)" />
          <stop offset="100%" stopColor="rgba(0,0,0,0.28)" />
        </radialGradient>
        <filter id="marbleShadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#000000" floodOpacity="0.38" />
        </filter>
        <filter id="turnGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#e5b869" floodOpacity="0.78" />
        </filter>
      </defs>

      <g transform={`rotate(${rotationDeg} 500 500)`}>
        {/* Outer Wooden Slab */}
        {state.boardVariant === 'tri3' ? (
          <polygon
            points={triSlabPoints}
            fill="url(#boardWoodGrad)"
            stroke="var(--border-strong)"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        ) : state.boardVariant === 'square4' ? (
          <polygon
            points={octagonPoints}
            fill="url(#boardWoodGrad)"
            stroke="var(--border-strong)"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        ) : state.boardVariant === 'pent5' ? (
          <polygon
            points={pentSlabPoints}
            fill="url(#boardWoodGrad)"
            stroke="var(--border-strong)"
            strokeWidth="4"
            strokeLinejoin="round"
          />
        ) : (
          <circle
            cx="500"
            cy="500"
            r="468"
            fill="url(#boardWoodGrad)"
            stroke="var(--border-strong)"
            strokeWidth="4"
          />
        )}

        {/* Subtle Inner Decorative Ring */}
        <circle
          cx="500"
          cy="500"
          r="372"
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
          opacity="0.4"
        />

        {/* Carved groove connecting outer track holes */}
        <path
          d={trackPathD}
          fill="none"
          stroke="var(--board-hole-stroke)"
          strokeWidth="3"
          opacity="0.45"
        />

        {/* Safe Zone Channels + Holes & Home Nests per active board slot */}
        {Array.from({ length: geom.slotCount }, (_, slot) => {
          const player = slotToPlayer.get(slot);
          const color = player ? SEAT_COLORS[player.seatIndex] : 'var(--border-subtle)';
          const entrance = geom.trackPoints[geom.safeEntranceIndices[slot]];
          const lane = geom.safePoints[slot];
          const nest = geom.homePoints[slot];
          const isActiveSlot = Boolean(player);

          return (
            <g key={`slot-${slot}`} opacity={isActiveSlot ? 1 : 0.25}>
              {/* Safe channel connecting entrance to safe[3] */}
              <line
                x1={entrance.x}
                y1={entrance.y}
                x2={lane[3].x}
                y2={lane[3].y}
                stroke={color}
                strokeWidth="3.5"
                strokeLinecap="round"
                opacity="0.38"
              />
              {/* 4 Safe Zone Holes */}
              {lane.map((pt, sIdx) => (
                <g key={`safe-${slot}-${sIdx}`}>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={holeRadius + 2.5}
                    fill={color}
                    opacity="0.2"
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={holeRadius}
                    fill="var(--board-hole)"
                    stroke={color}
                    strokeWidth="2.4"
                  />
                </g>
              ))}

              {/* 4 Home Nest Holes (2x2 diamond) */}
              {nest.map((pt, hIdx) => (
                <circle
                  key={`home-${slot}-${hIdx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={holeRadius}
                  fill="var(--board-hole)"
                  stroke={color}
                  strokeWidth="2"
                  strokeDasharray="3 2"
                  opacity="0.88"
                />
              ))}
            </g>
          );
        })}

        {/* Outer Track Holes + Green Starting Point Marker on each Base */}
        {geom.trackPoints.map((pt, idx) => {
          const baseSlot = geom.baseIndices.indexOf(idx);
          const basePlayer = baseSlot >= 0 ? slotToPlayer.get(baseSlot) : undefined;
          const isBase = Boolean(basePlayer);
          const safeSlot = geom.safeEntranceIndices.indexOf(idx);
          const safePlayer = safeSlot >= 0 ? slotToPlayer.get(safeSlot) : undefined;

          return (
            <g key={`track-${idx}`}>
              {isBase && basePlayer && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={holeRadius + 6}
                  fill="none"
                  stroke={SEAT_COLORS[basePlayer.seatIndex]}
                  strokeWidth="2.5"
                  opacity="0.85"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={holeRadius}
                fill={isBase && basePlayer ? '#3f8f61' : 'var(--board-hole)'}
                stroke={
                  isBase && basePlayer
                    ? '#52b77d'
                    : safePlayer
                      ? SEAT_COLORS[safePlayer.seatIndex]
                      : 'var(--board-hole-stroke)'
                }
                strokeWidth={isBase ? 2.8 : safePlayer ? 2 : 1.5}
              />
            </g>
          );
        })}

        {/* Center Discard Pile & Deck Info (counter-rotated so text stays upright!) */}
        <g transform={`translate(500 500) rotate(${-rotationDeg})`}>
          <circle
            cx="0"
            cy="0"
            r="96"
            fill="var(--bg-surface)"
            stroke="var(--border-strong)"
            strokeWidth="2.5"
            opacity="0.92"
          />

          {topDiscard ? (
            <g key={topDiscard.id} className="discard-card-anim" direction="ltr">
              <rect
                x="-34"
                y="-54"
                width="68"
                height="96"
                rx="10"
                fill="var(--card-paper)"
                stroke="var(--border-strong)"
                strokeWidth="1.5"
                filter="url(#marbleShadow)"
              />
              <text
                x="-24"
                y="-31"
                textAnchor="start"
                fontSize="19"
                fontWeight="700"
                fontFamily="var(--font-en)"
                fill={topDiscardRed ? 'var(--card-red)' : 'var(--card-ink)'}
              >
                {topDiscard.rank}
              </text>
              <text
                x="0"
                y="12"
                textAnchor="middle"
                fontSize="34"
                fill={topDiscardRed ? 'var(--card-red)' : 'var(--card-ink)'}
              >
                {SUIT_SYMBOLS[topDiscard.suit]}
              </text>
            </g>
          ) : (
            <text
              x="0"
              y="6"
              textAnchor="middle"
              fontSize="20"
              fontWeight="700"
              fill="var(--text-muted)"
            >
              ◈
            </text>
          )}

          <text
            x="0"
            y="68"
            textAnchor="middle"
            fontSize="15"
            fontWeight="600"
            fill="var(--text-secondary)"
            fontFamily="var(--font-en)"
          >
            {state.deckCount} 🃏
          </text>
        </g>

        {/* Player Edge Badges (active turn glows unmistakably!) */}
        {state.players.map((p) => {
          const anchor = geom.labelAnchors[p.boardSlot];
          const isTurn =
            state.phase !== 'finished' &&
            ((state.phase === 'exchange' && !p.hasSelectedExchange) ||
              (state.phase === 'playing' && state.currentTurnSeat === p.seatIndex) ||
              (state.phase === 'forced_burn' && state.forcedBurnTargetSeat === p.seatIndex));

          return (
            <g
              key={`label-${p.id}`}
              transform={`translate(${anchor.x} ${anchor.y}) rotate(${-rotationDeg})`}
            >
              {isTurn && (
                <rect
                  x="-72"
                  y="-22"
                  width="144"
                  height="42"
                  rx="21"
                  fill="none"
                  stroke="var(--accent)"
                  className="turn-halo-ring"
                  filter="url(#turnGlow)"
                />
              )}
              <rect
                x="-70"
                y="-20"
                width="140"
                height="38"
                rx="19"
                fill={isTurn ? 'var(--bg-elevated)' : 'var(--bg-surface)'}
                stroke={isTurn ? 'var(--accent)' : 'var(--border-strong)'}
                strokeWidth={isTurn ? 3 : 1.5}
                filter={isTurn ? 'url(#turnGlow)' : undefined}
                opacity={isTurn ? 1 : 0.9}
              />
              <circle
                cx="-54"
                cy="-1"
                r="5"
                fill={SEAT_COLORS[p.seatIndex]}
              />
              <text
                x="6"
                y="5"
                textAnchor="middle"
                fontSize="15"
                fontWeight="700"
                fill={isTurn ? 'var(--accent)' : 'var(--text-primary)'}
              >
                {p.avatar} {p.name.slice(0, 8)} ({p.handCount})
              </text>
            </g>
          );
        })}

        {/* Marbles Layer */}
        {state.marbles.map((marble) => {
          const pt = getMarblePoint(marble, state);
          const color = SEAT_COLORS[marble.ownerSeat];
          const isSelectable = selectableMarbleIds.has(marble.id);
          const isSwapTarget = swapTargetMarbleIds.has(marble.id);
          const isSelected = selectedMarbleId === marble.id;
          const clickable = isSelectable || isSwapTarget;
          const wasRecentlyMoved = recentAffectedIds.has(marble.id);
          const wasRecentlyEaten = recentEatenIds.has(marble.id);

          return (
            <g
              key={marble.id}
              id={`marble-${marble.id}`}
              className={`marble-group ${clickable ? 'clickable' : ''} ${
                isSelected ? 'selected' : ''
              }`}
              transform={`translate(${pt.x} ${pt.y})`}
              onClick={clickable ? () => onClickMarble(marble) : undefined}
            >
              {/* Action Ripple Animation on move/spawn/swap/eat */}
              {(wasRecentlyMoved || wasRecentlyEaten) && state.lastAction && (
                <circle
                  key={`${marble.id}_anim_${state.lastAction.timestamp}`}
                  cx="0"
                  cy="0"
                  r={marbleRadius + 3}
                  className={`action-ripple-ring ${wasRecentlyEaten ? 'capture' : ''}`}
                />
              )}

              {/* Selection / Available Halo */}
              {(isSelectable || isSwapTarget || isSelected) && (
                <circle
                  cx="0"
                  cy="0"
                  r={marbleRadius + 7}
                  fill="none"
                  stroke={isSwapTarget ? 'var(--danger)' : 'var(--accent)'}
                  strokeWidth={isSelected ? 4.5 : 3}
                  strokeDasharray={isSelected ? undefined : '5 4'}
                  opacity={isSelected ? 1 : 0.88}
                />
              )}

              {/* Tactile Matte Ceramic Marble */}
              <circle
                cx="0"
                cy="0"
                r={marbleRadius}
                fill={color}
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1.5"
                filter="url(#marbleShadow)"
              />
              <circle cx="0" cy="0" r={marbleRadius} fill="url(#marbleShine)" />

              {/* Protected Base Shield Dot */}
              {marble.protectedOnBase && (
                <circle
                  cx="0"
                  cy="0"
                  r="4.5"
                  fill="var(--card-paper)"
                  opacity="0.9"
                />
              )}
            </g>
          );
        })}

        {/* Highlighted Destination Holes Layer (above marbles so captures are effortlessly clickable!) */}
        {targets.map((target) => {
          let pt: Point2D;
          if (target.zone === 'safe' && target.ownerSeat !== undefined && target.safeIndex !== undefined) {
            const ownerSlot = state.players[target.ownerSeat]?.boardSlot ?? 0;
            pt = geom.safePoints[ownerSlot][target.safeIndex];
          } else if (target.trackIndex !== undefined) {
            pt = geom.trackPoints[target.trackIndex];
          } else {
            return null;
          }

          return (
            <g
              key={target.key}
              className="hole-target"
              transform={`translate(${pt.x} ${pt.y})`}
              onClick={target.onSelect}
            >
              <circle
                cx="0"
                cy="0"
                r={marbleRadius + 8}
                fill={target.isCapture ? 'var(--danger-soft)' : 'var(--accent-soft)'}
                stroke={target.isCapture ? 'var(--danger)' : 'var(--accent)'}
                strokeWidth="3.5"
              />
              {target.badge && (
                <g transform={`rotate(${-rotationDeg})`}>
                  <rect
                    x="-18"
                    y="-36"
                    width="36"
                    height="22"
                    rx="11"
                    fill={target.isCapture ? 'var(--danger)' : 'var(--accent)'}
                  />
                  <text
                    x="0"
                    y="-20"
                    textAnchor="middle"
                    fontSize="13"
                    fontWeight="700"
                    fontFamily="var(--font-en)"
                    fill="var(--accent-contrast)"
                  >
                    {target.badge}
                  </text>
                </g>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
};
