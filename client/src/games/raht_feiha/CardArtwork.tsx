import React from 'react';
import type { RahtFeihaCardType } from '@al7bayb/shared';

interface CardArtworkProps {
  type: RahtFeihaCardType;
  size?: number;
}

export const CardArtwork: React.FC<CardArtworkProps> = ({ type, size = 72 }) => {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const src = `${baseUrl}cards/raht_feiha/${type}.jpg`;

  return (
    <img
      src={src}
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
};
