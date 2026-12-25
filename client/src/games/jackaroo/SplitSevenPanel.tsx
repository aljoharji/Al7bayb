import React, { useMemo, useState } from 'react';
import type { JackarooAction, SanitizedJackarooState } from '@al7bayb/shared';
import { useI18n } from '../../i18n';

interface SplitSevenPanelProps {
  state: SanitizedJackarooState;
  cardId: string;
  splitActions: Extract<JackarooAction, { type: 'split_seven' }>[];
  onConfirm: (action: Extract<JackarooAction, { type: 'split_seven' }>) => void;
  onCancel: () => void;
}

export const SplitSevenPanel: React.FC<SplitSevenPanelProps> = ({
  state,
  splitActions,
  onConfirm,
  onCancel,
}) => {
  const { t, lang } = useI18n();

  const firstMarbleIds = useMemo(
    () => Array.from(new Set(splitActions.map((a) => a.firstMarbleId))),
    [splitActions]
  );

  const [firstMarbleId, setFirstMarbleId] = useState<string>(firstMarbleIds[0] ?? '');

  const availableFirstSteps = useMemo(() => {
    const steps = splitActions
      .filter((a) => a.firstMarbleId === firstMarbleId)
      .map((a) => a.firstSteps);
    return Array.from(new Set(steps)).sort((a, b) => a - b);
  }, [splitActions, firstMarbleId]);

  const [firstSteps, setFirstSteps] = useState<number>(availableFirstSteps[0] ?? 1);

  const effectiveFirstSteps = availableFirstSteps.includes(firstSteps)
    ? firstSteps
    : (availableFirstSteps[0] ?? 1);

  const matchingSecondActions = useMemo(
    () =>
      splitActions.filter(
        (a) => a.firstMarbleId === firstMarbleId && a.firstSteps === effectiveFirstSteps
      ),
    [splitActions, firstMarbleId, effectiveFirstSteps]
  );

  const describeMarble = (marbleId: string) => {
    const m = state.marbles.find((x) => x.id === marbleId);
    if (!m) return marbleId;
    const owner = state.players[m.ownerSeat]?.name ?? '';
    const num = m.marbleIndex + 1;
    if (m.zone === 'safe') {
      return lang === 'ar'
        ? `حجر ${num} (${owner} · داخل الحماية ${(m.safeIndex ?? 0) + 1})`
        : `Marble ${num} (${owner} · Safe ${(m.safeIndex ?? 0) + 1})`;
    }
    return lang === 'ar'
      ? `حجر ${num} (${owner} · خانة ${(m.trackIndex ?? 0) + 1})`
      : `Marble ${num} (${owner} · Track ${(m.trackIndex ?? 0) + 1})`;
  };

  return (
    <div id="split-seven-panel" className="split-seven-panel">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong>{t.splitSevenBtn}</strong>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
          {t.cancelSelection}
        </button>
      </div>

      {/* Step 1: First marble & steps */}
      <div>
        <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
          {t.splitFirstMarble}
        </div>
        <div className="split-steps-row" style={{ marginBottom: 8 }}>
          {firstMarbleIds.map((mId) => (
            <button
              key={mId}
              type="button"
              className={`preset-chip ${firstMarbleId === mId ? 'active' : ''}`}
              onClick={() => setFirstMarbleId(mId)}
            >
              {describeMarble(mId)}
            </button>
          ))}
        </div>

        <div className="split-steps-row">
          {availableFirstSteps.map((s) => (
            <button
              key={s}
              type="button"
              className={`split-step-btn ${effectiveFirstSteps === s ? 'active' : ''}`}
              onClick={() => setFirstSteps(s)}
            >
              {s} + {7 - s}
            </button>
          ))}
        </div>
      </div>

      {/* Step 2: Second marble */}
      <div>
        <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginBottom: 6 }}>
          {t.splitSecondMarble} {7 - effectiveFirstSteps})
        </div>
        <div className="split-steps-row">
          {matchingSecondActions.map((act, idx) => {
            const extraSafe =
              act.firstEnterSafe || act.secondEnterSafe
                ? lang === 'ar'
                  ? ' · دخول حماية'
                  : ' · Enter Safe'
                : '';
            return (
              <button
                key={`${act.secondMarbleId}_${act.firstEnterSafe}_${act.secondEnterSafe}_${idx}`}
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onConfirm(act)}
              >
                {describeMarble(act.secondMarbleId)} (+{act.secondSteps}
                {extraSafe})
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
