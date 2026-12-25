import React, { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useI18n } from '../../i18n';

interface DoubleBingoQuickGuideProps {
  open: boolean;
  winningLines: number;
  onClose: () => void;
}

export const DoubleBingoQuickGuide: React.FC<DoubleBingoQuickGuideProps> = ({
  open,
  winningLines,
  onClose,
}) => {
  const { lang } = useI18n();
  const isAr = lang === 'ar';
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      className="db-guide-dialog"
      aria-labelledby="db-guide-title"
      onClose={onClose}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) onClose();
      }}
    >
      <div className="modal-card db-guide-card">
        <div className="modal-header">
          <h1 id="db-guide-title" style={{ fontSize: '1.15rem', margin: 0 }}>
            {isAr ? 'كيف تلعب تحدّي البينغو المزدوج؟' : 'How to Play Double Bingo'}
          </h1>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            autoFocus
          >
            <X size={18} />
          </button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '10px', lineHeight: 1.7 }}>
          {isAr ? (
            <>
              <p><strong>1. اللوحة السرية:</strong> يمتلك كل لاعب لوحة 5×5 تحتوي على الأرقام من <strong>1 إلى 25</strong> موزعة عشوائياً بشكل مختلف وسري.</p>
              <p><strong>2. إعادة التوزيع:</strong> قبل اختيارك لأول رقم، يمكنك الضغط على «إعادة توزيع الأرقام» لتغيير ترتيب لوحتك (واللاعب الثاني يوزّع لوحته قبل كشف رقم اللاعب الأول).</p>
              <p><strong>3. التناوب والشطب المشترك:</strong> عندما تختار رقماً في دورك، يُشطب بعلامة (X) في لوحتك <strong>وفي لوحة خصمك تلقائياً</strong> في نفس اللحظة، ولا يمكن تكرار أي رقم.</p>
              <p><strong>4. البينغو والفوز:</strong> كل خط مستقيم من 5 خانات مشطوبة (أفقياً، رأسياً، أو قطرياً) يُحسب «بينغو». أول لاعب يكمل <strong>{winningLines}</strong> {winningLines === 1 ? 'خط' : winningLines === 2 ? 'خطّين' : 'خطوط'} يفوز فوراً!</p>
              <p><strong>5. التعادل وكشف اللوحات:</strong> إذا أكمل اللاعبان الخطوط المطلوبة في نفس الضربة تُعلن النتيجة تعادلاً، وتُكشف اللوحتان معاً في شاشة النهاية.</p>
            </>
          ) : (
            <>
              <p><strong>1. Secret 5×5 Boards:</strong> Each player gets a private 5×5 grid of numbers <strong>1–25</strong> in a unique random order.</p>
              <p><strong>2. Reshuffle:</strong> Before your first pick, you can reshuffle your board. Player 2 can reshuffle before revealing Player 1&apos;s first pick.</p>
              <p><strong>3. Shared Marking:</strong> On your turn, tap any available number. It gets crossed out (X) on <strong>both boards simultaneously</strong> and cannot be picked again.</p>
              <p><strong>4. Winning:</strong> Every completed 5-cell line (row, column, or diagonal) scores a BINGO. First to complete <strong>{winningLines}</strong> line{winningLines === 1 ? '' : 's'} wins immediately!</p>
              <p><strong>5. Draw & Reveal:</strong> If both players reach the target on the same pick, it&apos;s a Draw. Both boards are revealed side-by-side at the end.</p>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
};
