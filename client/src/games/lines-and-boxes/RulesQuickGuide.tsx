import React from 'react';
import { X } from 'lucide-react';
import type { LinesAndBoxesRules } from '@al7bayb/shared';
import { useI18n } from '../../i18n';

interface RulesQuickGuideProps {
  rules: LinesAndBoxesRules;
  onClose: () => void;
}

export const RulesQuickGuide: React.FC<RulesQuickGuideProps> = ({ rules, onClose }) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card"
        style={{ maxWidth: 680 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3 className="modal-title">
            {isAr ? 'شرح وقوانين الخطوط والمربعات' : 'Lines & Boxes — How to Play'}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Visual Illustrated Cards */}
        <div className="lb-guide-cards">
          <div className="lb-guide-card">
            <svg width="96" height="76" viewBox="0 0 96 76" aria-hidden="true">
              <circle cx="20" cy="20" r="5" fill="var(--text-primary)" />
              <circle cx="76" cy="20" r="5" fill="var(--text-primary)" />
              <circle cx="20" cy="56" r="5" fill="var(--text-primary)" />
              <circle cx="76" cy="56" r="5" fill="var(--text-primary)" />
              <line x1="20" y1="20" x2="76" y2="20" stroke="#5d82a3" strokeWidth="6" strokeLinecap="round" />
              <line x1="20" y1="20" x2="20" y2="56" stroke="#c76d53" strokeWidth="6" strokeLinecap="round" />
            </svg>
            <strong>{isAr ? '1. وصّل بين نقطتين' : '1. Connect Two Dots'}</strong>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {isAr
                ? 'في دورك ارسم خطاً أفقياً أو عمودياً بين أي نقطتين متجاورتين.'
                : 'On your turn, draw one horizontal or vertical line between two adjacent dots.'}
            </span>
          </div>

          <div className="lb-guide-card">
            <svg width="96" height="76" viewBox="0 0 96 76" aria-hidden="true">
              <rect x="22" y="14" width="52" height="48" rx="8" fill="#5d82a3" fillOpacity="0.2" />
              <line x1="20" y1="12" x2="76" y2="12" stroke="#5d82a3" strokeWidth="5" strokeLinecap="round" />
              <line x1="20" y1="64" x2="76" y2="64" stroke="#c76d53" strokeWidth="5" strokeLinecap="round" />
              <line x1="20" y1="12" x2="20" y2="64" stroke="#5d82a3" strokeWidth="5" strokeLinecap="round" />
              <line x1="76" y1="12" x2="76" y2="64" stroke="#5d82a3" strokeWidth="5" strokeDasharray="5 4" strokeLinecap="round" />
              <circle cx="20" cy="12" r="4.5" fill="var(--text-primary)" />
              <circle cx="76" cy="12" r="4.5" fill="var(--text-primary)" />
              <circle cx="20" cy="64" r="4.5" fill="var(--text-primary)" />
              <circle cx="76" cy="64" r="4.5" fill="var(--text-primary)" />
              <text x="48" y="38" textAnchor="middle" dominantBaseline="central" fontSize="20">☕</text>
            </svg>
            <strong>{isAr ? '2. سكّر الضلع الرابع' : '2. Close the 4th Side'}</strong>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {isAr
                ? 'من يغلق المربع يحصل على نقطته ويظهر أفاتاره بداخله.'
                : 'Completing the 4th side claims the box with your avatar inside.'}
            </span>
          </div>

          <div className="lb-guide-card">
            <svg width="96" height="76" viewBox="0 0 96 76" aria-hidden="true">
              <rect x="12" y="16" width="32" height="32" rx="6" fill="#5d82a3" fillOpacity="0.22" stroke="#5d82a3" strokeWidth="3" />
              <rect x="52" y="16" width="32" height="32" rx="6" fill="#c76d53" fillOpacity="0.22" stroke="#c76d53" strokeWidth="3" />
              <text x="28" y="32" textAnchor="middle" dominantBaseline="central" fontSize="14" fontWeight="700" fill="var(--text-primary)">5</text>
              <text x="68" y="32" textAnchor="middle" dominantBaseline="central" fontSize="14" fontWeight="700" fill="var(--text-primary)">4</text>
              <text x="48" y="63" textAnchor="middle" fontSize="12" fontWeight="700" fill="var(--accent)">🏆</text>
            </svg>
            <strong>{isAr ? '3. الأكثر مربعات يفوز' : '3. Most Squares Wins'}</strong>
            <span style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              {isAr
                ? 'تنتهي اللعبة عند اكتمال كل المربعات، وعند التساوي يكون التعادل مشتركاً.'
                : 'Game ends when all squares are claimed; equal scores result in a shared tie.'}
            </span>
          </div>
        </div>

        {/* Active Room Rules Summary */}
        <div className="surface-elevated" style={{ padding: 14, marginTop: 16 }}>
          <strong style={{ display: 'block', marginBottom: 8 }}>
            {isAr ? 'قوانين الجلسة الحالية:' : 'Active Session Rules:'}
          </strong>
          <ul style={{ margin: 0, paddingInlineStart: 20, color: 'var(--text-secondary)', fontSize: '0.9rem', display: 'grid', gap: 4 }}>
            <li>
              {isAr
                ? `حجم اللوحة: ${rules.gridSize}×${rules.gridSize} مربعات (${rules.gridSize + 1}×${rules.gridSize + 1} نقاط)`
                : `Board size: ${rules.gridSize}×${rules.gridSize} boxes (${rules.gridSize + 1}×${rules.gridSize + 1} dots)`}
            </li>
            <li>
              {isAr
                ? `الدور الإضافي عند تسكير مربع: ${rules.extraTurnOnBox ? 'مفعّل' : 'غير مفعّل'}`
                : `Extra turn on closing a box: ${rules.extraTurnOnBox ? 'Enabled' : 'Disabled'}`}
            </li>
            <li>
              {isAr
                ? `مؤقت الدور: ${rules.turnTimerSeconds > 0 ? `${rules.turnTimerSeconds} ثانية (يرسم خط تلقائي عند الانتهاء)` : 'بدون مؤقت'}`
                : `Turn timer: ${rules.turnTimerSeconds > 0 ? `${rules.turnTimerSeconds}s (auto-draws a line on timeout)` : 'Off'}`}
            </li>
            <li>
              {isAr
                ? `التراجع (Undo): ${rules.allowUndo ? 'مسموح' : 'معطّل'}`
                : `Undo: ${rules.allowUndo ? 'Allowed' : 'Disabled'}`}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
