import React from 'react';
import { X } from 'lucide-react';
import type { UnoRules } from '@al7bayb/shared';
import { useI18n } from '../../i18n';

interface UnoRulesQuickGuideProps {
  rules: UnoRules;
  onClose: () => void;
}

export const UnoRulesQuickGuide: React.FC<UnoRulesQuickGuideProps> = ({ rules, onClose }) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  const stackingLabel =
    rules.stacking === 'none'
      ? isAr
        ? 'بدون تكديس'
        : 'No stacking'
      : rules.stacking === 'matching'
      ? isAr
        ? 'تكديس متطابق (+2 على +2، +4 على +4)'
        : 'Matching (+2 on +2, +4 on +4)'
      : isAr
      ? 'تكديس كامل (+4 ينلعب فوق +2)'
      : 'Full (+4 also stacks on +2)';

  const drawLabel =
    rules.drawMode === 'single'
      ? isAr
        ? 'ورقة واحدة في الدور'
        : 'Single card per turn'
      : isAr
      ? 'اسحب حتى تلاقي ورقة صالحة'
      : 'Draw until playable';

  const winLabel =
    rules.winMode === 'single_round'
      ? isAr
        ? 'جولة واحدة سريعة'
        : 'Single quick round'
      : rules.winMode === 'points_200'
      ? isAr
        ? 'نظام النقاط (200 نقطة)'
        : 'Points match (to 200)'
      : isAr
      ? 'نظام النقاط (500 نقطة)'
      : 'Points match (to 500)';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="surface modal-card uno-guide-modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>{isAr ? 'دليل قوانين الأونو' : 'UNO Rules Guide'}</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="uno-guide-section">
          <h4>{isAr ? 'أساسيات اللعب' : 'Core Basics'}</h4>
          <ul>
            <li>
              {isAr
                ? 'العب ورقة تطابق اللون أو الرقم أو الرمز مع الورقة المكشوفة في الوسط.'
                : 'Play a card matching the active color, number, or symbol of the top discard card.'}
            </li>
            <li>
              {isAr
                ? 'بطاقة المنع (⊘) تتخطى اللاعب التالي، والعكس (⇄) يعكس الاتجاه (وفي اللعب 1 ضد 1 يعمل كمنع).'
                : 'Skip (⊘) skips the next player; Reverse (⇄) flips direction (acts as Skip in 2-player).'}
            </li>
            <li>
              {isAr
                ? 'بطاقات تغيير اللون (Wild) و (+4) تسمح لك باختيار اللون الجديد في أي وقت.'
                : 'Wild and Wild +4 let you choose the new active color.'}
            </li>
          </ul>
        </div>

        <div className="uno-guide-section">
          <h4>{isAr ? 'قوانين هذه الجلسة' : 'Active Room Rules'}</h4>
          <div className="uno-guide-grid">
            <div className="uno-guide-pill">
              <span>{isAr ? 'التكديس' : 'Stacking'}:</span> <strong>{stackingLabel}</strong>
            </div>
            <div className="uno-guide-pill">
              <span>{isAr ? 'السحب' : 'Draw'}:</span> <strong>{drawLabel}</strong>
            </div>
            <div className="uno-guide-pill">
              <span>{isAr ? 'قانون 7 و 0' : '7-0 Rule'}:</span>{' '}
              <strong>{rules.sevenZero ? (isAr ? 'مفعّل' : 'Enabled') : isAr ? 'معطّل' : 'Off'}</strong>
            </div>
            <div className="uno-guide-pill">
              <span>{isAr ? 'قطع الدور (Jump-In)' : 'Jump-In'}:</span>{' '}
              <strong>{rules.jumpIn ? (isAr ? 'مفعّل' : 'Enabled') : isAr ? 'معطّل' : 'Off'}</strong>
            </div>
            <div className="uno-guide-pill">
              <span>{isAr ? 'زر أونو وعقوبة +2' : 'UNO! Call'}:</span>{' '}
              <strong>{rules.unoCallPenalty ? (isAr ? 'مفعّل' : 'Enabled') : isAr ? 'معطّل' : 'Off'}</strong>
            </div>
            <div className="uno-guide-pill">
              <span>{isAr ? 'تحدي +4' : 'Wild +4 Challenge'}:</span>{' '}
              <strong>{rules.wildFourChallenge ? (isAr ? 'مفعّل' : 'Enabled') : isAr ? 'معطّل' : 'Off'}</strong>
            </div>
            <div className="uno-guide-pill">
              <span>{isAr ? 'نظام الفوز' : 'Win Mode'}:</span> <strong>{winLabel}</strong>
            </div>
            <div className="uno-guide-pill">
              <span>{isAr ? 'المؤقت' : 'Turn Timer'}:</span>{' '}
              <strong>
                {rules.turnTimerSeconds > 0
                  ? `${rules.turnTimerSeconds}${isAr ? ' ث' : 's'}`
                  : isAr
                  ? 'بدون'
                  : 'Off'}
              </strong>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
