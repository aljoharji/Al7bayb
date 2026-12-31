import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Trophy, X } from 'lucide-react';
import { getPlayerColorHex, type DixitPlayerState } from '@al7bayb/shared';
import { useI18n } from '../../i18n';

interface DixitScoreTrackProps {
  players: DixitPlayerState[];
  targetScore: number;
  storytellerId: string;
}

export const BunnyTokenSvg: React.FC<{ color: string; size?: number; hopping?: boolean }> = ({
  color,
  size = 24,
  hopping = false,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    className={`dixit-bunny-svg ${hopping ? 'hopping' : ''}`}
    aria-hidden="true"
  >
    <ellipse cx="11" cy="8" rx="3" ry="7" fill={color} stroke="#fef3c7" strokeWidth="1.5" />
    <ellipse cx="21" cy="8" rx="3" ry="7" fill={color} stroke="#fef3c7" strokeWidth="1.5" />
    <circle cx="16" cy="19" r="9" fill={color} stroke="#fef3c7" strokeWidth="1.6" />
    <circle cx="13" cy="17.5" r="1.3" fill="#fff" />
    <circle cx="19" cy="17.5" r="1.3" fill="#fff" />
    <ellipse cx="16" cy="20.5" rx="1.6" ry="1.1" fill="#fde68a" />
  </svg>
);

export const DixitScoreTrack: React.FC<DixitScoreTrackProps> = ({
  players,
  targetScore,
  storytellerId,
}) => {
  const { lang } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [hoppingIds, setHoppingIds] = useState<Record<string, boolean>>({});
  const prevScoresRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const newlyHopping: Record<string, boolean> = {};
    let hasNew = false;
    for (const p of players) {
      const prev = prevScoresRef.current[p.id];
      if (prev !== undefined && p.score > prev) {
        newlyHopping[p.id] = true;
        hasNew = true;
      }
      prevScoresRef.current[p.id] = p.score;
    }
    if (hasNew) {
      setHoppingIds(newlyHopping);
      const timer = setTimeout(() => setHoppingIds({}), 1200);
      return () => clearTimeout(timer);
    }
  }, [players]);

  const openBoard = () => {
    dialogRef.current?.showModal();
  };

  const closeBoard = () => {
    dialogRef.current?.close();
  };

  const tiles = Array.from({ length: targetScore + 1 }, (_, i) => i);

  return (
    <section className="dixit-track-bar" aria-label={lang === 'ar' ? 'مسار النقاط' : 'Score Track'}>
      <div className="dixit-track-header">
        <div className="dixit-track-title">
          <Trophy size={16} />
          <span>{lang === 'ar' ? `مسار الحكاية (0 – ${targetScore})` : `Story Track (0 – ${targetScore})`}</span>
        </div>
        <button type="button" className="dixit-expand-board-btn" onClick={openBoard}>
          <Maximize2 size={14} />
          <span>{lang === 'ar' ? 'تكبير اللوحة' : 'Full Board'}</span>
        </button>
      </div>

      {/* Integrated compact linear track with bunny tokens */}
      <div className="dixit-linear-track" role="list">
        <div className="dixit-linear-rail" />
        <div className="dixit-linear-milestones">
          {[0, Math.round(targetScore * 0.25), Math.round(targetScore * 0.5), Math.round(targetScore * 0.75), targetScore].map(
            (m) => (
              <span
                key={m}
                className="dixit-milestone-dot"
                style={{ insetInlineStart: `${(m / targetScore) * 100}%` }}
              >
                <span className="dixit-milestone-num">{m}</span>
              </span>
            )
          )}
        </div>

        {/* Bunny tokens positioned smoothly along 0..targetScore */}
        <div className="dixit-bunnies-layer">
          {players.map((p, idx) => {
            const clamped = Math.min(targetScore, Math.max(0, p.score));
            const pct = (clamped / targetScore) * 100;
            const color = getPlayerColorHex(p.color, idx);
            // Slight vertical stagger if multiple players share the same score
            const sameScoreGroup = players.filter(
              (other) => Math.min(targetScore, other.score) === clamped
            );
            const posInGroup = sameScoreGroup.findIndex((o) => o.id === p.id);
            const offsetY = (posInGroup - (sameScoreGroup.length - 1) / 2) * 8;

            return (
              <div
                key={p.id}
                className={`dixit-bunny-marker ${p.id === storytellerId ? 'is-storyteller' : ''}`}
                style={{
                  insetInlineStart: `${pct}%`,
                  transform: `translate(-50%, ${offsetY}px)`,
                }}
                title={`${p.name}: ${p.score}`}
              >
                <BunnyTokenSvg color={color} size={26} hopping={Boolean(hoppingIds[p.id])} />
                <span className="dixit-bunny-score-pill" style={{ backgroundColor: color }}>
                  {p.score}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Player score chips */}
      <div className="dixit-players-strip">
        {players.map((p, idx) => {
          const color = getPlayerColorHex(p.color, idx);
          const isSt = p.id === storytellerId;
          return (
            <div
              key={p.id}
              className={`dixit-player-chip ${isSt ? 'storyteller' : ''}`}
              style={{ borderColor: color }}
            >
              <span className="dixit-player-dot" style={{ backgroundColor: color }} />
              <span className="dixit-player-avatar">{p.avatar}</span>
              <span className="dixit-player-name">{p.name}</span>
              {isSt && (
                <span className="dixit-st-badge">
                  {lang === 'ar' ? 'الراوي' : 'Storyteller'}
                </span>
              )}
              <strong className="dixit-player-pts">{p.score}</strong>
            </div>
          );
        })}
      </div>

      {/* Native <dialog> Full 0..30 Storybook Board */}
      <dialog
        ref={dialogRef}
        className="dixit-dialog dixit-board-dialog"
        aria-labelledby="dixit-board-title"
        closedby="any"
      >
        <div className="dixit-dialog-header">
          <h2 id="dixit-board-title">
            {lang === 'ar' ? `لوحة النقاط الكاملة (0 – ${targetScore})` : `Full Score Board (0 – ${targetScore})`}
          </h2>
          <button type="button" className="dixit-dialog-close" onClick={closeBoard} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="dixit-board-grid">
          {tiles.map((num) => {
            const onTile = players.filter((p) => Math.min(targetScore, p.score) === num);
            const isFinish = num === targetScore;
            const isStart = num === 0;
            return (
              <div
                key={num}
                className={`dixit-board-tile ${isStart ? 'start' : ''} ${isFinish ? 'finish' : ''} ${onTile.length > 0 ? 'occupied' : ''}`}
              >
                <span className="dixit-tile-num">
                  {isFinish ? `🏆 ${num}` : isStart ? `✨ ${num}` : num}
                </span>
                {onTile.length > 0 && (
                  <div className="dixit-tile-bunnies">
                    {onTile.map((p) => {
                      const pIdx = players.findIndex((x) => x.id === p.id);
                      const color = getPlayerColorHex(p.color, pIdx);
                      return (
                        <div key={p.id} className="dixit-tile-bunny-item" title={`${p.name} (${p.score})`}>
                          <BunnyTokenSvg color={color} size={22} />
                          <span>{p.name}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </dialog>
    </section>
  );
};
