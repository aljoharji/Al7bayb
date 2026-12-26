import React from 'react';
import type { RahtFeihaCardType } from '@al7bayb/shared';

interface CardArtworkProps {
  type: RahtFeihaCardType;
  size?: number;
}

const IMAGE_CARDS = new Set<RahtFeihaCardType>([
  'raht_feiha',
  'bisht',
  'nope',
  'see_future',
  'shuffle',
  'favor',
  'attack',
  'skip',
  'char_shai',
  'char_dallah',
  'char_shemagh',
  'char_kabsa',
]);

export const CardArtwork: React.FC<CardArtworkProps> = ({ type, size = 72 }) => {
  if (IMAGE_CARDS.has(type)) {
    return (
      <img
        src={`/cards/raht_feiha/${type}.jpg`}
        alt={type}
        width={size}
        height={size}
        draggable={false}
        style={{
          width: size,
          height: size,
          objectFit: 'contain',
          borderRadius: type === 'raht_feiha' ? 8 : 6,
          pointerEvents: 'none',
          userSelect: 'none',
        }}
      />
    );
  }

  // Fallback crisp character illustration for char_camel (Al-Muhayti)
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="34" fill="#F8FAFC" stroke="#334155" strokeWidth="2.2" />
      <circle cx="40" cy="36" r="15" fill="#FDBA74" stroke="#1E293B" strokeWidth="2.2" />
      <path d="M25 30C27 17 42 16 50 21C54 24 55 27 55 30" fill="#0F172A" />
      <rect x="28" y="31" width="10.5" height="6.5" rx="2" fill="#0F172A" />
      <rect x="41.5" y="31" width="10.5" height="6.5" rx="2" fill="#0F172A" />
      <path d="M38.5 33.5H41.5" stroke="#0F172A" strokeWidth="2" />
      <path d="M35 43C38 46 44 45 46 41" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M26 51H54L57 66H23L26 51Z" fill="#0F172A" stroke="#1E293B" strokeWidth="2" />
    </svg>
  );
};
