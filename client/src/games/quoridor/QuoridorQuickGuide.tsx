import React from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n';

interface QuoridorQuickGuideProps {
  onClose: () => void;
}

export const QuoridorQuickGuide: React.FC<QuoridorQuickGuideProps> = ({ onClose }) => {
  const { lang, t } = useI18n();
  const isAr = lang === 'ar';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-panel" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 className="modal-title">
            {isAr ? 'قوانين لعبة الحواجز (Quoridor)' : 'Al-Hawajez (Quoridor) Rules'}
          </h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label={t.close}>
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, fontSize: '0.92rem', lineHeight: 1.65 }}>
          <div>
            <strong>{isAr ? '🎯 الهدف:' : '🎯 Objective:'}</strong>{' '}
            {isAr
              ? 'كن أول من يصل بجنديه إلى أي خانة في الضفة المقابلة للوحة (المحددة بشريط لونك).'
              : 'Be the first player to reach any square on the opposite edge of the board (marked with your color strip).'}
          </div>

          <div>
            <strong>{isAr ? '🕹️ في دورك اختر إجراءً واحداً فقط:' : '🕹️ On your turn, choose ONE action:'}</strong>
            <ul style={{ margin: '6px 0 0', paddingInlineStart: 20 }}>
              <li>
                {isAr
                  ? 'تحريك الجندي خطوة واحدة (فوق، تحت، يمين، يسار) نحو خانة غير محجوبة بجدار.'
                  : 'Move your pawn 1 step orthogonally (up, down, left, right) if not blocked by a wall.'}
              </li>
              <li>
                {isAr
                  ? 'أو وضع جدار (بطول خانتين) أفقي أو عمودي لإطالة طريق خصمك.'
                  : 'Or place a 2-cell wall (horizontal or vertical) to slow down opponents.'}
              </li>
            </ul>
          </div>

          <div>
            <strong>{isAr ? '🦘 القفز فوق الخصم:' : '🦘 Jumping Pawns:'}</strong>{' '}
            {isAr
              ? 'إذا وقفت بجانب جندي آخر مباشرة، يمكنك القفز فوقه للخانة التي خلفه. وإذا كان خلفه جدار أو حافة (ومفعّل القفز القطري)، يمكنك القفز قطرياً بجانبه!'
              : 'If you are face-to-face with another pawn, you may jump straight over them. If a wall or edge blocks the straight jump (and diagonal jump is enabled), you may jump diagonally beside them!'}
          </div>

          <div>
            <strong>{isAr ? '🚫 ممنوع الحبس الكامل:' : '🚫 No Complete Trapping:'}</strong>{' '}
            {isAr
              ? 'لا يُسمح أبداً بوضع جدار يغلق الطريق تماماً أمام أي لاعب — يجب ترك ممر مفتوح واحد على الأقل لكل لاعب نحو هدفه.'
              : 'You may never place a wall that completely blocks any player from reaching their goal edge — at least one path must always remain open.'}
          </div>
        </div>
      </div>
    </div>
  );
};
