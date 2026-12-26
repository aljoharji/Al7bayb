import React from 'react';
import { X } from 'lucide-react';
import type { CockroachPokerRules } from '@al7bayb/shared';
import { useI18n } from '../../i18n';

interface CockroachPokerQuickGuideProps {
  rules: CockroachPokerRules;
  onClose: () => void;
}

export const CockroachPokerQuickGuide: React.FC<CockroachPokerQuickGuideProps> = ({ rules, onClose }) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card cp-guide-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>{isAr ? 'دليل بوكر الصراصير' : 'Cockroach Poker Guide'}</h3>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="cp-guide-body">
          <div className="cp-guide-rules-pills">
            <span className="cp-guide-pill">
              {isAr ? `حد الخسارة: ${rules.lossThreshold} متشابهة` : `Loss limit: ${rules.lossThreshold} matching`}
            </span>
            <span className="cp-guide-pill">
              {rules.twoPlayerDeckMode === 'remove_10'
                ? isAr ? 'الثنائي: استبعاد 10 بطاقات' : '2P: 10 cards removed'
                : isAr ? 'الثنائي: 64 بطاقة كاملة' : '2P: Full 64 cards'}
            </span>
            <span className="cp-guide-pill">
              {rules.winScoringMode === 'official_survivors'
                ? isAr ? 'الفوز: للجميع عدا الخاسر' : 'Win: All survivors'
                : isAr ? 'الفوز: الأقل بطاقات مكشوفة' : 'Win: Fewest exposed'}
            </span>
          </div>

          <div className="cp-guide-section">
            <h4>{isAr ? '1. الهدف' : '1. Goal'}</h4>
            <p>
              {isAr
                ? `تجنّب أن تجمع أمامك ${rules.lossThreshold} بطاقات مكشوفة من نفس الكائن المزعج، أو أن تنفد بطاقات يدك عند بدء دورك!`
                : `Avoid collecting ${rules.lossThreshold} face-up cards of the same critter, or running out of cards on your turn!`}
            </p>
          </div>

          <div className="cp-guide-section">
            <h4>{isAr ? '2. التمرير والادعاء' : '2. Pass & Claim'}</h4>
            <p>
              {isAr
                ? 'في دورك، اختر بطاقة من يدك ومرّرها مقلوبة لأي لاعب مع إعلان اسم كائن (صدقاً أو كذباً، مثلاً: «هذه بطاقة عنكبوت»).'
                : 'On your turn, pick a card from your hand and pass it face-down to any player while claiming a critter (truth or bluff).'}
            </p>
          </div>

          <div className="cp-guide-section">
            <h4>{isAr ? '3. خيارات المستلم' : '3. Receiver Options'}</h4>
            <ul>
              <li>
                <strong>{isAr ? 'أصدّقك / أكذّبك:' : 'Believe / Doubt:'}</strong>{' '}
                {isAr
                  ? 'إذا كان ردّك صحيحاً، توضع البطاقة مكشوفة أمام المرسل (ويبدأ الدور التالي). إذا أخطأت، توضع أمامك (وتبدأ أنت الدور التالي).'
                  : 'If right, the sender takes the card face-up and starts next. If wrong, you take it and start next.'}
              </li>
              <li>
                <strong>{isAr ? 'انظر ومرّر:' : 'Peek & Pass:'}</strong>{' '}
                {isAr
                  ? 'انظر سراً للبطاقة ثم مرّرها للاعب ثالث لم يرها في هذه السلسلة مع ادعاء جديد. آخر لاعب في السلسلة يُجبر على التصديق أو التكذيب.'
                  : 'Secretly peek at the card and pass it to a player who has not seen it yet with a new claim. The last player must Believe or Doubt.'}
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
