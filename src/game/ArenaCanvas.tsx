import type React from 'react';
import { useEffect, useRef } from 'react';
import Phaser from 'phaser';
import { KINGDOMS } from '../engine/kingdoms';
import type { KingdomId } from '../engine/types';
import { KingdomArenaScene } from './KingdomArenaScene';

interface ArenaCanvasProps {
  kingdom: KingdomId;
  challengeCount: number;
  isBoss: boolean;
  isGuardian: boolean;
  reducedMotion: boolean;
  currentIndex: number;
  solvedCount: number;
}

const ArenaCanvas: React.FC<ArenaCanvasProps> = ({
  kingdom,
  challengeCount,
  isBoss,
  isGuardian,
  reducedMotion,
  currentIndex,
  solvedCount,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scene = new KingdomArenaScene();
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: el,
      width: 640,
      height: 400,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      backgroundColor: '#120E1D',
      scene: [scene],
      audio: { noAudio: true },
    });

    game.scene.start('KingdomArenaScene', {
      kingdom,
      challengeCount,
      isBoss,
      isGuardian,
      reducedMotion,
    });
    gameRef.current = game;

    return () => {
      game.destroy(true);
      gameRef.current = null;
    };
  }, [kingdom, challengeCount, isBoss, isGuardian, reducedMotion]);

  const meta = KINGDOMS[kingdom];
  const ariaSummary = `${meta.shortName} arena (${meta.mechanicTitle}): challenge ${
    currentIndex + 1
  } of ${challengeCount}, ${solvedCount} conduits stabilised.`;

  return (
    <div
      ref={containerRef}
      className="bq-phaser-host"
      role="img"
      aria-label={ariaSummary}
    />
  );
};

export default ArenaCanvas;
