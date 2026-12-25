import React from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n';

interface BlackHoleQuickGuideProps {
  open: boolean;
  onClose: () => void;
}

export const BlackHoleQuickGuide: React.FC<BlackHoleQuickGuideProps> = ({ open, onClose }) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h3>{isAr ? 'كيف تلعب الثقب الأسود؟' : 'How to Play Black Hole'}</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px', lineHeight: 1.7 }}>
          {isAr ? (
            <>
              <p><strong>1. اللوحة:</strong> هرم مكوّن من 21 دائرة فارغة في 6 صفوف.</p>
              <p><strong>2. الأرقام:</strong> يملك كل لاعب الأرقام من <strong>1 إلى 10</strong>، ويُوضع كل رقم مرة واحدة فقط.</p>
              <p><strong>3. اللعب:</strong> يتناوب اللاعبان على وضع رقم في أي خانة فارغة (بالترتيب من 1 إلى 10 في الوضع التسلسلي، أو باختيار حر حسب إعدادات القيم).</p>
              <p><strong>4. الثقب الأسود:</strong> بعد وضع جميع الأرقام الـ 20، تبقى دائرة واحدة فارغة تُظلّل بخطوط مائلة وتُسمّى «الثقب الأسود».</p>
              <p><strong>5. الفوز:</strong> يُجمع لكل لاعب أرقامه المجاورة مباشرة للثقب الأسود، ويفوز صاحب المجموع الأعلى (أو الأقل في الوضع المعكوس).</p>
            </>
          ) : (
            <>
              <p><strong>1. Board:</strong> A 6-row pyramid with 21 empty circles.</p>
              <p><strong>2. Numbers:</strong> Each player has numbers <strong>1 to 10</strong>, used once each.</p>
              <p><strong>3. Turns:</strong> Players alternate placing a number into any empty circle (1→10 in order, or Free Choice depending on room rules).</p>
              <p><strong>4. The Black Hole:</strong> After all 20 numbers are placed, 1 circle remains empty and becomes the hatched Black Hole.</p>
              <p><strong>5. Winning:</strong> Sum each player’s numbers directly adjacent to the Black Hole. Highest sum wins (or lowest if reversed in settings).</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
