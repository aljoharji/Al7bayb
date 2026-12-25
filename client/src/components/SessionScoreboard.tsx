import React from 'react';
import { Trophy } from 'lucide-react';
import type { PlayerSessionStats } from '@al7bayb/shared';
import { useI18n } from '../i18n';

interface SessionScoreboardProps {
  stats: PlayerSessionStats[];
}

export const SessionScoreboard: React.FC<SessionScoreboardProps> = ({ stats }) => {
  const { t } = useI18n();
  const hasPlayed = stats.some((s) => s.gamesPlayed > 0);

  return (
    <div className="surface panel-card">
      <h3 className="panel-title">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          <Trophy size={17} style={{ color: 'var(--accent)' }} />
          <span>{t.tonightScoreboard}</span>
        </span>
      </h3>

      {!hasPlayed ? (
        <p style={{ margin: 0, fontSize: '0.86rem', color: 'var(--text-muted)' }}>
          {t.noGamesTonight}
        </p>
      ) : (
        <table className="score-table">
          <thead>
            <tr>
              <th>{t.colPlayer}</th>
              <th>{t.colWins}</th>
              <th>{t.colKills}</th>
              <th>{t.colBurns}</th>
            </tr>
          </thead>
          <tbody>
            {stats.map((row) => (
              <tr key={row.playerId}>
                <td>
                  <span style={{ marginInlineEnd: 6 }}>{row.avatar}</span>
                  <strong>{row.name}</strong>
                </td>
                <td style={{ color: 'var(--accent)', fontWeight: 700 }}>{row.wins}</td>
                <td>{row.kills}</td>
                <td>{row.burns}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};
