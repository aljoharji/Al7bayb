import React from 'react';
import { X } from 'lucide-react';
import type { JackarooRules } from '@al7bayb/shared';
import { useI18n } from '../../i18n';

interface RulesQuickGuideProps {
  rules: JackarooRules;
  onClose: () => void;
}

export const RulesQuickGuide: React.FC<RulesQuickGuideProps> = ({ rules, onClose }) => {
  const { t, lang } = useI18n();
  const isAr = lang === 'ar';

  const items = [
    {
      rank: 'A',
      text: isAr
        ? 'إخراج حجر من البيت للقاعدة، أو تحريك 1، أو تحريك 11 خطوة.'
        : 'Bring a marble out to Base, or move 1, or move 11 steps.',
    },
    {
      rank: 'K',
      text: isAr
        ? rules.burningKing
          ? 'إخراج حجر للقاعدة، أو 13 خطوة (شايب حراق: يأكل كل غير محمي في طريقه).'
          : 'إخراج حجر للقاعدة، أو 13 خطوة (يأكل عند الوقوف فقط).'
        : rules.burningKing
          ? 'Bring marble out to Base, or 13 steps (Burning King: eats all unprotected in path).'
          : 'Bring marble out to Base, or 13 steps (captures on landing only).',
    },
    {
      rank: 'Q',
      text: isAr ? 'تحريك 12 خطوة للأمام فقط.' : 'Move 12 steps forward only.',
    },
    {
      rank: 'J',
      text: isAr
        ? 'تبديل فقط — تبدّل حجرك مع أي حجر غير محمي على المسار الخارجي.'
        : 'Swap only — swap your track marble with any other unprotected track marble.',
    },
    {
      rank: '10',
      text: isAr
        ? rules.tenBurnsNext
          ? 'تحريك 10 خطوات، أو إجبار اللاعب التالي على حرق ورقة وتفويت دوره.'
          : 'تحريك 10 خطوات للأمام.'
        : rules.tenBurnsNext
          ? 'Move 10 steps, or force the next player to burn a card and lose their turn.'
          : 'Move 10 steps forward.',
    },
    {
      rank: '7',
      text: isAr
        ? `تحريك 7 بحجر واحد أو تقسيمها على حجرين (${rules.sevenEatsPath ? 'تأكل في الطريق' : 'تأكل عند الوقوف فقط'}).`
        : `Move 7 with one marble or split across two (${rules.sevenEatsPath ? 'eats along path' : 'landing only'}).`,
    },
    {
      rank: '5',
      text: isAr
        ? rules.fiveMovesAnyMarble
          ? 'تحريك أي حجر غير محمي على اللوحة 5 خطوات للأمام (حتى حجر الخصم).'
          : 'تحريك أحد أحجارك 5 خطوات للأمام.'
        : rules.fiveMovesAnyMarble
          ? 'Move any unprotected marble on the track 5 steps forward (even opponents).'
          : 'Move one of your marbles 5 steps forward.',
    },
    {
      rank: '4',
      text: isAr
        ? rules.allowFourShortcut
          ? 'رجوع 4 خطوات للخلف فقط (اختصار الـ 4 مفعّل لدخول الحماية بعدها).'
          : 'رجوع 4 خطوات للخلف فقط (بدون اختصار — لازم تلف اللوحة كاملة).'
        : rules.allowFourShortcut
          ? 'Move 4 steps backwards only (4-shortcut enabled to enter Safe Zone next).'
          : 'Move 4 steps backwards only (no shortcut — full lap required).',
    },
    {
      rank: '2-9',
      text: isAr ? 'الأرقام 2، 3، 6، 8، 9 تمشي بنفس قيمتها للأمام.' : 'Cards 2, 3, 6, 8, 9 move forward by face value.',
    },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">{t.rulesGuide}</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label={t.close}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map((item) => (
            <div
              key={item.rank}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-canvas)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <span
                style={{
                  minWidth: 38,
                  textAlign: 'center',
                  fontFamily: 'var(--font-en)',
                  fontWeight: 700,
                  color: 'var(--accent)',
                  background: 'var(--accent-soft)',
                  padding: '3px 8px',
                  borderRadius: 8,
                }}
              >
                {item.rank}
              </span>
              <span style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                {item.text}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
