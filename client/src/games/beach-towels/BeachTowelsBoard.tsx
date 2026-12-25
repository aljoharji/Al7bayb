import React, { useMemo, useState } from 'react';
import {
  getTowelCells,
  isPlacementLegal,
  type BeachTowelsState,
  type TowelOrientation,
} from '@al7bayb/shared';
import { useI18n } from '../../i18n';

interface BeachTowelsBoardProps {
  state: BeachTowelsState;
  isMyTurn: boolean;
  activeColorHex: string;
  activeDirection: TowelOrientation | null;
  pendingAnchor: { row: number; col: number } | null;
  onSetPendingAnchor: (anchor: { row: number; col: number } | null) => void;
  onPlaceTowel: (row: number, col: number) => void;
}

function resolveSmartAnchor(
  board: (number | null)[],
  gridSize: number,
  row: number,
  col: number,
  orientation: TowelOrientation
): { row: number; col: number } | null {
  if (isPlacementLegal(board, gridSize, row, col, orientation)) {
    return { row, col };
  }
  if (orientation === 'vertical' && row > 0) {
    if (isPlacementLegal(board, gridSize, row - 1, col, orientation)) {
      return { row: row - 1, col };
    }
  }
  if (orientation === 'horizontal' && col > 0) {
    if (isPlacementLegal(board, gridSize, row, col - 1, orientation)) {
      return { row, col: col - 1 };
    }
  }
  return null;
}

export const BeachTowelsBoard: React.FC<BeachTowelsBoardProps> = ({
  state,
  isMyTurn,
  activeColorHex,
  activeDirection,
  pendingAnchor,
  onSetPendingAnchor,
  onPlaceTowel,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const [hoverAnchor, setHoverAnchor] = useState<{ row: number; col: number } | null>(null);

  const gridSize = state.rules.gridSize;

  const previewAnchor = pendingAnchor ?? hoverAnchor;
  const previewCells = useMemo(() => {
    if (!isMyTurn || !activeDirection || !previewAnchor) return null;
    return getTowelCells(previewAnchor.row, previewAnchor.col, gridSize, activeDirection);
  }, [isMyTurn, activeDirection, previewAnchor, gridSize]);

  const handleCellHover = (row: number, col: number) => {
    if (!isMyTurn || !activeDirection) {
      setHoverAnchor(null);
      return;
    }
    const resolved = resolveSmartAnchor(state.board, gridSize, row, col, activeDirection);
    setHoverAnchor(resolved);
  };

  const handleCellClick = (row: number, col: number) => {
    if (!isMyTurn || !activeDirection) return;

    // If user already has a pending anchor and taps either of its 2 cells -> confirm!
    if (state.rules.confirmPlacement && pendingAnchor) {
      const pendingCells = getTowelCells(
        pendingAnchor.row,
        pendingAnchor.col,
        gridSize,
        activeDirection
      );
      const clickedIdx = row * gridSize + col;
      if (pendingCells && (pendingCells[0] === clickedIdx || pendingCells[1] === clickedIdx)) {
        onPlaceTowel(pendingAnchor.row, pendingAnchor.col);
        onSetPendingAnchor(null);
        setHoverAnchor(null);
        return;
      }
    }

    const resolved = resolveSmartAnchor(state.board, gridSize, row, col, activeDirection);
    if (!resolved) return;

    if (state.rules.confirmPlacement) {
      onSetPendingAnchor(resolved);
    } else {
      onPlaceTowel(resolved.row, resolved.col);
      setHoverAnchor(null);
    }
  };

  const gridStyle = { '--bt-size': gridSize } as React.CSSProperties;

  return (
    <div className="bt-board-stage">
      <div
        className="bt-grid-frame"
        style={gridStyle}
        onMouseLeave={() => setHoverAnchor(null)}
        role="grid"
        aria-label={isAr ? 'لوحة مناشف الشاطئ' : 'Beach Towels Board'}
      >
        {/* Interactive cell layer */}
        <div className="bt-grid-cells">
          {Array.from({ length: gridSize * gridSize }, (_, idx) => {
            const r = Math.floor(idx / gridSize);
            const c = idx % gridSize;
            const isOccupied = state.board[idx] !== null;
            const canInteract = isMyTurn && !isOccupied && activeDirection !== null;
            const classes = [
              'bt-cell',
              c === gridSize - 1 ? 'last-col' : '',
              r === gridSize - 1 ? 'last-row' : '',
              canInteract ? 'interactive' : '',
            ]
              .filter(Boolean)
              .join(' ');

            return (
              <button
                key={idx}
                type="button"
                className={classes}
                disabled={!isMyTurn}
                onMouseEnter={() => handleCellHover(r, c)}
                onClick={() => handleCellClick(r, c)}
                aria-label={`${r + 1},${c + 1}`}
              />
            );
          })}
        </div>

        {/* Placed towels + preview layer */}
        <div className="bt-towels-layer">
          {state.towels.map((towel) => {
            const [c1] = towel.cells;
            const r = Math.floor(c1 / gridSize);
            const c = c1 % gridSize;
            const isLast = towel.id === state.lastTowelId;
            const towelStyle = {
              gridRow: towel.orientation === 'vertical' ? `${r + 1} / span 2` : `${r + 1}`,
              gridColumn: towel.orientation === 'horizontal' ? `${c + 1} / span 2` : `${c + 1}`,
              '--towel-color': towel.color ?? '#2563EB',
            } as React.CSSProperties;

            return (
              <div
                key={towel.id}
                className={`bt-towel ${isLast ? 'is-last' : ''}`}
                style={towelStyle}
              >
                {isLast && <span className="bt-towel-badge">★</span>}
              </div>
            );
          })}

          {previewCells && previewAnchor && activeDirection && (
            <div
              className={`bt-towel-preview ${pendingAnchor ? 'is-pending' : ''}`}
              style={
                {
                  gridRow:
                    activeDirection === 'vertical'
                      ? `${previewAnchor.row + 1} / span 2`
                      : `${previewAnchor.row + 1}`,
                  gridColumn:
                    activeDirection === 'horizontal'
                      ? `${previewAnchor.col + 1} / span 2`
                      : `${previewAnchor.col + 1}`,
                  '--preview-color': activeColorHex,
                } as React.CSSProperties
              }
            >
              {activeDirection === 'vertical' ? '↕' : '↔'}
            </div>
          )}
        </div>
      </div>

      {isMyTurn && state.rules.confirmPlacement && pendingAnchor && (
        <div className="bt-confirm-bar">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              onPlaceTowel(pendingAnchor.row, pendingAnchor.col);
              onSetPendingAnchor(null);
              setHoverAnchor(null);
            }}
          >
            {isAr ? 'تثبيت المنشفة ✓' : 'Confirm Towel ✓'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onSetPendingAnchor(null)}
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
        </div>
      )}
    </div>
  );
};
