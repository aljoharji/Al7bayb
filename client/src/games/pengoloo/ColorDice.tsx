import React from 'react';
import type { EggColor } from '@al7bayb/shared';
import { EGG_COLOR_META } from './PenguinTile';

interface ColorDiceProps {
  dice: [EggColor, EggColor] | null;
  rolling: boolean;
  canRoll: boolean;
  isAr: boolean;
  matchedColors?: EggColor[];
  onRoll: () => void;
}

export const ColorDice: React.FC<ColorDiceProps> = ({
  dice,
  rolling,
  canRoll,
  isAr,
  matchedColors = [],
  onRoll,
}) => {
  // Track which die index has been matched visually
  const used = [...matchedColors];
  const dieMatched = (dice ?? []).map((c) => {
    const idx = used.indexOf(c);
    if (idx !== -1) {
      used.splice(idx, 1);
      return true;
    }
    return false;
  });

  return (
    <div className="pg-dice-dock">
      <div className="pg-dice-pair">
        {[0, 1].map((idx) => {
          const color = dice?.[idx] ?? null;
          const meta = color ? EGG_COLOR_META[color] : null;
          const isHit = dieMatched[idx] ?? false;

          return (
            <div
              key={idx}
              className={[
                'pg-die',
                rolling ? 'pg-die--rolling' : '',
                meta ? 'pg-die--rolled' : 'pg-die--idle',
                isHit ? 'pg-die--hit' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={
                meta
                  ? ({
                      '--die-hex': meta.hex,
                      '--die-light': meta.light,
                      '--die-dark': meta.dark,
                    } as React.CSSProperties)
                  : undefined
              }
              aria-label={
                meta
                  ? isAr
                    ? `نرد ${idx + 1}: ${meta.ar}`
                    : `Die ${idx + 1}: ${meta.en}`
                  : isAr
                    ? `نرد ${idx + 1}: غير مرمي`
                    : `Die ${idx + 1}: not rolled`
              }
            >
              {meta ? (
                <>
                  <span className="pg-die-egg" />
                  <span className="pg-die-label">{isAr ? meta.ar : meta.en}</span>
                  {isHit && <span className="pg-die-check">✓</span>}
                </>
              ) : (
                <span className="pg-die-q">?</span>
              )}
            </div>
          );
        })}
      </div>

      {canRoll && (
        <button
          type="button"
          className="pg-roll-btn"
          onClick={onRoll}
          disabled={rolling}
        >
          <span className="pg-roll-icon" aria-hidden="true">🎲</span>
          <span>{isAr ? 'ارمِ النردين' : 'Roll Dice'}</span>
        </button>
      )}
    </div>
  );
};
