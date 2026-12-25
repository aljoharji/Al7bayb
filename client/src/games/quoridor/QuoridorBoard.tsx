import React, { useMemo, useState } from 'react';
import {
  canPlaceWall,
  getValidPawnMoves,
  type QuoridorState,
  type QuoridorWallOrientation,
} from '@al7bayb/shared';

export type QuoridorInputMode = 'move' | 'wall_H' | 'wall_V';

interface QuoridorBoardProps {
  state: QuoridorState;
  canInteract: boolean;
  inputMode: QuoridorInputMode;
  pendingAction:
    | { type: 'move_pawn'; row: number; col: number }
    | { type: 'place_wall'; row: number; col: number; orientation: QuoridorWallOrientation }
    | null;
  onSelectMove: (row: number, col: number) => void;
  onSelectWall: (row: number, col: number, orientation: QuoridorWallOrientation) => void;
}

function getWallStyle(
  gridSize: number,
  row: number,
  col: number,
  orientation: QuoridorWallOrientation,
  color: string
): React.CSSProperties {
  const n = gridSize;
  const cellExpr = `(100% - ${n - 1} * var(--q-gap)) / ${n}`;
  if (orientation === 'H') {
    return {
      left: `calc(${col} * (${cellExpr} + var(--q-gap)))`,
      top: `calc(${row + 1} * (${cellExpr}) + ${row} * var(--q-gap))`,
      width: `calc(2 * (${cellExpr}) + var(--q-gap))`,
      height: 'var(--q-gap)',
      ['--wall-color' as string]: color,
    };
  }
  return {
    left: `calc(${col + 1} * (${cellExpr}) + ${col} * var(--q-gap))`,
    top: `calc(${row} * (${cellExpr} + var(--q-gap)))`,
    width: 'var(--q-gap)',
    height: `calc(2 * (${cellExpr}) + var(--q-gap))`,
    ['--wall-color' as string]: color,
  };
}

export const QuoridorBoard: React.FC<QuoridorBoardProps> = ({
  state,
  canInteract,
  inputMode,
  pendingAction,
  onSelectMove,
  onSelectWall,
}) => {
  const [hoveredWall, setHoveredWall] = useState<{ row: number; col: number } | null>(null);

  const activePlayer = state.players[state.currentTurnSeat];
  const activeColor = activePlayer?.color ?? '#38bdf8';
  const N = state.gridSize;

  const validMoveSet = useMemo(() => {
    if (!canInteract || inputMode !== 'move') return new Set<string>();
    const moves = getValidPawnMoves(state, state.currentTurnSeat);
    return new Set(moves.map((m) => `${m.row},${m.col}`));
  }, [state, canInteract, inputMode]);

  const wallOrientation: QuoridorWallOrientation | null =
    inputMode === 'wall_H' ? 'H' : inputMode === 'wall_V' ? 'V' : null;

  const hoveredWallValid = useMemo(() => {
    if (!canInteract || !wallOrientation || !hoveredWall) return false;
    return canPlaceWall(
      state,
      state.currentTurnSeat,
      hoveredWall.row,
      hoveredWall.col,
      wallOrientation
    ).ok;
  }, [state, canInteract, wallOrientation, hoveredWall]);

  const cellExpr = `(100% - ${N - 1} * var(--q-gap)) / ${N}`;

  return (
    <div className="qr-board-wrap">
      <div className="qr-board-frame">
        {/* Goal Edge Indicators for each player */}
        {state.players.map((p) => (
          <div
            key={`goal-${p.seatIndex}`}
            className={`qr-goal-edge ${p.goalEdge}`}
            style={{
              background: p.color,
              boxShadow:
                p.seatIndex === state.currentTurnSeat
                  ? `0 0 10px ${p.color}`
                  : 'none',
            }}
          />
        ))}

        <div
          className="qr-grid-area"
          style={{ ['--q-n' as string]: N }}
          onMouseLeave={() => setHoveredWall(null)}
        >
          {/* N x N Raised Cells */}
          <div className="qr-cells-grid">
            {Array.from({ length: N * N }, (_, idx) => {
              const r = Math.floor(idx / N);
              const c = idx % N;
              const isValidMove = validMoveSet.has(`${r},${c}`);
              const isPendingMove =
                pendingAction?.type === 'move_pawn' &&
                pendingAction.row === r &&
                pendingAction.col === c;
              const pawn = state.players.find(
                (p) => !p.finished && p.row === r && p.col === c
              );

              return (
                <button
                  key={`${r}-${c}`}
                  id={`qr-cell-${r}-${c}`}
                  type="button"
                  disabled={!isValidMove}
                  className={`qr-cell ${isValidMove ? 'valid-move' : ''} ${
                    isPendingMove ? 'pending-move' : ''
                  }`}
                  style={
                    isValidMove
                      ? ({ ['--move-color' as string]: activeColor } as React.CSSProperties)
                      : undefined
                  }
                  onClick={() => {
                    if (isValidMove) onSelectMove(r, c);
                  }}
                >
                  {isValidMove && !pawn && <span className="qr-move-dot" />}
                  {pawn && (
                    <div
                      className={`qr-pawn ${
                        pawn.seatIndex === state.currentTurnSeat && state.phase === 'playing'
                          ? 'active-turn'
                          : ''
                      }`}
                      style={{ ['--pawn-color' as string]: pawn.color } as React.CSSProperties}
                      title={pawn.name}
                    >
                      <span className="qr-pawn-eye" />
                      <span className="qr-pawn-eye" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Placed Walls */}
          {state.walls.map((w, idx) => {
            const ownerColor = state.players[w.ownerSeat]?.color ?? '#38bdf8';
            return (
              <div
                key={`wall-${idx}-${w.row}-${w.col}-${w.orientation}`}
                className="qr-wall"
                style={getWallStyle(N, w.row, w.col, w.orientation, ownerColor)}
              />
            );
          })}

          {/* Pending Wall Preview (when confirmMoveOrWall is enabled) */}
          {pendingAction?.type === 'place_wall' && (
            <div
              className="qr-wall preview"
              style={getWallStyle(
                N,
                pendingAction.row,
                pendingAction.col,
                pendingAction.orientation,
                activeColor
              )}
            />
          )}

          {/* Hovered Wall Preview */}
          {canInteract && wallOrientation && hoveredWall && (
            <div
              className={`qr-wall ${hoveredWallValid ? 'preview' : 'invalid-preview'}`}
              style={getWallStyle(
                N,
                hoveredWall.row,
                hoveredWall.col,
                wallOrientation,
                activeColor
              )}
            />
          )}

          {/* Interactive Intersection Hotspots when in Wall Placement Mode */}
          {canInteract &&
            wallOrientation &&
            Array.from({ length: (N - 1) * (N - 1) }, (_, idx) => {
              const r = Math.floor(idx / (N - 1));
              const c = idx % (N - 1);
              return (
                <button
                  key={`hotspot-${r}-${c}`}
                  id={`qr-wall-spot-${r}-${c}`}
                  type="button"
                  className="qr-wall-hotspot"
                  aria-label={`Wall ${wallOrientation} at ${r},${c}`}
                  style={{
                    left: `calc(${c + 1} * (${cellExpr}) + ${c} * var(--q-gap) + var(--q-gap) / 2)`,
                    top: `calc(${r + 1} * (${cellExpr}) + ${r} * var(--q-gap) + var(--q-gap) / 2)`,
                    width: 'clamp(22px, 4.4vw, 32px)',
                    height: 'clamp(22px, 4.4vw, 32px)',
                    transform: 'translate(-50%, -50%)',
                  }}
                  onMouseEnter={() => setHoveredWall({ row: r, col: c })}
                  onFocus={() => setHoveredWall({ row: r, col: c })}
                  onClick={() => onSelectWall(r, c, wallOrientation)}
                />
              );
            })}
        </div>
      </div>
    </div>
  );
};
