import React, { useMemo, useState } from 'react';
import {
  getAvailableMoves,
  type GridPoint,
  type PaperSoccerState,
} from '@al7bayb/shared';

interface PaperSoccerBoardProps {
  state: PaperSoccerState;
  canInteract: boolean;
  showHints: boolean;
  isAr: boolean;
  onMove: (to: GridPoint) => void;
}

export const PaperSoccerBoard: React.FC<PaperSoccerBoardProps> = ({
  state,
  canInteract,
  showHints,
  isAr,
  onMove,
}) => {
  const [hoveredTarget, setHoveredTarget] = useState<GridPoint | null>(null);

  const cell = 36;
  const marginX = 2; // 2 grid squares margin on left/right
  const marginY = 2; // 2 grid squares margin on top/bottom (goals are 1 square deep inside this)

  const totalCols = state.cols + marginX * 2;
  const totalRows = state.rows + marginY * 2;
  const svgW = totalCols * cell;
  const svgH = totalRows * cell;

  const toPx = (gx: number, gy: number) => ({
    px: (gx + marginX) * cell,
    py: (gy + marginY) * cell,
  });

  const activePlayer = state.players[state.currentTurnSeat];
  const activeColor = activePlayer
    ? state.teamColors[activePlayer.teamIndex]
    : state.teamColors[0];

  const availableMoves = useMemo(() => {
    if (state.phase !== 'playing' || !activePlayer) return [];
    return getAvailableMoves(state, activePlayer.teamIndex);
  }, [state, activePlayer]);

  const cx = state.cols / 2;
  const cy = state.rows / 2;
  const goalLeft = cx - 1;
  const goalRight = cx + 1;

  // Pitch boundary path with open top & bottom goal pockets (matching the photo)
  const pitchPath = useMemo(() => {
    const tl = toPx(0, 0);
    const glt = toPx(goalLeft, 0);
    const gltBack = toPx(goalLeft, -1);
    const grtBack = toPx(goalRight, -1);
    const grt = toPx(goalRight, 0);
    const tr = toPx(state.cols, 0);
    const br = toPx(state.cols, state.rows);
    const grb = toPx(goalRight, state.rows);
    const grbBack = toPx(goalRight, state.rows + 1);
    const glbBack = toPx(goalLeft, state.rows + 1);
    const glb = toPx(goalLeft, state.rows);
    const bl = toPx(0, state.rows);

    return [
      `M ${tl.px} ${tl.py}`,
      `L ${glt.px} ${glt.py}`,
      `L ${gltBack.px} ${gltBack.py}`,
      `L ${grtBack.px} ${grtBack.py}`,
      `L ${grt.px} ${grt.py}`,
      `L ${tr.px} ${tr.py}`,
      `L ${br.px} ${br.py}`,
      `L ${grb.px} ${grb.py}`,
      `L ${grbBack.px} ${grbBack.py}`,
      `L ${glbBack.px} ${glbBack.py}`,
      `L ${glb.px} ${glb.py}`,
      `L ${bl.px} ${bl.py}`,
      'Z',
    ].join(' ');
  }, [state.cols, state.rows, goalLeft, goalRight]);

  const topGoalPx = toPx(goalLeft, -1);
  const bottomGoalPx = toPx(goalLeft, state.rows);
  const centerPx = toPx(cx, cy);
  const ballPx = toPx(state.ball.x, state.ball.y);

  const team0Color = state.teamColors[0];
  const team1Color = state.teamColors[1];

  return (
    <div className="ps-paper-stage">
      <svg
        className="ps-svg"
        viewBox={`0 0 ${svgW} ${svgH}`}
        role="img"
        aria-label={isAr ? 'ملعب كرة القدم بالخطوط' : 'Paper Soccer Pitch'}
      >
        {/* Crisp light graph paper sheet */}
        <rect x={0} y={0} width={svgW} height={svgH} fill="#fcfbf7" />

        {/* Full graph paper grid lines (extending into margins) */}
        <g stroke="#d5dde7" strokeWidth="1">
          {Array.from({ length: totalCols + 1 }, (_, i) => (
            <line
              key={`vg-${i}`}
              x1={i * cell}
              y1={0}
              x2={i * cell}
              y2={svgH}
            />
          ))}
          {Array.from({ length: totalRows + 1 }, (_, j) => (
            <line
              key={`hg-${j}`}
              x1={0}
              y1={j * cell}
              x2={svgW}
              y2={j * cell}
            />
          ))}
        </g>

        {/* Top Goal (Team 0's goal - attacked by Team 1) */}
        <rect
          x={topGoalPx.px}
          y={topGoalPx.py}
          width={cell * 2}
          height={cell}
          fill={team0Color}
          fillOpacity={0.28}
        />
        <rect
          x={topGoalPx.px}
          y={topGoalPx.py}
          width={cell * 2}
          height={10}
          fill={team0Color}
          fillOpacity={0.85}
        />

        {/* Bottom Goal (Team 1's goal - attacked by Team 0) */}
        <rect
          x={bottomGoalPx.px}
          y={bottomGoalPx.py}
          width={cell * 2}
          height={cell}
          fill={team1Color}
          fillOpacity={0.28}
        />
        <rect
          x={bottomGoalPx.px}
          y={bottomGoalPx.py + cell - 10}
          width={cell * 2}
          height={10}
          fill={team1Color}
          fillOpacity={0.85}
        />

        {/* Goal direction subtle labels in margins */}
        <text
          x={centerPx.px}
          y={topGoalPx.py - 12}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill={team0Color}
        >
          {isAr ? 'مرمى الفريق 1' : 'Team 1 Goal'}
        </text>
        <text
          x={centerPx.px}
          y={bottomGoalPx.py + cell + 20}
          textAnchor="middle"
          fontSize="11"
          fontWeight="700"
          fill={team1Color}
        >
          {isAr ? 'مرمى الفريق 2' : 'Team 2 Goal'}
        </text>

        {/* Thick Black Pitch Border */}
        <path
          d={pitchPath}
          fill="none"
          stroke="#111827"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Center Kickoff Dot */}
        <circle cx={centerPx.px} cy={centerPx.py} r={4.5} fill="#111827" />

        {/* Drawn Ink Segments */}
        <g strokeLinecap="round" strokeLinejoin="round">
          {state.segments.map((seg, idx) => {
            const p1 = toPx(seg.from.x, seg.from.y);
            const p2 = toPx(seg.to.x, seg.to.y);
            const isLatest = idx === state.segments.length - 1;
            const segColor = state.teamColors[seg.teamIndex] ?? '#111827';
            return (
              <g key={seg.key}>
                {isLatest && (
                  <line
                    x1={p1.px}
                    y1={p1.py}
                    x2={p2.px}
                    y2={p2.py}
                    stroke={segColor}
                    strokeWidth="7"
                    strokeOpacity="0.22"
                  />
                )}
                <line
                  x1={p1.px}
                  y1={p1.py}
                  x2={p2.px}
                  y2={p2.py}
                  stroke={segColor}
                  strokeWidth={isLatest ? '3.6' : '3'}
                />
              </g>
            );
          })}
        </g>

        {/* Hover preview line */}
        {canInteract && hoveredTarget && (
          <line
            x1={ballPx.px}
            y1={ballPx.py}
            x2={toPx(hoveredTarget.x, hoveredTarget.y).px}
            y2={toPx(hoveredTarget.x, hoveredTarget.y).py}
            stroke={activeColor}
            strokeWidth="2.8"
            strokeDasharray="5 4"
            strokeOpacity="0.7"
            strokeLinecap="round"
            pointerEvents="none"
          />
        )}

        {/* Legal Next Move Targets (with optional hint glow) */}
        {canInteract &&
          availableMoves.map((pt) => {
            const { px, py } = toPx(pt.x, pt.y);
            const isHovered = hoveredTarget?.x === pt.x && hoveredTarget?.y === pt.y;
            return (
              <g
                key={`hint-${pt.x}-${pt.y}`}
                className="ps-node-hit"
                onMouseEnter={() => setHoveredTarget(pt)}
                onMouseLeave={() => setHoveredTarget(null)}
                onClick={() => {
                  setHoveredTarget(null);
                  onMove(pt);
                }}
              >
                {/* Generous invisible hit area for touch/click */}
                <circle cx={px} cy={py} r={14} fill="transparent" />
                {(showHints || isHovered) && (
                  <circle
                    cx={px}
                    cy={py}
                    r={isHovered ? 7.5 : 5.5}
                    fill={activeColor}
                    fillOpacity={isHovered ? 0.36 : 0.18}
                    stroke={activeColor}
                    strokeWidth={isHovered ? 2 : 1.5}
                    strokeOpacity={isHovered ? 0.95 : 0.65}
                  />
                )}
              </g>
            );
          })}

        {/* Current Ball Position */}
        <g pointerEvents="none">
          {state.phase === 'playing' && (
            <circle
              className="ps-ball-ring"
              cx={ballPx.px}
              cy={ballPx.py}
              r={10}
              fill="none"
              stroke={activeColor}
              strokeWidth="2.5"
            />
          )}
          <circle
            cx={ballPx.px}
            cy={ballPx.py}
            r={6}
            fill={activeColor}
            stroke="#ffffff"
            strokeWidth="2"
          />
        </g>
      </svg>
    </div>
  );
};
