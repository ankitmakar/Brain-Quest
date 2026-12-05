import Phaser from 'phaser';
import { gameBus } from '../bus/gameBus';
import { KINGDOMS } from '../engine/kingdoms';
import type { KingdomId } from '../engine/types';

export interface ArenaInitData {
  kingdom: KingdomId;
  challengeCount: number;
  isBoss: boolean;
  isGuardian: boolean;
  reducedMotion: boolean;
}

function hexToInt(hex: string): number {
  return Number.parseInt(hex.replace('#', ''), 16);
}

export class KingdomArenaScene extends Phaser.Scene {
  private initData!: ArenaInitData;
  private avatar!: Phaser.GameObjects.Container;
  private avatarTargetX = 90;
  private bridgeSegments: Phaser.GameObjects.Rectangle[] = [];
  private bossShields: Phaser.GameObjects.Polygon[] = [];
  private ambientShapes: Phaser.GameObjects.Shape[] = [];
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private unsubBus?: () => void;
  private solvedCount = 0;
  private currentIndex = 0;
  private paused = false;
  private slowFrameTimeMs = 0;
  private lowPerfMode = false;

  constructor() {
    super('KingdomArenaScene');
  }

  init(data: ArenaInitData): void {
    this.initData = data;
    this.solvedCount = 0;
    this.currentIndex = 0;
    this.bridgeSegments = [];
    this.bossShields = [];
    this.ambientShapes = [];
    this.lowPerfMode = data.reducedMotion;
  }

  create(): void {
    const meta = KINGDOMS[this.initData.kingdom];
    const energy = hexToInt(meta.energyColor);
    const secondary = hexToInt(meta.secondaryColor);
    const w = this.scale.width;
    const h = this.scale.height;

    this.cameras.main.setBackgroundColor('#120E1D');

    // Procedural texture for particles (zero network calls)
    if (!this.textures.exists('bq-spark')) {
      const g = this.make.graphics({ x: 0, y: 0 });
      g.fillStyle(0xffffff, 1);
      g.fillCircle(6, 6, 5);
      g.generateTexture('bq-spark', 12, 12);
      g.destroy();
    }

    // Parallax backdrop geometry specific to Kingdom
    for (let i = 0; i < 8; i++) {
      const px = 40 + i * (w / 7.5);
      const py = 50 + ((i * 47) % (h - 130));
      let shape: Phaser.GameObjects.Shape;
      if (this.initData.kingdom === 'math' || this.initData.kingdom === 'logic') {
        shape = this.add.polygon(px, py, [0, -16, 16, 0, 0, 16, -16, 0], energy, 0.14);
      } else if (this.initData.kingdom === 'chem' || this.initData.kingdom === 'bio') {
        shape = this.add.circle(px, py, 12 + (i % 3) * 5, energy, 0.13);
      } else {
        shape = this.add.rectangle(px, py, 24, 14 + (i % 4) * 6, secondary, 0.13);
      }
      shape.setStrokeStyle(1, energy, 0.35);
      this.ambientShapes.push(shape);
    }

    // Arena floor / chasm
    this.add.rectangle(w / 2, h - 26, w, 52, 0x1b152b, 1);
    this.add.rectangle(w / 2, h - 52, w, 2, energy, 0.45);

    // Signature bridge / conduit segments across the arena
    const total = Math.max(1, this.initData.challengeCount);
    const startX = 95;
    const endX = w - 95;
    const segSpan = (endX - startX) / total;
    for (let i = 0; i < total; i++) {
      const seg = this.add.rectangle(
        startX + i * segSpan + segSpan / 2,
        h - 58,
        Math.max(14, segSpan - 6),
        10,
        0x2e2747,
        0.9,
      );
      seg.setStrokeStyle(1.5, energy, 0.4);
      this.bridgeSegments.push(seg);
    }

    // Boss or Guardian crystalline shields on the right
    if (this.initData.isBoss || this.initData.isGuardian) {
      const bossX = w - 68;
      const bossY = h - 115;
      const core = this.add.polygon(
        bossX,
        bossY,
        [0, -34, 28, -12, 20, 28, -20, 28, -28, -12],
        secondary,
        0.28,
      );
      core.setStrokeStyle(2.5, secondary, 0.95);
      this.bossShields.push(core);
      for (let r = 0; r < (this.initData.isGuardian ? 5 : 3); r++) {
        const ring = this.add.polygon(
          bossX,
          bossY,
          [0, -44 - r * 7, 36 + r * 6, 0, 0, 44 + r * 7, -36 - r * 6, 0],
          energy,
          0.05,
        );
        ring.setStrokeStyle(1.5, energy, 0.55);
        this.bossShields.push(ring);
      }
    } else {
      // Terminal beacon on the right
      const goal = this.add.circle(w - 64, h - 86, 18, energy, 0.25);
      goal.setStrokeStyle(2, energy, 0.9);
      this.bossShields.push(goal as unknown as Phaser.GameObjects.Polygon);
    }

    // Explorer avatar on the left
    const body = this.add.circle(0, 0, 14, secondary, 1);
    body.setStrokeStyle(2, 0xede6d6, 0.95);
    const visor = this.add.circle(4, -3, 5, energy, 1);
    this.avatar = this.add.container(72, h - 76, [body, visor]);
    this.avatarTargetX = 72;

    if (this.input.keyboard) {
      this.cursors = this.input.keyboard.createCursorKeys();
    }

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.avatarTargetX = Phaser.Math.Clamp(pointer.x, 40, w - 40);
    });

    this.unsubBus = gameBus.subscribe((event) => {
      if (event.type === 'CHALLENGE_OPEN') {
        this.currentIndex = event.index;
        this.highlightActiveSegment(event.index, energy);
      } else if (event.type === 'CHALLENGE_RESULT') {
        this.onChallengeResult(event.index, event.correct, energy, secondary);
      } else if (event.type === 'PAUSE') {
        this.paused = true;
      } else if (event.type === 'RESUME') {
        this.paused = false;
      }
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubBus?.();
    });
  }

  private highlightActiveSegment(idx: number, energy: number): void {
    const seg = this.bridgeSegments[idx];
    if (!seg) return;
    seg.setStrokeStyle(2, energy, 1);
  }

  private onChallengeResult(idx: number, correct: boolean, energy: number, secondary: number): void {
    const seg = this.bridgeSegments[idx];
    if (seg) {
      seg.setFillStyle(correct ? 0x5cc08a : 0xf2b04c, 1);
      this.avatarTargetX = seg.x;
    }
    if (correct) {
      this.solvedCount++;
      this.emitBurst(seg?.x ?? this.avatar.x, this.avatar.y - 10, energy);
      if (!this.lowPerfMode) {
        this.tweens.add({
          targets: this.avatar,
          scaleY: 1.18,
          scaleX: 0.88,
          duration: 120,
          yoyo: true,
        });
      }
      // Crack a boss shield visual
      const shield = this.bossShields[this.bossShields.length - 1];
      if (shield && this.bossShields.length > 1) {
        shield.setAlpha(0.18);
      }
    } else {
      this.emitBurst(seg?.x ?? this.avatar.x, this.avatar.y - 10, secondary);
    }
    void this.currentIndex;
    void this.solvedCount;
  }

  private emitBurst(x: number, y: number, tint: number): void {
    if (this.lowPerfMode) return;
    const emitter = this.add.particles(x, y, 'bq-spark', {
      speed: { min: 45, max: 140 },
      scale: { start: 0.8, end: 0 },
      alpha: { start: 1, end: 0 },
      lifespan: 520,
      quantity: 14,
      tint,
      emitting: false,
    });
    emitter.explode(14);
    this.time.delayedCall(600, () => emitter.destroy());
  }

  update(_time: number, delta: number): void {
    if (this.paused) return;

    // §11.8: Auto-drop particles if frame time > 20ms for 3 seconds
    if (!this.lowPerfMode && delta > 20) {
      this.slowFrameTimeMs += delta;
      if (this.slowFrameTimeMs > 3000) {
        this.lowPerfMode = true;
      }
    } else if (delta <= 20) {
      this.slowFrameTimeMs = Math.max(0, this.slowFrameTimeMs - delta);
    }

    // Keyboard avatar control
    if (this.cursors?.left.isDown) {
      this.avatarTargetX = Math.max(40, this.avatar.x - 4);
    } else if (this.cursors?.right.isDown) {
      this.avatarTargetX = Math.min(this.scale.width - 40, this.avatar.x + 4);
    }

    const dx = this.avatarTargetX - this.avatar.x;
    this.avatar.x += dx * 0.12;

    if (!this.lowPerfMode) {
      this.ambientShapes.forEach((s, i) => {
        s.rotation += 0.004 * (i % 2 === 0 ? 1 : -1);
      });
      this.bossShields.forEach((b, i) => {
        if (i > 0) b.rotation += 0.008 * (i % 2 === 0 ? 1 : -1);
      });
    }
  }
}
