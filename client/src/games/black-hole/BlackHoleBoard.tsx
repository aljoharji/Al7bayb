import React from 'react';
import {
  PYRAMID_ROWS,
  getAdjacentCellIndices,
  getPlayerColorHex,
  type BlackHoleState,
} from '@al7bayb/shared';

interface BlackHoleBoardProps {
  state: BlackHoleState;
  canInteract: boolean;
  selectedValue: number | null;
  pendingCellIndex: number | null;
  onSelectCell: (cellIndex: number) => void;
}

export const BlackHoleBoard: React.FC<BlackHoleBoardProps> = ({
  state,
  canInteract,
  selectedValue,
  pendingCellIndex,
  onSelectCell,
}) => {
  const width = 460;
  const height = 410;
  const cellRadius = 27;
  const dx = 68;
  const dy = 59;
  const startY = 46;
  const centerX = width / 2;

  const getCoords = (row: number, col: number) => {
    const x = centerX + (col - row / 2) * dx;
    const y = startY + row * dy;
    return { x, y };
  };

  // Build unique adjacency edges for subtle pyramid mesh
  const edges: Array<[number, number]> = [];
  for (let i = 0; i < state.board.length; i++) {
    for (const n of getAdjacentCellIndices(i)) {
      if (n > i) edges.push([i, n]);
    }
  }

  const adjacentSet = new Set(state.adjacentCellIndices);

  return (
    <div className="bh-board-stage">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="bh-svg"
        role="img"
        aria-label="Black Hole Pyramid Board"
      >
        <defs>
          {/* Diagonal hatch pattern for the final Black Hole cell */}
          <pattern
            id="bh-hatch-pattern"
            width="8"
            height="8"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <rect width="8" height="8" fill="#18181b" fillOpacity="0.88" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="#f4f4f5" strokeWidth="2.2" strokeOpacity="0.7" />
          </pattern>
        </defs>

        {/* Subtle pyramid mesh lines */}
        {edges.map(([a, b]) => {
          const cellA = state.board[a];
          const cellB = state.board[b];
          const pA = getCoords(cellA.row, cellA.col);
          const pB = getCoords(cellB.row, cellB.col);

          const isBlackHoleEdge =
            state.phase === 'finished' &&
            state.blackHoleIndex !== null &&
            ((a === state.blackHoleIndex && adjacentSet.has(b)) ||
              (b === state.blackHoleIndex && adjacentSet.has(a)));

          const neighborCell = a === state.blackHoleIndex ? cellB : cellA;
          const neighborPlayer =
            neighborCell.ownerSeat !== null ? state.players[neighborCell.ownerSeat] : null;
          const edgeColor =
            isBlackHoleEdge && neighborPlayer
              ? getPlayerColorHex(neighborPlayer.color, neighborPlayer.seatIndex)
              : 'currentColor';

          return (
            <line
              key={`${a}-${b}`}
              x1={pA.x}
              y1={pA.y}
              x2={pB.x}
              y2={pB.y}
              stroke={edgeColor}
              strokeOpacity={isBlackHoleEdge ? 0.78 : 0.14}
              strokeWidth={isBlackHoleEdge ? 3.5 : 1.5}
              strokeDasharray={isBlackHoleEdge ? '5 4' : undefined}
            />
          );
        })}

        {/* 21 Pyramid Circles (Rows 0..5) */}
        {state.board.map((cell) => {
          const { x, y } = getCoords(cell.row, cell.col);
          const isBlackHole = state.phase === 'finished' && state.blackHoleIndex === cell.index;
          const isAdjacentToBlackHole =
            state.phase === 'finished' && adjacentSet.has(cell.index);
          const isPending = pendingCellIndex === cell.index;
          const isLastMove = state.lastMove?.cellIndex === cell.index;

          const owner = cell.ownerSeat !== null ? state.players[cell.ownerSeat] : null;
          const ownerHex = owner ? getPlayerColorHex(owner.color, owner.seatIndex) : null;
          const activePlayer = state.players[state.currentTurnSeat];
          const activeHex = activePlayer
            ? getPlayerColorHex(activePlayer.color, activePlayer.seatIndex)
            : '#2563EB';

          const isEmpty = cell.ownerSeat === null;
          const clickable = canInteract && isEmpty && selectedValue !== null;

          return (
            <g
              key={cell.index}
              className={`bh-cell-group ${clickable ? 'interactive' : ''}`}
              onClick={() => {
                if (clickable) onSelectCell(cell.index);
              }}
              role={clickable ? 'button' : undefined}
              tabIndex={clickable ? 0 : undefined}
              aria-label={`Row ${cell.row + 1} Column ${cell.col + 1}${
                cell.value !== null ? `, Number ${cell.value}` : isBlackHole ? ', Black Hole' : ', Empty'
              }`}
              onKeyDown={(e) => {
                if (clickable && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelectCell(cell.index);
                }
              }}
            >
              {/* Outer highlight ring for adjacent cells at end of game or last move */}
              {(isAdjacentToBlackHole || isPending) && (
                <circle
                  cx={x}
                  cy={y}
                  r={cellRadius + 5}
                  fill="none"
                  stroke={isPending ? activeHex : ownerHex ?? activeHex}
                  strokeWidth={2.5}
                  strokeOpacity={0.85}
                  strokeDasharray={isPending ? '4 3' : undefined}
                />
              )}

              {/* Main circle */}
              <circle
                cx={x}
                cy={y}
                r={cellRadius}
                className="bh-cell-circle"
                fill={
                  isBlackHole
                    ? 'url(#bh-hatch-pattern)'
                    : ownerHex
                      ? ownerHex
                      : isPending
                        ? activeHex
                        : 'var(--bg-elevated)'
                }
                fillOpacity={
                  isBlackHole ? 1 : ownerHex ? 0.16 : isPending ? 0.18 : 0.95
                }
                stroke={
                  isBlackHole
                    ? '#18181b'
                    : ownerHex
                      ? ownerHex
                      : isPending
                        ? activeHex
                        : 'var(--border-subtle)'
                }
                strokeWidth={isBlackHole ? 3 : ownerHex || isPending ? 2.6 : 1.8}
              />

              {/* Subtle dot for last move */}
              {isLastMove && state.phase === 'playing' && (
                <circle
                  cx={x}
                  cy={y - cellRadius + 6}
                  r={3}
                  fill={ownerHex ?? activeHex}
                />
              )}

              {/* Number text */}
              {cell.value !== null && (
                <text
                  x={x}
                  y={y + 1}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={ownerHex ?? 'var(--text-primary)'}
                  fontSize="21"
                  fontWeight="800"
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {cell.value}
                </text>
              )}

              {/* Pending preview number */}
              {isEmpty && isPending && selectedValue !== null && (
                <text
                  x={x}
                  y={y + 1}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={activeHex}
                  fontSize="20"
                  fontWeight="800"
                  fillOpacity="0.85"
                >
                  {selectedValue}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
