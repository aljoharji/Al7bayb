import React from 'react';
import type { RahtFeihaCardType } from '@al7bayb/shared';

interface CardArtworkProps {
  type: RahtFeihaCardType;
  size?: number;
}

export const CardArtwork: React.FC<CardArtworkProps> = ({ type, size = 64 }) => {
  switch (type) {
    case 'raht_feiha':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <path
            d="M40 4L48 19L64 11L59 27L76 31L63 43L75 56L57 57L60 74L44 64L34 77L31 60L14 66L20 49L4 44L17 34L8 19L25 22L28 6L40 4Z"
            fill="#EF4444"
            stroke="#7F1D1D"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="40" cy="42" r="18" fill="#FEE2E2" stroke="#991B1B" strokeWidth="2.2" />
          {/* Panicking character */}
          <path d="M29 31L36 34M51 31L44 34" stroke="#7F1D1D" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="34" cy="39" r="4" fill="#FFF" stroke="#111827" strokeWidth="1.5" />
          <circle cx="46" cy="39" r="4" fill="#FFF" stroke="#111827" strokeWidth="1.5" />
          <circle cx="34" cy="39" r="1.6" fill="#111827" />
          <circle cx="46" cy="39" r="1.6" fill="#111827" />
          <ellipse cx="40" cy="50" rx="5" ry="6" fill="#7F1D1D" />
          <path d="M54 14L60 8M62 20L68 18" stroke="#FACC15" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );

    case 'bisht':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.2" />
          {/* Character wearing Shemagh + Bisht */}
          <path d="M19 66L26 36H54L61 66H19Z" fill="#1C1917" stroke="#B45309" strokeWidth="2.4" strokeLinejoin="round" />
          {/* Gold Zari trim */}
          <path d="M35 36L36 66M45 36L44 66" stroke="#F59E0B" strokeWidth="3" />
          {/* Head & Shemagh */}
          <path d="M28 24C28 16 52 16 52 24L55 38H25L28 24Z" fill="#FFFFFF" stroke="#991B1B" strokeWidth="2" />
          <path d="M29 28H51M27 33H53" stroke="#DC2626" strokeWidth="1.8" strokeDasharray="3 2" />
          <circle cx="40" cy="28" r="8" fill="#FDBA74" stroke="#78350F" strokeWidth="1.6" />
          <ellipse cx="40" cy="19" rx="11" ry="3.2" fill="#111827" />
          {/* Cool eyes & smile */}
          <circle cx="37" cy="27.5" r="1.3" fill="#111827" />
          <circle cx="43" cy="27.5" r="1.3" fill="#111827" />
          <path d="M37 31.5C39 33 41 33 43 31.5" stroke="#78350F" strokeWidth="1.6" strokeLinecap="round" />
          {/* Protective Shield badge */}
          <path d="M40 43L46 46V52C46 56 40 59 40 59C40 59 34 56 34 52V46L40 43Z" fill="#FBBF24" stroke="#78350F" strokeWidth="1.6" />
        </svg>
      );

    case 'see_future':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#CCFBF1" stroke="#0D9488" strokeWidth="2.4" />
          {/* Hacker Hoodie */}
          <path d="M20 66C22 46 28 38 40 38C52 38 58 46 60 66H20Z" fill="#0F172A" stroke="#0F766E" strokeWidth="2.2" />
          <path d="M26 32C26 16 54 16 54 32V42H26V32Z" fill="#1E293B" stroke="#0F766E" strokeWidth="2.2" />
          <circle cx="40" cy="31" r="10" fill="#020617" />
          {/* Glowing Green Hacker Glasses */}
          <rect x="30" y="27" width="8.5" height="5.5" rx="1.5" fill="#10B981" stroke="#A7F3D0" strokeWidth="1.2" />
          <rect x="41.5" y="27" width="8.5" height="5.5" rx="1.5" fill="#10B981" stroke="#A7F3D0" strokeWidth="1.2" />
          <path d="M38.5 29.5H41.5" stroke="#A7F3D0" strokeWidth="1.5" />
          {/* Laptop */}
          <rect x="26" y="48" width="28" height="16" rx="2.5" fill="#334155" stroke="#14B8A6" strokeWidth="2" />
          <circle cx="40" cy="56" r="2.5" fill="#34D399" />
        </svg>
      );

    case 'shuffle':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="2.4" />
          {/* Lakhbit dizzy character */}
          <circle cx="40" cy="42" r="16" fill="#FDBA74" stroke="#5B21B6" strokeWidth="2.2" />
          {/* Messy hair */}
          <path d="M26 32L32 23L38 29L43 21L48 29L54 25L53 34" fill="#4C1D95" stroke="#4C1D95" strokeWidth="2" strokeLinejoin="round" />
          {/* Swirling dizzy eyes */}
          <circle cx="34" cy="40" r="4.5" fill="#FFF" stroke="#5B21B6" strokeWidth="1.6" />
          <circle cx="46" cy="40" r="4.5" fill="#FFF" stroke="#5B21B6" strokeWidth="1.6" />
          <circle cx="35" cy="39" r="1.6" fill="#1E1B4B" />
          <circle cx="45" cy="41" r="1.6" fill="#1E1B4B" />
          <path d="M33 49C36 46 44 52 47 48" stroke="#5B21B6" strokeWidth="2.2" strokeLinecap="round" />
          {/* Flying cards around */}
          <rect x="13" y="20" width="11" height="15" rx="2" transform="rotate(-18 13 20)" fill="#FFF" stroke="#7C3AED" strokeWidth="2" />
          <rect x="55" y="18" width="11" height="15" rx="2" transform="rotate(20 55 18)" fill="#FFF" stroke="#7C3AED" strokeWidth="2" />
        </svg>
      );

    case 'nope':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#FFE4E6" stroke="#BE123C" strokeWidth="2.6" />
          <path
            d="M28 45V26C28 24.3 29.3 23 31 23C32.7 23 34 24.3 34 26V36M34 36V21C34 19.3 35.3 18 37 18C38.7 18 40 19.3 40 21V36M40 36V22C40 20.3 41.3 19 43 19C44.7 19 46 20.3 46 22V37M46 37V28C46 26.3 47.3 25 49 25C50.7 25 52 26.3 52 28V46C52 54.8 45.8 61 38 61C31.5 61 26 56 24.5 49.5L22 41C21.5 39.2 22.8 37.5 24.6 37.5C26 37.5 27.2 38.4 27.6 39.8L28 45Z"
            fill="#FFFFFF"
            stroke="#9F1239"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M16 16L64 64" stroke="#E11D48" strokeWidth="4.5" strokeLinecap="round" opacity="0.85" />
        </svg>
      );

    case 'attack':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#FFEDD5" stroke="#EA580C" strokeWidth="2.4" />
          <path
            d="M36 14L20 40H33L27 64L48 34H35L36 14Z"
            fill="#F97316"
            stroke="#9A3412"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M54 20L42 42H52L46 62L64 36H53L54 20Z"
            fill="#FACC15"
            stroke="#9A3412"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'skip':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#DBEAFE" stroke="#2563EB" strokeWidth="2.4" />
          <path d="M20 26L40 40L20 54V26Z" fill="#3B82F6" stroke="#1E3A8A" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M40 26L60 40L40 54V26Z" fill="#60A5FA" stroke="#1E3A8A" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );

    case 'favor':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2.4" />
          <rect x="26" y="18" width="28" height="36" rx="4" fill="#FFFFFF" stroke="#4338CA" strokeWidth="2.4" />
          <path d="M40 26L43 32L49 33L44.5 37.5L45.5 43.5L40 40.5L34.5 43.5L35.5 37.5L31 33L37 32L40 26Z" fill="#6366F1" />
          <path d="M18 58C24 54 32 54 40 58C48 62 56 60 62 54" stroke="#312E81" strokeWidth="4" strokeLinecap="round" />
        </svg>
      );

    // Unified Slate-Indigo Combo Characters
    case 'char_shai':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#E2E8F0" stroke="#334155" strokeWidth="2.4" />
          {/* Chill Tea Guy */}
          <circle cx="38" cy="34" r="14" fill="#FDBA74" stroke="#334155" strokeWidth="2.2" />
          <path d="M25 30C27 20 49 20 51 30" fill="#1E293B" />
          <circle cx="34" cy="34" r="1.8" fill="#0F172A" />
          <circle cx="42" cy="34" r="1.8" fill="#0F172A" />
          <path d="M34 40C36 42 40 42 42 40" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
          {/* Tea Glass */}
          <path d="M50 42H64L62 60H52L50 42Z" fill="#FDE68A" stroke="#334155" strokeWidth="2" />
          <path d="M51 48H63L61.5 58H52.5L51 48Z" fill="#D97706" />
        </svg>
      );

    case 'char_dallah':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#E2E8F0" stroke="#334155" strokeWidth="2.4" />
          {/* Al-Shayeb (Wise Elder) */}
          <circle cx="40" cy="36" r="14" fill="#FDBA74" stroke="#334155" strokeWidth="2.2" />
          {/* White Beard */}
          <path d="M27 39C27 52 34 58 40 58C46 58 53 52 53 39C48 44 32 44 27 39Z" fill="#FFFFFF" stroke="#334155" strokeWidth="2" />
          {/* Agal & Ghutra */}
          <path d="M26 28C28 19 52 19 54 28H26Z" fill="#FFFFFF" stroke="#334155" strokeWidth="2" />
          <ellipse cx="40" cy="23" rx="12" ry="3" fill="#0F172A" />
          {/* Bushy eyebrows */}
          <path d="M32 32H37M43 32H48" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="35" cy="35" r="1.6" fill="#0F172A" />
          <circle cx="45" cy="35" r="1.6" fill="#0F172A" />
        </svg>
      );

    case 'char_shemagh':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#E2E8F0" stroke="#334155" strokeWidth="2.4" />
          {/* Abu Shemagh */}
          <path d="M22 28C28 18 52 18 58 28L63 58L40 64L17 58L22 28Z" fill="#FFFFFF" stroke="#334155" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M23 36L57 36M21 45L59 45M19 53L61 53" stroke="#DC2626" strokeWidth="2" strokeDasharray="4 3" />
          <circle cx="40" cy="35" r="10" fill="#FDBA74" stroke="#334155" strokeWidth="1.8" />
          <ellipse cx="40" cy="22" rx="14" ry="4" fill="#0F172A" />
          <circle cx="36.5" cy="34" r="1.6" fill="#0F172A" />
          <circle cx="43.5" cy="34" r="1.6" fill="#0F172A" />
          <path d="M37 39H43" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'char_kabsa':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#E2E8F0" stroke="#334155" strokeWidth="2.4" />
          {/* Al-Dafoor (Nerdy Genius) */}
          <circle cx="40" cy="39" r="15" fill="#FDBA74" stroke="#334155" strokeWidth="2.2" />
          <path d="M26 32C28 21 52 21 54 32" fill="#1E293B" />
          {/* Thick round glasses */}
          <circle cx="34" cy="38" r="5.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.6" />
          <circle cx="46" cy="38" r="5.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.6" />
          <path d="M39.5 38H40.5" stroke="#0F172A" strokeWidth="2.6" />
          <circle cx="34" cy="38" r="2" fill="#0F172A" />
          <circle cx="46" cy="38" r="2" fill="#0F172A" />
          {/* Buck teeth smile */}
          <path d="M35 47H45" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
          <rect x="38" y="47" width="4" height="3.5" fill="#FFFFFF" stroke="#334155" strokeWidth="1" />
        </svg>
      );

    case 'char_camel':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="34" fill="#E2E8F0" stroke="#334155" strokeWidth="2.4" />
          {/* Al-Muhayti (Cool Flexer with shades) */}
          <circle cx="40" cy="38" r="15" fill="#FDBA74" stroke="#334155" strokeWidth="2.2" />
          <path d="M25 32C27 19 42 18 50 23C54 26 55 29 55 32" fill="#0F172A" />
          {/* Cool Sunglasses */}
          <rect x="28" y="33" width="10.5" height="6.5" rx="2" fill="#0F172A" />
          <rect x="41.5" y="33" width="10.5" height="6.5" rx="2" fill="#0F172A" />
          <path d="M38.5 35.5H41.5" stroke="#0F172A" strokeWidth="2" />
          {/* Confident smirk */}
          <path d="M35 45C38 48 44 47 46 43" stroke="#334155" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
};
