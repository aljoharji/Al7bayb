import React from 'react';
import { X } from 'lucide-react';
import { RAHT_FEIHA_CARD_META } from '@al7bayb/shared';
import { useI18n } from '../../i18n';
import { CardArtwork } from './CardArtwork';

interface RahtFeihaQuickGuideProps {
  onClose: () => void;
}

export const RahtFeihaQuickGuide: React.FC<RahtFeihaQuickGuideProps> = ({ onClose }) => {
  const { lang, loc } = useI18n();
  const cards = Object.values(RAHT_FEIHA_CARD_META);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="surface modal-card" style={{ maxWidth: 680, maxHeight: '85vh', overflowY: 'auto' }}>
        <div className="panel-title" style={{ marginBottom: 14 }}>
          <h3 style={{ margin: 0 }}>
            {lang === 'ar' ? 'دليل كروت وقوانين «رحت فيها»' : 'Raht Feiha Card & Rules Guide'}
          </h3>
          <button type="button" className="btn btn-ghost" onClick={onClose} style={{ padding: 6 }}>
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 14 }}>
          {lang === 'ar'
            ? 'في دورك: العب أي عدد تريده من كروت الأكشن أو الأطقم، ثم اسحب كرتاً من الرزمة لتنهي دورك. إذا سحبت «رحت فيها» بدون «بشت» تخرج فوراً!'
            : 'On your turn: play any number of action/combo cards, then draw a card to end your turn. Draw Raht Feiha without a Bisht and you are out!'}
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10 }}>
          {cards.map((meta) => (
            <div
              key={meta.type}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 12px',
                borderRadius: 12,
                background: meta.bgTint,
                border: `1px solid ${meta.accentColor}44`,
                color: '#1f2937',
              }}
            >
              <CardArtwork type={meta.type} size={46} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800, fontSize: '0.9rem', color: meta.accentColor }}>
                  {loc(meta.title)}
                </div>
                <div style={{ fontSize: '0.78rem', color: '#374151', lineHeight: 1.35 }}>
                  {loc(meta.description)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
