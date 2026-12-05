/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

import type React from 'react';

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      math: React.MathMLAttributes<MathMLElement>;
      mrow: React.MathMLAttributes<MathMLElement>;
      mfrac: React.MathMLAttributes<MathMLElement>;
      msqrt: React.MathMLAttributes<MathMLElement>;
      mroot: React.MathMLAttributes<MathMLElement>;
      munderover: React.MathMLAttributes<MathMLElement>;
      munder: React.MathMLAttributes<MathMLElement>;
      mover: React.MathMLAttributes<MathMLElement>;
      mtable: React.MathMLAttributes<MathMLElement>;
      mtr: React.MathMLAttributes<MathMLElement>;
      mtd: React.MathMLAttributes<MathMLElement>;
      mtext: React.MathMLAttributes<MathMLElement>;
      mo: React.MathMLAttributes<MathMLElement>;
    }
  }
}
