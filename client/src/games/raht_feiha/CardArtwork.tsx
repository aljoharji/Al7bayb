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
          {/* Comic explosion burst */}
          <path
            d="M40 4L48 19L64 11L59 27L76 31L63 43L75 56L57 57L60 74L44 64L34 77L31 60L14 66L20 49L4 44L17 34L8 19L25 22L28 6L40 4Z"
            fill="#EF4444"
            stroke="#7F1D1D"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="40" cy="42" r="17" fill="#1F2937" stroke="#FEF08A" strokeWidth="2" />
          {/* Shocked cartoon eyes */}
          <circle cx="34" cy="39" r="4.2" fill="#FFF" />
          <circle cx="46" cy="39" r="4.2" fill="#FFF" />
          <circle cx="34.5" cy="39.5" r="1.8" fill="#111827" />
          <circle cx="45.5" cy="39.5" r="1.8" fill="#111827" />
          {/* Open shocked mouth */}
          <ellipse cx="40" cy="49" rx="4.5" ry="5.5" fill="#FCA5A5" stroke="#111827" strokeWidth="1.5" />
          {/* Fuse spark */}
          <path d="M40 25C41 18 46 15 51 14" stroke="#FBBF24" strokeWidth="3" strokeLinecap="round" />
          <circle cx="53" cy="13" r="3.5" fill="#FEF08A" />
        </svg>
      );

    case 'bisht':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          {/* Protective golden aura */}
          <circle cx="40" cy="40" r="34" fill="#FEF3C7" stroke="#D97706" strokeWidth="2" strokeDasharray="4 3" />
          {/* Regal Saudi Bisht cloak */}
          <path
            d="M24 18L34 14L40 20L46 14L56 18L66 58L52 65H28L14 58L24 18Z"
            fill="#1E1B18"
            stroke="#B45309"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Gold Zari trim */}
          <path d="M35 16L37 64" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          <path d="M45 16L43 64" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          <path d="M24 18L56 18" stroke="#FBBF24" strokeWidth="2.5" strokeLinecap="round" />
          {/* Shield star */}
          <path
            d="M40 31L42.5 36.5L48.5 37.2L44 41.3L45.2 47.2L40 44.3L34.8 47.2L36 41.3L31.5 37.2L37.5 36.5L40 31Z"
            fill="#FBBF24"
          />
        </svg>
      );

    case 'nope':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="32" fill="#FEE2E2" stroke="#DC2626" strokeWidth="3" />
          {/* Bold Stop Hand */}
          <path
            d="M28 45V26C28 24.3 29.3 23 31 23C32.7 23 34 24.3 34 26V36M34 36V21C34 19.3 35.3 18 37 18C38.7 18 40 19.3 40 21V36M40 36V22C40 20.3 41.3 19 43 19C44.7 19 46 20.3 46 22V37M46 37V28C46 26.3 47.3 25 49 25C50.7 25 52 26.3 52 28V46C52 54.8 45.8 61 38 61C31.5 61 26 56 24.5 49.5L22 41C21.5 39.2 22.8 37.5 24.6 37.5C26 37.5 27.2 38.4 27.6 39.8L28 45Z"
            fill="#FFFFFF"
            stroke="#B91C1C"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M16 16L64 64" stroke="#DC2626" strokeWidth="4.5" strokeLinecap="round" opacity="0.85" />
        </svg>
      );

    case 'attack':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="32" fill="#FFEDD5" stroke="#EA580C" strokeWidth="2.5" />
          {/* Double Lightning Bolts */}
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
          <circle cx="40" cy="40" r="32" fill="#DBEAFE" stroke="#2563EB" strokeWidth="2.5" />
          {/* Fast Forward / Skip Swoosh */}
          <path
            d="M20 26L40 40L20 54V26Z"
            fill="#3B82F6"
            stroke="#1E3A8A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M40 26L60 40L40 54V26Z"
            fill="#60A5FA"
            stroke="#1E3A8A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'shuffle':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="32" fill="#EDE9FE" stroke="#7C3AED" strokeWidth="2.5" />
          {/* Crossing Shuffle Arrows */}
          <path
            d="M18 28H30L48 52H60M60 52L53 46M60 52L53 58"
            stroke="#6D28D9"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M18 52H30L48 28H60M60 28L53 22M60 28L53 34"
            stroke="#A78BFA"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'see_future':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="32" fill="#CCFBF1" stroke="#0D9488" strokeWidth="2.5" />
          {/* Glowing Mystic Eye */}
          <path
            d="M12 40C19 25 30 20 40 20C50 20 61 25 68 40C61 55 50 60 40 60C30 60 19 55 12 40Z"
            fill="#FFFFFF"
            stroke="#0F766E"
            strokeWidth="2.5"
          />
          <circle cx="40" cy="40" r="11" fill="#14B8A6" stroke="#0F766E" strokeWidth="2" />
          <circle cx="40" cy="40" r="5" fill="#134E4A" />
          <circle cx="43.5" cy="36.5" r="2.2" fill="#FFFFFF" />
        </svg>
      );

    case 'favor':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="32" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2.5" />
          {/* Gift Card + Hand */}
          <rect x="26" y="18" width="28" height="36" rx="4" fill="#FFFFFF" stroke="#4338CA" strokeWidth="2.5" />
          <path d="M40 26L43 32L49 33L44.5 37.5L45.5 43.5L40 40.5L34.5 43.5L35.5 37.5L31 33L37 32L40 26Z" fill="#6366F1" />
          <path
            d="M18 58C24 54 32 54 40 58C48 62 56 60 62 54"
            stroke="#312E81"
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      );

    case 'char_shai':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="32" fill="#FEF3C7" stroke="#B45309" strokeWidth="2.5" />
          {/* Saudi Tea Glass (Bayala) */}
          <path
            d="M27 28H53L49 58C48.8 60 47 61 45 61H35C33 61 31.2 60 31 58L27 28Z"
            fill="#FDE68A"
            stroke="#78350F"
            strokeWidth="2.5"
          />
          <path d="M29 36H51L48.5 56H31.5L29 36Z" fill="#D97706" />
          {/* Mint leaf */}
          <ellipse cx="42" cy="33" rx="6" ry="3.2" transform="rotate(-18 42 33)" fill="#16A34A" stroke="#14532D" strokeWidth="1.5" />
          {/* Steam */}
          <path d="M34 22C34 18 37 17 36 13" stroke="#92400E" strokeWidth="2" strokeLinecap="round" />
          <path d="M44 21C44 17 47 16 46 12" stroke="#92400E" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'char_dallah':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="32" fill="#FEF3C7" stroke="#92400E" strokeWidth="2.5" />
          {/* Golden Dallah */}
          <path
            d="M32 30C28 36 28 52 34 59H48C54 52 54 36 50 30H32Z"
            fill="#F59E0B"
            stroke="#78350F"
            strokeWidth="2.5"
          />
          {/* Lid & finial */}
          <path d="M33 30L41 20L49 30H33Z" fill="#FBBF24" stroke="#78350F" strokeWidth="2.2" />
          <circle cx="41" cy="18" r="2.5" fill="#78350F" />
          {/* Spout */}
          <path d="M31 38C22 36 18 28 16 24C20 26 26 30 30 33" fill="#F59E0B" stroke="#78350F" strokeWidth="2.2" strokeLinejoin="round" />
          {/* Handle */}
          <path d="M51 34C60 34 62 48 51 52" stroke="#78350F" strokeWidth="3" strokeLinecap="round" fill="none" />
        </svg>
      );

    case 'char_shemagh':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="32" fill="#FFE4E6" stroke="#BE123C" strokeWidth="2.5" />
          {/* Flying Shemagh & Agal */}
          <path
            d="M22 28C28 20 52 20 58 28L64 56L40 62L16 56L22 28Z"
            fill="#FFFFFF"
            stroke="#9F1239"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Red pattern lines */}
          <path d="M24 36L56 36M21 44L59 44M19 52L61 52" stroke="#E11D48" strokeWidth="2.2" strokeDasharray="4 3" />
          {/* Black Agal */}
          <ellipse cx="40" cy="25" rx="15" ry="4.5" fill="#111827" stroke="#000" strokeWidth="2" />
          <ellipse cx="40" cy="28" rx="14" ry="3.5" fill="none" stroke="#111827" strokeWidth="2.5" />
        </svg>
      );

    case 'char_kabsa':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="32" fill="#DCFCE7" stroke="#15803D" strokeWidth="2.5" />
          {/* Platter */}
          <ellipse cx="40" cy="52" rx="24" ry="10" fill="#E5E7EB" stroke="#374151" strokeWidth="2.5" />
          {/* Rice mound */}
          <path d="M20 50C22 34 58 34 60 50H20Z" fill="#FDE047" stroke="#CA8A04" strokeWidth="2" />
          {/* Garnish */}
          <circle cx="34" cy="42" r="3" fill="#DC2626" />
          <circle cx="46" cy="43" r="3" fill="#16A34A" />
          <ellipse cx="40" cy="39" rx="7" ry="4" fill="#B45309" stroke="#78350F" strokeWidth="1.5" />
          {/* Steam */}
          <path d="M32 28C32 24 35 23 34 19" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M46 28C46 24 49 23 48 19" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );

    case 'char_camel':
      return (
        <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true">
          <circle cx="40" cy="40" r="32" fill="#E0F2FE" stroke="#0369A1" strokeWidth="2.5" />
          {/* Cute Camel Head & Neck */}
          <path
            d="M32 64V44C32 34 34 24 42 22C50 20 57 25 58 31C59 35 56 38 51 39L47 40V64H32Z"
            fill="#F59E0B"
            stroke="#78350F"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Ear */}
          <ellipse cx="38" cy="21" rx="3" ry="5" transform="rotate(-20 38 21)" fill="#D97706" stroke="#78350F" strokeWidth="2" />
          {/* Cool Sunglasses */}
          <rect x="39" y="26" width="9" height="5.5" rx="1.5" fill="#111827" />
          <rect x="50" y="26" width="8" height="5.5" rx="1.5" fill="#111827" />
          <path d="M48 28.5H50" stroke="#111827" strokeWidth="2" />
          {/* Smile */}
          <path d="M45 35C47 37 51 37 53 35" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
};
