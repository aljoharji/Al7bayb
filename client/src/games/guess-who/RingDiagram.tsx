import React from 'react';
import { Crown, XCircle } from 'lucide-react';
import type { SanitizedGuessWhoPlayer } from '@al7bayb/shared';

interface RingDiagramProps {
  players: SanitizedGuessWhoPlayer[];
  currentTurnSeat: number;
  viewerSeatIndex: number;
  totalCards: number;
  isAr: boolean;
}

export const RingDiagram: React.FC<RingDiagramProps> = ({
  players,
  currentTurnSeat,
  viewerSeatIndex,
  totalCards,
  isAr,
}) => {
  const count = players.length;
  const size = 280;
  const cx = size / 2;
  const cy = size / 2;
  const radius = count === 2 ? 78 : 94;

  const nodePositions = players.map((_, idx) => {
    const angle = (idx / count) * Math.PI * 2 - Math.PI / 2;
    return {
      x: cx + radius * Math.cos(angle),
      y: cy + radius * Math.sin(angle),
    };
  });

  const viewerPlayer = players[viewerSeatIndex];

  return (
    <div className="gw-ring-card">
      <div className="gw-ring-header">
        <span className="gw-ring-title">
          {isAr ? 'مخطط دائرة التخمين' : 'Guessing Ring'}
        </span>
        {viewerPlayer && players[viewerPlayer.targetSeatIndex] && (
          <span
            className="gw-ring-target-pill"
            style={{ '--seat-color': players[viewerPlayer.targetSeatIndex].colorHex } as React.CSSProperties}
          >
            {isAr
              ? `تخمن: ${players[viewerPlayer.targetSeatIndex].name}`
              : `Target: ${players[viewerPlayer.targetSeatIndex].name}`}
          </span>
        )}
      </div>

      <div className="gw-ring-svg-wrap">
        <svg viewBox={`0 0 ${size} ${size}`} className="gw-ring-svg" aria-label={isAr ? 'مخطط دائرة التخمين' : 'Guessing ring diagram'}>
          <defs>
            {players.map((p) => (
              <marker
                key={`arrow-${p.seatIndex}`}
                id={`gw-arrow-${p.seatIndex}`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={p.colorHex} />
              </marker>
            ))}
          </defs>

          {/* Subtle ring track */}
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.12"
            strokeWidth="2"
            strokeDasharray="5 5"
          />

          {/* Directed guessing arrows */}
          {players.map((p, idx) => {
            const from = nodePositions[idx];
            const to = nodePositions[p.targetSeatIndex];
            if (!from || !to) return null;

            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const dist = Math.hypot(dx, dy) || 1;
            const ux = dx / dist;
            const uy = dy / dist;

            // Offset start/end outside node circles
            const nodeR = 28;
            const sx = from.x + ux * nodeR;
            const sy = from.y + uy * nodeR;
            const ex = to.x - ux * (nodeR + 6);
            const ey = to.y - uy * (nodeR + 6);

            // Slight curve for 2-player mode so both arrows are clearly visible
            const curveOffset = count === 2 ? 26 : 12;
            const nx = -uy;
            const ny = ux;
            const mx = (sx + ex) / 2 + nx * curveOffset;
            const my = (sy + ey) / 2 + ny * curveOffset;

            const isViewerArrow = idx === viewerSeatIndex;
            const isCurrentArrow = idx === currentTurnSeat;

            return (
              <path
                key={`edge-${p.id}`}
                d={`M ${sx} ${sy} Q ${mx} ${my} ${ex} ${ey}`}
                fill="none"
                stroke={p.colorHex}
                strokeWidth={isViewerArrow || isCurrentArrow ? 3.2 : 2}
                strokeOpacity={p.status === 'active' ? (isViewerArrow || isCurrentArrow ? 0.95 : 0.55) : 0.25}
                strokeDasharray={p.status === 'active' ? undefined : '4 4'}
                markerEnd={`url(#gw-arrow-${p.seatIndex})`}
              />
            );
          })}

          {/* Center label */}
          <g transform={`translate(${cx}, ${cy})`}>
            <circle r="30" fill="var(--bg-elevated, #1e293b)" stroke="var(--border-subtle, #334155)" strokeWidth="1.5" />
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="11"
              fontWeight="700"
              fill="currentColor"
              y="-6"
            >
              {count === 2 ? '1 vs 1' : `${count}P`}
            </text>
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="9"
              opacity="0.7"
              fill="currentColor"
              y="9"
            >
              {isAr ? 'دائرة التخمين' : 'Ring'}
            </text>
          </g>

          {/* Player nodes */}
          {players.map((p, idx) => {
            const pos = nodePositions[idx];
            const isTurn = idx === currentTurnSeat && p.status === 'active';
            const isViewer = idx === viewerSeatIndex;

            return (
              <g key={p.id} transform={`translate(${pos.x}, ${pos.y})`}>
                {isTurn && (
                  <circle
                    r="28"
                    fill="none"
                    stroke={p.colorHex}
                    strokeWidth="3"
                    strokeOpacity="0.45"
                    className="gw-ring-pulse"
                  />
                )}
                <circle
                  r="22"
                  fill={p.colorHex}
                  fillOpacity={p.status === 'eliminated' ? 0.35 : 0.92}
                  stroke={isViewer ? '#fff' : p.colorHex}
                  strokeWidth={isViewer ? 3 : 2}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="17"
                  y="-1"
                >
                  {p.avatar}
                </text>
                {/* Seat number badge */}
                <circle cx="16" cy="-16" r="9" fill="#0f172a" stroke="#fff" strokeWidth="1.5" />
                <text
                  x="16"
                  y="-15.5"
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="9"
                  fontWeight="800"
                  fill="#fff"
                >
                  {idx + 1}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Legend list with arrows and live remaining card counts */}
      <ul className="gw-ring-list">
        {players.map((p) => {
          const target = players[p.targetSeatIndex];
          const isTurn = p.seatIndex === currentTurnSeat && p.status === 'active';
          const isViewer = p.seatIndex === viewerSeatIndex;

          return (
            <li
              key={p.id}
              className={`gw-ring-row ${isTurn ? 'is-turn' : ''} ${isViewer ? 'is-viewer' : ''} ${p.status !== 'active' ? `status-${p.status}` : ''}`}
              style={{ '--seat-color': p.colorHex } as React.CSSProperties}
            >
              <span className="gw-ring-dot" />
              <span className="gw-ring-flow">
                <strong>{p.name}</strong>
                {isViewer && <em className="gw-you-tag">{isAr ? 'أنت' : 'You'}</em>}
                <span className="gw-arrow-sep">➔</span>
                <span className="gw-target-name">{target?.name ?? ''}</span>
              </span>
              <span className="gw-ring-meta">
                {p.status === 'won' ? (
                  <span className="gw-badge-won">
                    <Crown size={12} /> #{p.rank}
                  </span>
                ) : p.status === 'eliminated' ? (
                  <span className="gw-badge-out">
                    <XCircle size={12} /> {isAr ? 'خرج' : 'Out'}
                  </span>
                ) : (
                  <span className="gw-badge-cards">
                    {p.remainingCardCount}/{totalCards}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
