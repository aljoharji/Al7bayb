import React from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n';

interface PaperSoccerQuickGuideProps {
  open: boolean;
  onClose: () => void;
}

export const PaperSoccerQuickGuide: React.FC<PaperSoccerQuickGuideProps> = ({ open, onClose }) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }}>
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>
            {isAr ? 'قوانين كرة القدم بالخطوط' : 'Paper Soccer Rules'}
          </h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.65 }}>
            {isAr
              ? 'تبدأ الكرة من منتصف الملعب، وفي كل دور يسحب اللاعب خطاً مستقيماً إلى إحدى النقاط المجاورة في 8 اتجاهات.'
              : 'The ball starts at the center dot. On your turn, draw a straight line to any adjacent intersection in 8 directions.'}
          </p>

          <ul style={{ margin: 0, paddingInlineStart: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <li>
              {isAr
                ? 'الحركة الإضافية (الارتداد): إذا انتهى خطك على نقطة مستخدمة سابقاً، أو تقاطع قطرياً (X) مع خط مرسوم، أو لمس جدار الملعب الأسود (عند التفعيل)، تحصل على حركة إضافية فورية!'
                : 'Bonus Move (Bounce): Ending on a previously visited node, crossing an existing diagonal (X), or bouncing off the pitch wall (when enabled) grants an immediate extra move!'}
            </li>
            <li>
              {isAr
                ? 'القيود: لا يمكن إعادة رسم خط مرسوم مسبقاً، ولا يمكن السير بمحاذاة الجدار الأسود نفسه، ولا يُسمح بدخول مرماك.'
                : 'Restrictions: You cannot redraw an existing line, slide along the black pitch border, or move into your own goal.'}
            </li>
            <li>
              {isAr
                ? 'الفوز: تسجّل هدفاً فور وصولك إلى منتصف خط مرمى الخصم أو داخل صندوق مرماه، أو إذا حُوصِر الخصم بلا أي حركة متاحة.'
                : 'Winning: Score immediately by reaching your opponent’s goal line center or goal box, or if your opponent is trapped with zero legal moves.'}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
