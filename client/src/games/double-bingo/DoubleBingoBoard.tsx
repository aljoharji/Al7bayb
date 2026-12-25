import React from 'react';
import { EyeOff, Sparkles } from 'lucide-react';
import type { BingoLine } from '@al7bayb/shared';
import { useI18n } from '../../i18n';

interface DoubleBingoBoardProps {
  board: number[] | null;
  pickedNumbers: number[];
  completedLines: BingoLine[];
  winningLines: number;
  playerColor: string;
  playerName: string;
  lastPickedNumber: number | null;
  interactive: boolean;
  hidden?: boolean;
  compact?: boolean;
  onPickNumber?: (num: number) => void;
}

const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'];

function getLineCoords(line: BingoLine): { x1: number; y1: number; x2: number; y2: number } {
  const start = line.indices[0];
  const end = line.indices[4];
  const r1 = Math.floor(start / 5);
  const c1 = start % 5;
  const r2 = Math.floor(end / 5);
  const c2 = end % 5;
  // ViewBox is 0..500, each cell center is col * 100 + 50, row * 100 + 50
  return {
    x1: c1 * 100 + 50,
    y1: r1 * 100 + 50,
    x2: c2 * 100 + 50,
    y2: r2 * 100 + 50,
  };
}

export const DoubleBingoBoard: React.FC<DoubleBingoBoardProps> = ({
  board,
  pickedNumbers,
  completedLines,
  winningLines,
  playerColor,
  playerName,
  lastPickedNumber,
  interactive,
  hidden = false,
  compact = false,
  onPickNumber,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const pickedSet = new Set(pickedNumbers);
  const lineCellSet = new Set<number>();
  for (const line of completedLines) {
    for (const idx of line.indices) {
      lineCellSet.add(idx);
    }
  }

  return (
    <div
      className={`db-board-wrap ${compact ? 'compact' : ''}`}
      style={{ '--db-player-color': playerColor } as React.CSSProperties}
    >
      <div className="db-grid-container">
        {hidden || !board ? (
          <div className="db-hidden-board" aria-label={isAr ? 'لوحة مخفية' : 'Hidden board'}>
            <EyeOff size={32} />
            <span>{isAr ? `لوحة ${playerName} مخفية` : `${playerName}'s board is hidden`}</span>
          </div>
        ) : (
          <>
            <div className="db-grid" role="grid" aria-label={isAr ? `لوحة ${playerName}` : `${playerName}'s Bingo board`}>
              {board.map((num, idx) => {
                const isPicked = pickedSet.has(num);
                const isInLine = lineCellSet.has(idx);
                const isLast = lastPickedNumber === num;
                const canClick = interactive && !isPicked;

                return (
                  <button
                    key={`${idx}-${num}`}
                    type="button"
                    disabled={!canClick}
                    onClick={() => canClick && onPickNumber?.(num)}
                    className={[
                      'db-cell',
                      isPicked ? 'picked' : '',
                      isInLine ? 'in-line' : '',
                      isLast ? 'last-pick' : '',
                      canClick ? 'interactive' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-label={`${num}${isPicked ? (isAr ? ' مشطوب' : ' marked') : ''}`}
                  >
                    <span className="db-cell-num">{num}</span>
                    {isPicked && (
                      <span className="db-cell-x" aria-hidden="true">
                        <svg viewBox="0 0 36 36" className="db-x-svg">
                          <path d="M8 8L28 28M28 8L8 28" />
                        </svg>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {completedLines.length > 0 && (
              <svg
                className="db-lines-overlay"
                viewBox="0 0 500 500"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                {completedLines.map((line) => {
                  const { x1, y1, x2, y2 } = getLineCoords(line);
                  return (
                    <line
                      key={line.id}
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      className="db-completed-line"
                    />
                  );
                })}
              </svg>
            )}
          </>
        )}
      </div>

      {/* B-I-N-G-O Progress Bar */}
      <div className="db-bingo-bar" aria-label={isAr ? 'تقدم البينغو' : 'BINGO progress'}>
        <div className="db-bingo-letters">
          {BINGO_LETTERS.map((letter, idx) => {
            const lit = completedLines.length > idx;
            const isTarget = idx < winningLines;
            return (
              <span
                key={letter}
                className={[
                  'db-bingo-letter',
                  lit ? 'lit' : '',
                  isTarget ? 'target' : 'extra',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {letter}
              </span>
            );
          })}
        </div>
        <div className="db-bingo-counter">
          {completedLines.length >= 1 && <Sparkles size={14} />}
          <span>
            {completedLines.length} / {winningLines}
          </span>
        </div>
      </div>
    </div>
  );
};
