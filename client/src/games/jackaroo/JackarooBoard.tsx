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

function getRotationDeg(boardVariant: 'square4' | 'pent5' | 'hex6', viewerBoardSlot: number | null): number {
  if (viewerBoardSlot === null) return 0;
  // Slot 0 is at the bottom; clockwise slots rotate counter-clockwise to sit at bottom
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
    state.boardVariant === 'square4' ? 12.5 : state.boardVariant === 'pent5' ? 10.8 : 9.8;
  const marbleRadius =
    state.boardVariant === 'square4' ? 14.8 : state.boardVariant === 'pent5' ? 12.6 : 11.4;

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

  // Authentic wooden slab polygons matching user reference images:
  // - square4: clipped-corner octagon (Image 2)
  // - pent5: rounded 10-sided pentagon slab
  // - hex6: circular slab (Image 1)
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
      </defs>

      <g transform={`rotate(${rotationDeg} 500 500)`}>
        {/* Outer Wooden Slab */}
        {state.boardVariant === 'square4' ? (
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
          r="392"
          fill="none"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
          opacity="0.45"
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
            <g direction="ltr">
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

        {/* Player Edge Badges (counter-rotated so names stay upright!) */}
        {state.players.map((p) => {
          const anchor = geom.labelAnchors[p.boardSlot];
          const isTurn =
            (state.phase === 'exchange' && !p.hasSelectedExchange) ||
            (state.phase === 'playing' && state.currentTurnSeat === p.seatIndex) ||
            (state.phase === 'forced_burn' && state.forcedBurnTargetSeat === p.seatIndex);

          return (
            <g
              key={`label-${p.id}`}
              transform={`translate(${anchor.x} ${anchor.y}) rotate(${-rotationDeg})`}
            >
              <rect
                x="-68"
                y="-19"
                width="136"
                height="36"
                rx="18"
                fill="var(--bg-surface)"
                stroke={isTurn ? 'var(--accent)' : SEAT_COLORS[p.seatIndex]}
                strokeWidth={isTurn ? 3 : 2}
                opacity="0.96"
              />
              <text
                x="0"
                y="5"
                textAnchor="middle"
                fontSize="15"
                fontWeight="700"
                fill="var(--text-primary)"
              >
                {p.avatar} {p.name.slice(0, 9)} ({p.handCount})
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
