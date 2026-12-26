import React from 'react';
import type { CritterType } from '@al7bayb/shared';

interface ArtworkProps {
  critter: CritterType;
  size?: number;
}

export const CockroachCardBackArtwork: React.FC<{ size?: number }> = () => (
  <svg width="100%" height="100%" viewBox="0 0 120 160" preserveAspectRatio="none" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="cp-back-bg" x1="0" y1="0" x2="120" y2="160" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#3B2314" />
        <stop offset="50%" stopColor="#26150B" />
        <stop offset="100%" stopColor="#1A0E07" />
      </linearGradient>
      <linearGradient id="cp-gold" x1="0" y1="0" x2="120" y2="160" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FDE68A" />
        <stop offset="50%" stopColor="#D97706" />
        <stop offset="100%" stopColor="#92400E" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="116" height="156" rx="12" fill="url(#cp-back-bg)" stroke="url(#cp-gold)" strokeWidth="2.5" />
    <rect x="9" y="9" width="102" height="142" rx="8" stroke="url(#cp-gold)" strokeWidth="1.2" strokeOpacity="0.65" strokeDasharray="4 3" />
    <circle cx="60" cy="80" r="34" fill="#1C0F08" stroke="url(#cp-gold)" strokeWidth="2" />
    <circle cx="60" cy="80" r="27" stroke="url(#cp-gold)" strokeWidth="0.9" strokeOpacity="0.5" />
    {/* Stylized Golden Beetle Crest */}
    <ellipse cx="60" cy="84" rx="13" ry="17" fill="url(#cp-gold)" />
    <circle cx="60" cy="64" r="7" fill="url(#cp-gold)" />
    <path d="M56 59C51 50 45 48 41 49" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
    <path d="M64 59C69 50 75 48 79 49" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
    <path d="M47 76L36 70M47 84L34 84M48 92L37 99" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
    <path d="M73 76L84 70M73 84L86 84M72 92L83 99" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
    <path d="M60 69V101" stroke="#3B2314" strokeWidth="1.8" />
    <circle cx="20" cy="20" r="3" fill="#FDE68A" fillOpacity="0.7" />
    <circle cx="100" cy="20" r="3" fill="#FDE68A" fillOpacity="0.7" />
    <circle cx="20" cy="140" r="3" fill="#FDE68A" fillOpacity="0.7" />
    <circle cx="100" cy="140" r="3" fill="#FDE68A" fillOpacity="0.7" />
  </svg>
);

export const CockroachCardArtwork: React.FC<ArtworkProps> = ({ critter, size = 84 }) => {
  switch (critter) {
    case 'cockroach':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="roach-body" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#D97706" />
              <stop offset="65%" stopColor="#92400E" />
              <stop offset="100%" stopColor="#451A03" />
            </radialGradient>
          </defs>
          {/* Legs */}
          <path d="M32 45L16 34M30 56L12 56M33 67L17 79" stroke="#451A03" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M68 45L84 34M70 56L88 56M67 67L83 79" stroke="#451A03" strokeWidth="3.5" strokeLinecap="round" />
          {/* Antennae */}
          <path d="M44 26C36 12 24 10 16 14" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M56 26C64 12 76 10 84 14" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
          {/* Body */}
          <ellipse cx="50" cy="60" rx="20" ry="27" fill="url(#roach-body)" stroke="#451A03" strokeWidth="2.5" />
          <path d="M50 42V86" stroke="#451A03" strokeWidth="2" strokeOpacity="0.6" />
          {/* Head */}
          <ellipse cx="50" cy="34" rx="13" ry="10" fill="#78350F" stroke="#451A03" strokeWidth="2.5" />
          {/* Tiny crooked crown */}
          <path d="M41 25L43 17L49 21L55 15L58 24Z" fill="#FBBF24" stroke="#92400E" strokeWidth="1.5" strokeLinejoin="round" />
          {/* Expressive eyes & smirk */}
          <circle cx="44" cy="33" r="4.2" fill="#FFFBEB" stroke="#451A03" strokeWidth="1.5" />
          <circle cx="56" cy="33" r="4.2" fill="#FFFBEB" stroke="#451A03" strokeWidth="1.5" />
          <circle cx="45" cy="33" r="2" fill="#1C1917" />
          <circle cx="55" cy="33" r="2" fill="#1C1917" />
          <path d="M45 40C48 43 53 43 56 39" stroke="#FEF3C7" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );

    case 'spider':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="spider-g" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#8B5CF6" />
              <stop offset="70%" stopColor="#4C1D95" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </radialGradient>
          </defs>
          {/* Web thread */}
          <path d="M50 4V26" stroke="#DDD6FE" strokeWidth="1.8" strokeDasharray="3 2" />
          {/* 8 legs */}
          <path d="M35 48L18 32L12 42M33 56L14 52L10 64M35 64L18 72L14 84M40 70L28 84L26 92" stroke="#1E1B4B" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M65 48L82 32L88 42M67 56L86 52L90 64M65 64L82 72L86 84M60 70L72 84L74 92" stroke="#1E1B4B" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          {/* Abdomen + Head */}
          <circle cx="50" cy="46" r="18" fill="url(#spider-g)" stroke="#1E1B4B" strokeWidth="2.5" />
          <circle cx="50" cy="66" r="13" fill="#5B21B6" stroke="#1E1B4B" strokeWidth="2.5" />
          {/* Cute multiple eyes */}
          <circle cx="44" cy="65" r="4.5" fill="#FFFFFF" />
          <circle cx="56" cy="65" r="4.5" fill="#FFFFFF" />
          <circle cx="44.8" cy="65.5" r="2.2" fill="#0F172A" />
          <circle cx="55.2" cy="65.5" r="2.2" fill="#0F172A" />
          <circle cx="38" cy="61" r="2.2" fill="#FDE047" />
          <circle cx="62" cy="61" r="2.2" fill="#FDE047" />
          <path d="M46 73L48 76M54 73L52 76" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'rat':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="rat-g" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="70%" stopColor="#475569" />
              <stop offset="100%" stopColor="#1E293B" />
            </radialGradient>
          </defs>
          {/* Tail */}
          <path d="M68 78C84 82 90 66 82 56" stroke="#F472B6" strokeWidth="4" strokeLinecap="round" />
          {/* Ears */}
          <circle cx="32" cy="30" r="12" fill="#64748B" stroke="#1E293B" strokeWidth="2.5" />
          <circle cx="32" cy="30" r="7" fill="#F9A8D4" />
          <circle cx="68" cy="30" r="12" fill="#64748B" stroke="#1E293B" strokeWidth="2.5" />
          <circle cx="68" cy="30" r="7" fill="#F9A8D4" />
          {/* Body */}
          <ellipse cx="50" cy="66" rx="22" ry="20" fill="url(#rat-g)" stroke="#1E293B" strokeWidth="2.5" />
          {/* Head */}
          <ellipse cx="50" cy="44" rx="18" ry="15" fill="url(#rat-g)" stroke="#1E293B" strokeWidth="2.5" />
          {/* Eyes */}
          <circle cx="43" cy="40" r="3.8" fill="#FFFFFF" />
          <circle cx="57" cy="40" r="3.8" fill="#FFFFFF" />
          <circle cx="43.5" cy="40" r="2" fill="#0F172A" />
          <circle cx="56.5" cy="40" r="2" fill="#0F172A" />
          {/* Nose & Whiskers */}
          <circle cx="50" cy="49" r="3.5" fill="#EC4899" />
          <path d="M36 48H24M36 52H25M64 48H76M64 52H75" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
          {/* Cheese */}
          <path d="M40 70L60 66L58 80H38L40 70Z" fill="#FACC15" stroke="#CA8A04" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="46" cy="74" r="2" fill="#CA8A04" />
          <circle cx="53" cy="71" r="1.5" fill="#CA8A04" />
        </svg>
      );

    case 'bat':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="bat-g" cx="50%" cy="40%" r="65%">
              <stop offset="0%" stopColor="#4F46E5" />
              <stop offset="70%" stopColor="#312E81" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </radialGradient>
          </defs>
          {/* Wings */}
          <path d="M38 48C22 26 8 34 8 54C16 54 20 62 24 66C30 60 34 62 38 64Z" fill="#312E81" stroke="#1E1B4B" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M62 48C78 26 92 34 92 54C84 54 80 62 76 66C70 60 66 62 62 64Z" fill="#312E81" stroke="#1E1B4B" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Ears */}
          <path d="M38 35L34 16L46 28Z" fill="#4338CA" stroke="#1E1B4B" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M62 35L66 16L54 28Z" fill="#4338CA" stroke="#1E1B4B" strokeWidth="2.5" strokeLinejoin="round" />
          {/* Body/Head */}
          <ellipse cx="50" cy="54" rx="17" ry="22" fill="url(#bat-g)" stroke="#1E1B4B" strokeWidth="2.5" />
          {/* Eyes */}
          <circle cx="43" cy="46" r="4.5" fill="#FEF08A" />
          <circle cx="57" cy="46" r="4.5" fill="#FEF08A" />
          <circle cx="43" cy="46" r="2" fill="#1E1B4B" />
          <circle cx="57" cy="46" r="2" fill="#1E1B4B" />
          {/* Fangs */}
          <path d="M43 56H57" stroke="#1E1B4B" strokeWidth="2" strokeLinecap="round" />
          <path d="M45 56L46.5 61L48 56M52 56L53.5 61L55 56" fill="#FFFFFF" />
        </svg>
      );

    case 'frog':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="frog-g" cx="45%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#4ADE80" />
              <stop offset="70%" stopColor="#16A34A" />
              <stop offset="100%" stopColor="#14532D" />
            </radialGradient>
          </defs>
          {/* Hind legs */}
          <ellipse cx="26" cy="70" rx="11" ry="14" fill="#15803D" stroke="#14532D" strokeWidth="2.5" />
          <ellipse cx="74" cy="70" rx="11" ry="14" fill="#15803D" stroke="#14532D" strokeWidth="2.5" />
          {/* Puffed body */}
          <ellipse cx="50" cy="60" rx="26" ry="22" fill="url(#frog-g)" stroke="#14532D" strokeWidth="2.5" />
          {/* Belly */}
          <ellipse cx="50" cy="66" rx="17" ry="13" fill="#BBF7D0" />
          {/* Eye bumps */}
          <circle cx="36" cy="34" r="10" fill="#22C55E" stroke="#14532D" strokeWidth="2.5" />
          <circle cx="64" cy="34" r="10" fill="#22C55E" stroke="#14532D" strokeWidth="2.5" />
          <circle cx="36" cy="34" r="6" fill="#FEF08A" />
          <circle cx="64" cy="34" r="6" fill="#FEF08A" />
          <ellipse cx="36" cy="34" rx="2.2" ry="4" fill="#0F172A" />
          <ellipse cx="64" cy="34" rx="2.2" ry="4" fill="#0F172A" />
          {/* Grumpy-cute mouth */}
          <path d="M36 49C44 53 56 53 64 49" stroke="#14532D" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="34" cy="46" r="3" fill="#86EFAC" fillOpacity="0.6" />
          <circle cx="66" cy="46" r="3" fill="#86EFAC" fillOpacity="0.6" />
        </svg>
      );

    case 'scorpion':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="scorp-g" cx="45%" cy="40%" r="65%">
              <stop offset="0%" stopColor="#FB923C" />
              <stop offset="70%" stopColor="#C2410C" />
              <stop offset="100%" stopColor="#7C2D12" />
            </radialGradient>
          </defs>
          {/* Tail */}
          <path d="M50 74C74 74 84 54 78 34C74 22 62 18 54 22" stroke="#C2410C" strokeWidth="8" strokeLinecap="round" />
          <path d="M54 22L46 16L52 26Z" fill="#FDE047" stroke="#7C2D12" strokeWidth="1.5" />
          {/* Claws */}
          <path d="M34 52C20 42 16 28 24 22C28 28 32 30 34 24C38 30 36 40 38 46" fill="#EA580C" stroke="#7C2D12" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M66 52C80 42 84 28 76 22C72 28 68 30 66 24C62 30 64 40 62 46" fill="#EA580C" stroke="#7C2D12" strokeWidth="2.2" strokeLinejoin="round" />
          {/* Body */}
          <ellipse cx="50" cy="60" rx="16" ry="20" fill="url(#scorp-g)" stroke="#7C2D12" strokeWidth="2.5" />
          {/* Eyes */}
          <circle cx="44" cy="48" r="3.5" fill="#FFFFFF" />
          <circle cx="56" cy="48" r="3.5" fill="#FFFFFF" />
          <circle cx="44" cy="48" r="1.8" fill="#0F172A" />
          <circle cx="56" cy="48" r="1.8" fill="#0F172A" />
          <path d="M44 55C48 58 52 58 56 55" stroke="#FED7AA" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );

    case 'fly':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="wing-g" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.55" />
            </linearGradient>
          </defs>
          {/* Wings */}
          <ellipse cx="32" cy="46" rx="18" ry="11" transform="rotate(-25 32 46)" fill="url(#wing-g)" stroke="#0284C7" strokeWidth="2" />
          <ellipse cx="68" cy="46" rx="18" ry="11" transform="rotate(25 68 46)" fill="url(#wing-g)" stroke="#0284C7" strokeWidth="2" />
          {/* Body */}
          <ellipse cx="50" cy="62" rx="15" ry="20" fill="#1E293B" stroke="#0F172A" strokeWidth="2.5" />
          <path d="M38 60H62M39 68H61" stroke="#38BDF8" strokeWidth="2" strokeOpacity="0.5" />
          {/* Huge goofy compound eyes */}
          <circle cx="41" cy="38" r="10" fill="#0EA5E9" stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="59" cy="38" r="10" fill="#0EA5E9" stroke="#0F172A" strokeWidth="2.5" />
          <circle cx="38" cy="35" r="3" fill="#E0F2FE" />
          <circle cx="56" cy="35" r="3" fill="#E0F2FE" />
          <circle cx="42" cy="39" r="2.2" fill="#0F172A" />
          <circle cx="58" cy="39" r="2.2" fill="#0F172A" />
        </svg>
      );

    case 'ladybug':
      return (
        <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden="true">
          <defs>
            <radialGradient id="lady-g" cx="40%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#F87171" />
              <stop offset="70%" stopColor="#DC2626" />
              <stop offset="100%" stopColor="#991B1B" />
            </radialGradient>
          </defs>
          {/* Legs */}
          <path d="M30 48L18 42M28 60L15 62M32 72L20 80" stroke="#18181B" strokeWidth="3" strokeLinecap="round" />
          <path d="M70 48L82 42M72 60L85 62M68 72L80 80" stroke="#18181B" strokeWidth="3" strokeLinecap="round" />
          {/* Antennae */}
          <path d="M44 26C40 16 33 14 29 17" stroke="#18181B" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M56 26C60 16 67 14 71 17" stroke="#18181B" strokeWidth="2.5" strokeLinecap="round" />
          {/* Shell */}
          <ellipse cx="50" cy="60" rx="23" ry="25" fill="url(#lady-g)" stroke="#18181B" strokeWidth="2.5" />
          <path d="M50 38V85" stroke="#18181B" strokeWidth="2.5" />
          {/* Spots */}
          <circle cx="38" cy="52" r="4.5" fill="#18181B" />
          <circle cx="62" cy="52" r="4.5" fill="#18181B" />
          <circle cx="37" cy="68" r="3.8" fill="#18181B" />
          <circle cx="63" cy="68" r="3.8" fill="#18181B" />
          <circle cx="43" cy="77" r="2.5" fill="#18181B" />
          <circle cx="57" cy="77" r="2.5" fill="#18181B" />
          {/* Head */}
          <path d="M34 38C34 27 66 27 66 38Z" fill="#18181B" />
          {/* Eyes */}
          <circle cx="43" cy="33" r="3.2" fill="#FFFFFF" />
          <circle cx="57" cy="33" r="3.2" fill="#FFFFFF" />
          <circle cx="43.5" cy="33" r="1.6" fill="#0F172A" />
          <circle cx="56.5" cy="33" r="1.6" fill="#0F172A" />
        </svg>
      );
  }
};
