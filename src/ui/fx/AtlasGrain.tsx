import type React from 'react';

export const AtlasGrain: React.FC = () => (
  <svg className="bq-grain-overlay" width="100%" height="100%" aria-hidden="true">
    <filter id="bq-paper-noise">
      <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <rect width="100%" height="100%" filter="url(#bq-paper-noise)" />
  </svg>
);
