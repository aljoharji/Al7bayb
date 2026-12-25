import React from 'react';
import { getPlayerColorHex, type KnightChaseState } from '@al7bayb/shared';

interface LegalMove {
  row: number;
  col: number;
  kind: 'empty' | 'capture' | 'teammate' | 'team_old';
}

interface KnightChaseBoardProps {
  state: KnightChaseState;
  legalMoves: LegalMove[];
  canInteract: boolean;
  showHints: boolean;
  onSelectCell: (row: number, col: number) => void;
}

export const KnightChaseBoard: React.FC<KnightChaseBoardProps> = ({
  state,
  legalMoves,
  canInteract,
  showHints,
  onSelectCell,
}) => {
  const { gridSize, showTrailNumbers } = state.rules;
  const legalMap = new Map<string, LegalMove>();
  for (const m of legalMoves) {
    legalMap.set(`${m.row},${m.col}`, m);
  }

  return (
    <div className="kc-board-wrap">
      <div
        className="kc-grid"
        style={{
          gridTemplateColumns: `repeat(${gridSize}, 1fr)`,
          gridTemplateRows: `repeat(${gridSize}, 1fr)`,
        }}
        role="grid"
        aria-label="Knight Chase Board"
      >
        {state.board.map((rowArr, r) =>
          rowArr.map((mark, c) => {
            const occupant = state.players.find(
              (p) => p.alive && p.row === r && p.col === c
            );
            const legal = canInteract ? legalMap.get(`${r},${c}`) : undefined;
            const isLastFrom =
              state.lastMove?.fromRow === r && state.lastMove?.fromCol === c;
            const isAlt = (r + c) % 2 === 1;

            const classes = [
              'kc-cell',
              isAlt ? 'alt' : '',
              isLastFrom ? 'last-from' : '',
              legal ? 'legal' : '',
              legal && showHints ? 'hint-visible' : '',
              legal?.kind === 'capture' ? 'capture' : '',
              legal?.kind === 'teammate' ? 'teammate' : '',
              legal?.kind === 'team_old' ? 'team-old' : '',
            ]
              .filter(Boolean)
              .join(' ');

            const markColor = mark
              ? getPlayerColorHex(mark.color, mark.seatIndex)
              : undefined;

            return (
              <button
                key={`${r}-${c}`}
                type="button"
                className={classes}
                disabled={!legal}
                onClick={() => {
                  if (legal) onSelectCell(r, c);
                }}
                aria-label={`Row ${r + 1} Col ${c + 1}`}
              >
                {/* Consumed X mark (shown when no alive knight is standing on top, or subtly behind) */}
                {mark && !occupant && (
                  <>
                    <svg
                      className="kc-x-mark"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        d="M5 5L19 19M19 5L5 19"
                        stroke={markColor}
                        strokeWidth="3.2"
                        strokeLinecap="round"
                      />
                    </svg>
                    {showTrailNumbers && mark.stepNumber > 0 && (
                      <span className="kc-step-badge" style={{ color: markColor }}>
                        {mark.stepNumber}
                      </span>
                    )}
                  </>
                )}

                {/* Active Knight Token */}
                {occupant && (
                  <div
                    className={`kc-knight-token ${
                      state.phase === 'playing' &&
                      occupant.seatIndex === state.currentTurnSeat
                        ? 'active'
                        : ''
                    }`}
                    style={{
                      background: getPlayerColorHex(
                        occupant.color,
                        occupant.seatIndex
                      ),
                    }}
                    title={occupant.name}
                  >
                    <span style={{ fontSize: gridSize >= 8 ? '1rem' : '1.2rem' }}>
                      ♞
                    </span>
                  </div>
                )}

                {/* Legal L-jump hint */}
                {legal && showHints && !occupant && (
                  <span className="kc-hint-dot" aria-hidden="true" />
                )}
                {legal && showHints && occupant && (
                  <span
                    className={`kc-hint-ring ${
                      legal.kind === 'teammate' ? 'teammate' : ''
                    }`}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
