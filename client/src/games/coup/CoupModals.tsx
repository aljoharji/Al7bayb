import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { ALL_COUP_ROLES, ROLE_LABELS } from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { COUP_ROLE_META } from './CoupCard';

interface CoupRulesDialogProps {
  open: boolean;
  onClose: () => void;
}

export const CoupRulesDialog: React.FC<CoupRulesDialogProps> = ({ open, onClose }) => {
  const { lang } = useI18n();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="coup-dialog"
      aria-labelledby="coup-rules-title"
      onClose={onClose}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <h1 id="coup-rules-title" style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0 }}>
          {lang === 'ar' ? 'مرجع الشخصيات وقواعد كوب (Coup)' : 'Coup Characters & Rules'}
        </h1>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={onClose}
          aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
        >
          <X size={16} />
        </button>
      </div>

      <div style={{ marginTop: '0.85rem', fontSize: '0.88rem', lineHeight: 1.6, color: '#e5ddd2' }}>
        {lang === 'ar' ? (
          <ul style={{ paddingInlineStart: '1.2rem', margin: 0, display: 'grid', gap: '0.35rem' }}>
            <li><strong>البداية:</strong> يبدأ كل لاعب ببطاقتين سريتين (النفوذ) و2 عملات ذهبية.</li>
            <li><strong>الدخل (Income):</strong> أخذ عملة واحدة (آمنة) أو عملتين (يمكن للدوق منعهما).</li>
            <li><strong>الانقلاب (Coup):</strong> دفع 7 عملات لإجبار خصم على كشف بطاقة (إجباري عند 10 عملات أو أكثر).</li>
            <li><strong>الاعتراض ("كذاب!"):</strong> عند ادّعاء أي شخصية، يملك الخصوم مهلة للاعتراض. الصادق يبدّل بطاقته بالرزمة ويخسر المعترض بطاقة (وإذا كذّب الضحية القاتل وكان صادقاً يخسر كل بطاقتيه!). الكاذب يخسر بطاقة ويُلغى فعله.</li>
            <li><strong>الفوز:</strong> آخر لاعب تتبقى لديه بطاقة نفوذ واحدة على الأقل يفوز بالجولة.</li>
          </ul>
        ) : (
          <ul style={{ paddingInlineStart: '1.2rem', margin: 0, display: 'grid', gap: '0.35rem' }}>
            <li><strong>Setup:</strong> Each player starts with 2 hidden influence cards and 2 gold coins.</li>
            <li><strong>Income:</strong> Take 1 coin (safe) or 2 coins (can be blocked by Duke).</li>
            <li><strong>Coup:</strong> Pay 7 coins to force an opponent to lose a card (mandatory at 10+ coins).</li>
            <li><strong>Challenge ("Liar!"):</strong> Any character claim can be challenged. Honest claimants swap the card and the challenger loses 1 card (if the assassination target challenges and loses, they lose BOTH cards). Liars lose 1 card and their action fails.</li>
            <li><strong>Win:</strong> Last player with at least 1 unrevealed card wins.</li>
          </ul>
        )}
      </div>

      <h2 style={{ fontSize: '1rem', fontWeight: 800, marginTop: '1.1rem', marginBottom: '0.25rem' }}>
        {lang === 'ar' ? 'الشخصيات الست (18 بطاقة)' : 'The 6 Characters (18 Cards)'}
      </h2>

      <div className="coup-ref-grid">
        {ALL_COUP_ROLES.map((role) => {
          const meta = COUP_ROLE_META[role];
          return (
            <div key={role} className="coup-ref-card">
              <img
                src={`${import.meta.env.BASE_URL}assets/coup/${role}.png`}
                alt={ROLE_LABELS[role][lang]}
                className="coup-ref-thumb"
              />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.8rem' }}>
                <strong style={{ fontSize: '0.92rem', color: '#fde68a' }}>
                  {ROLE_LABELS[role][lang]}
                </strong>
                <span>{meta.action[lang]}</span>
                <span style={{ color: '#93c5fd', fontSize: '0.75rem' }}>
                  🛡️ {meta.block[lang]}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </dialog>
  );
};
