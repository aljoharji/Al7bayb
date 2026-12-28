import React from 'react';
import { ROLE_LABELS, type CoupRole } from '@al7bayb/shared';
import { useI18n } from '../../i18n';

export const COUP_ROLE_META: Record<
  CoupRole,
  {
    color: string;
    action: { ar: string; en: string };
    block: { ar: string; en: string };
  }
> = {
  duke: {
    color: '#be185d',
    action: { ar: 'أخذ 3 عملات (ضريبة)', en: 'Take 3 coins (Tax)' },
    block: { ar: 'يمنع أخذ عملتين (الدخل المزدوج)', en: 'Blocks 2-coin Income' },
  },
  assassin: {
    color: '#334155',
    action: { ar: 'دفع 3 عملات لاغتيال بطاقة خصم', en: 'Pay 3 coins to assassinate a rival card' },
    block: { ar: 'لا يمنع أحداً', en: 'No block' },
  },
  captain: {
    color: '#1d4ed8',
    action: { ar: 'سرقة عملتين من خصم', en: 'Steal 2 coins from a rival' },
    block: { ar: 'يمنع السرقة عنه', en: 'Blocks stealing' },
  },
  ambassador: {
    color: '#65a30d',
    action: { ar: 'سحب بطاقتين وتبديل أوراقك مع الرزمة', en: 'Draw 2 cards & exchange with deck' },
    block: { ar: 'يمنع السرقة عنها', en: 'Blocks stealing' },
  },
  contessa: {
    color: '#dc2626',
    action: { ar: 'لا تملك إجراءً هجومياً', en: 'No active attack' },
    block: { ar: 'تمنع الاغتيال عنها', en: 'Blocks assassination' },
  },
  inquisitor: {
    color: '#ca8a04',
    action: {
      ar: 'تبديل ورقة مع الرزمة أو فحص ورقة خصم وإجباره على تبديلها',
      en: 'Swap 1 card with deck OR examine rival card & force swap',
    },
    block: { ar: 'يمنع السرقة عنه', en: 'Blocks stealing' },
  },
};

interface CoupCardViewProps {
  role: CoupRole | 'hidden';
  revealed?: boolean;
  size?: 'sm' | 'lg';
  selectable?: boolean;
  selected?: boolean;
  onClick?: () => void;
}

export const CoupCardView: React.FC<CoupCardViewProps> = ({
  role,
  revealed = false,
  size = 'lg',
  selectable = false,
  selected = false,
  onClick,
}) => {
  const { lang } = useI18n();

  const className = [
    'coup-card',
    size === 'sm' ? 'coup-card--sm' : 'coup-card--lg',
    revealed ? 'is-revealed' : '',
    selectable ? 'is-selectable' : '',
    selected ? 'is-selected' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (role === 'hidden') {
    return (
      <div
        className={className}
        onClick={selectable ? onClick : undefined}
        role={selectable ? 'button' : undefined}
        tabIndex={selectable ? 0 : undefined}
      >
        <div className="coup-card-back">COUP</div>
      </div>
    );
  }

  const label = ROLE_LABELS[role]?.[lang] ?? role;

  return (
    <div
      className={className}
      onClick={selectable ? onClick : undefined}
      role={selectable ? 'button' : undefined}
      tabIndex={selectable ? 0 : undefined}
      title={`${label} — ${COUP_ROLE_META[role].action[lang]}`}
    >
      <img
        src={`${import.meta.env.BASE_URL}assets/coup/${role}.png`}
        alt={label}
        className="coup-card-img"
        loading="lazy"
      />
      {revealed && (
        <span className="coup-card-lost-badge">
          {lang === 'ar' ? 'مكشوفة' : 'Lost'}
        </span>
      )}
      <div className="coup-card-label">{label}</div>
    </div>
  );
};
