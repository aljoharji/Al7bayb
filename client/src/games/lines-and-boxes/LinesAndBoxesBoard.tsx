import React from 'react';
import type { EdgeOrientation, LinesAndBoxesState } from '@al7bayb/shared';

interface PendingEdge {
  orientation: EdgeOrientation;
  row: number;
  col: number;
}

interface LinesAndBoxesBoardProps {
  state: LinesAndBoxesState;
  canInteract: boolean;
  pendingEdge: PendingEdge | null;
  onSelectEdge: (orientation: EdgeOrientation, row: number, col: number) => void;
}

export const SEAT_COLORS = [
  '#5d82a3', // Slate Blue (matches photo blue)
  '#c76d53', // Terracotta / Warm Orange (matches photo orange)
  '#5f8d74', // Calm Sage
  '#c99c4a', // Warm Ochre
];

export function getColorForSeat(state: LinesAndBoxesState, seatIndex: number): string {
  if (state.teamCount > 0) {
    const teamIdx = state.players[seatIndex]?.teamIndex ?? seatIndex;
    return SEAT_COLORS[teamIdx % SEAT_COLORS.length];
  }
  return SEAT_COLORS[seatIndex % SEAT_COLORS.length];
}

export const LinesAndBoxesBoard: React.FC<LinesAndBoxesBoardProps> = ({
  state,
  canInteract,
  pendingEdge,
  onSelectEdge,
}) => {
  const n = state.gridSize;
  const padding = 36;
  const cellSize = n <= 3 ? 96 : n === 4 ? 82 : n === 5 ? 70 : 60;
  const boardSize = padding * 2 + n * cellSize;
  const dotRadius = n <= 4 ? 7.5 : 6;
  const lineWidth = n <= 4 ? 8 : 6.5;

  const activeColor = getColorForSeat(state, state.currentTurnSeat);

  return (
    <div className="lb-board-stage">
      <svg
        viewBox={`0 0 ${boardSize} ${boardSize}`}
        className="lb-svg"
        role="img"
        aria-label="Lines and Boxes Board"
      >
        {/* Claimed Boxes */}
        {Array.from({ length: n * n }, (_, idx) => {
          const r = Math.floor(idx / n);
          const c = idx % n;
          const ownerSeat = state.boxes[idx];
          if (ownerSeat === null) return null;

          const x = padding + c * cellSize;
          const y = padding + r * cellSize;
          const color = getColorForSeat(state, ownerSeat);
          const owner = state.players[ownerSeat];
          const isJustClaimed = state.lastMove?.boxesClaimed.includes(idx);

          return (
            <g key={`box_${r}_${c}`} className={isJustClaimed ? 'lb-box-pop' : undefined}>
              <rect
                x={x + 4}
                y={y + 4}
                width={cellSize - 8}
                height={cellSize - 8}
                rx={10}
                fill={color}
                fillOpacity={0.18}
              />
              <text
                x={x + cellSize / 2}
                y={y + cellSize / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={cellSize * 0.42}
                fill="var(--text-primary)"
              >
                {owner?.avatar || owner?.name?.charAt(0) || '★'}
              </text>
            </g>
          );
        })}

        {/* Horizontal Edges */}
        {Array.from({ length: (n + 1) * n }, (_, idx) => {
          const r = Math.floor(idx / n);
          const c = idx % n;
          const ownerSeat = state.hEdges[idx];
          const x1 = padding + c * cellSize;
          const x2 = x1 + cellSize;
          const y = padding + r * cellSize;
          const isDrawn = ownerSeat !== null;
          const isPending =
            pendingEdge?.orientation === 'h' && pendingEdge.row === r && pendingEdge.col === c;
          const isLast =
            state.lastMove?.orientation === 'h' &&
            state.lastMove.row === r &&
            state.lastMove.col === c;

          const stroke = isDrawn
            ? getColorForSeat(state, ownerSeat!)
            : isPending
              ? activeColor
              : undefined;

          return (
            <g
              key={`h_${r}_${c}`}
              className={`lb-edge-hit ${!canInteract || isDrawn ? 'disabled' : ''}`}
              onClick={() => {
                if (canInteract && !isDrawn) onSelectEdge('h', r, c);
              }}
            >
              {/* Faint guide line for undrawn edges */}
              {!isDrawn && !isPending && (
                <line
                  x1={x1 + dotRadius + 2}
                  y1={y}
                  x2={x2 - dotRadius - 2}
                  y2={y}
                  stroke="var(--border-subtle)"
                  strokeWidth={2}
                  strokeDasharray="4 6"
                  strokeLinecap="round"
                  opacity={0.5}
                />
              )}

              {/* Hover ghost */}
              {canInteract && !isDrawn && !isPending && (
                <line
                  className="lb-edge-ghost"
                  x1={x1}
                  y1={y}
                  x2={x2}
                  y2={y}
                  stroke={activeColor}
                  strokeWidth={lineWidth}
                  strokeLinecap="round"
                />
              )}

              {/* Drawn or pending line */}
              {(isDrawn || isPending) && (
                <line
                  x1={x1}
                  y1={y}
                  x2={x2}
                  y2={y}
                  stroke={stroke}
                  strokeWidth={isLast ? lineWidth + 1.5 : lineWidth}
                  strokeDasharray={isPending ? '7 6' : undefined}
                  strokeLinecap="round"
                />
              )}

              {/* Wide invisible hit target */}
              <line
                x1={x1}
                y1={y}
                x2={x2}
                y2={y}
                stroke="transparent"
                strokeWidth={28}
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {/* Vertical Edges */}
        {Array.from({ length: n * (n + 1) }, (_, idx) => {
          const r = Math.floor(idx / (n + 1));
          const c = idx % (n + 1);
          const ownerSeat = state.vEdges[idx];
          const x = padding + c * cellSize;
          const y1 = padding + r * cellSize;
          const y2 = y1 + cellSize;
          const isDrawn = ownerSeat !== null;
          const isPending =
            pendingEdge?.orientation === 'v' && pendingEdge.row === r && pendingEdge.col === c;
          const isLast =
            state.lastMove?.orientation === 'v' &&
            state.lastMove.row === r &&
            state.lastMove.col === c;

          const stroke = isDrawn
            ? getColorForSeat(state, ownerSeat!)
            : isPending
              ? activeColor
              : undefined;

          return (
            <g
              key={`v_${r}_${c}`}
              className={`lb-edge-hit ${!canInteract || isDrawn ? 'disabled' : ''}`}
              onClick={() => {
                if (canInteract && !isDrawn) onSelectEdge('v', r, c);
              }}
            >
              {!isDrawn && !isPending && (
                <line
                  x1={x}
                  y1={y1 + dotRadius + 2}
                  x2={x}
                  y2={y2 - dotRadius - 2}
                  stroke="var(--border-subtle)"
                  strokeWidth={2}
                  strokeDasharray="4 6"
                  strokeLinecap="round"
                  opacity={0.5}
                />
              )}

              {canInteract && !isDrawn && !isPending && (
                <line
                  className="lb-edge-ghost"
                  x1={x}
                  y1={y1}
                  x2={x}
                  y2={y2}
                  stroke={activeColor}
                  strokeWidth={lineWidth}
                  strokeLinecap="round"
                />
              )}

              {(isDrawn || isPending) && (
                <line
                  x1={x}
                  y1={y1}
                  x2={x}
                  y2={y2}
                  stroke={stroke}
                  strokeWidth={isLast ? lineWidth + 1.5 : lineWidth}
                  strokeDasharray={isPending ? '7 6' : undefined}
                  strokeLinecap="round"
                />
              )}

              <line
                x1={x}
                y1={y1}
                x2={x}
                y2={y2}
                stroke="transparent"
                strokeWidth={28}
                strokeLinecap="round"
              />
            </g>
          );
        })}

        {/* Dots */}
        {Array.from({ length: (n + 1) * (n + 1) }, (_, idx) => {
          const r = Math.floor(idx / (n + 1));
          const c = idx % (n + 1);
          const cx = padding + c * cellSize;
          const cy = padding + r * cellSize;
          return (
            <circle
              key={`dot_${r}_${c}`}
              cx={cx}
              cy={cy}
              r={dotRadius}
              fill="var(--text-primary)"
              stroke="var(--board-wood)"
              strokeWidth={2}
            />
          );
        })}
      </svg>
    </div>
  );
};
