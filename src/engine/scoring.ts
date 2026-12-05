import { CONFIG } from './config';
import type { LevelKey, Stage } from './types';

export function parseLevelKey(levelKey: LevelKey): {
  kingdom: LevelKey extends `${infer K}:${string}:${string}` ? K : never;
  stage: Stage;
  level: number;
} {
  const parts = levelKey.split(':');
  if (parts.length !== 3) {
    throw new Error(`Invalid levelKey: ${levelKey}`);
  }
  const [kingdom, stage, levelStr] = parts as [string, Stage, string];
  const level = Number.parseInt(levelStr, 10);
  if (!Number.isInteger(level) || level < 1 || level > 100) {
    throw new Error(`Invalid level number in key: ${levelKey}`);
  }
  return {
    kingdom: kingdom as LevelKey extends `${infer K}:${string}:${string}` ? K : never,
    stage,
    level,
  };
}

export function formatLevelKey(
  kingdom: LevelKey extends `${infer K}:${string}:${string}` ? K : never,
  stage: Stage,
  level: number,
): LevelKey {
  return `${kingdom}:${stage}:${String(level).padStart(3, '0')}`;
}

export function getRequiredPercent(level: number): number {
  return level === CONFIG.GUARDIAN_LEVEL
    ? CONFIG.PASS_PERCENT_GUARDIAN
    : CONFIG.PASS_PERCENT_STANDARD;
}

/**
 * PRD §4.4 Exact integer-only pass rule. Never rounds or uses floats.
 */
export function isLevelPassed(
  earnedPoints: number,
  maxPoints: number,
  requiredPercent: number,
): boolean {
  if (maxPoints <= 0) return false;
  const safeEarned = Math.max(0, Math.trunc(earnedPoints));
  return safeEarned * 100 >= requiredPercent * maxPoints;
}

/**
 * PRD §4.4 Display percentage floored to 1 decimal place (0..1000 integer)
 * so 79.99% never displays as "80.0%".
 */
export function computeFloorPercentTimes10(earnedPoints: number, maxPoints: number): number {
  if (maxPoints <= 0) return 0;
  const safeEarned = Math.max(0, Math.trunc(earnedPoints));
  return Math.min(1000, Math.floor((safeEarned * 1000) / maxPoints));
}

export function formatPercentTimes10(percentTimes10: number): string {
  const clamped = Math.max(0, Math.min(1000, Math.trunc(percentTimes10)));
  const whole = Math.floor(clamped / 10);
  const tenths = clamped % 10;
  return `${whole}.${tenths}%`;
}

export function computeStars(
  passed: boolean,
  earnedPoints: number,
  maxPoints: number,
  paidHintsUsedTotal: number,
): 0 | 1 | 2 | 3 {
  if (!passed) return 0;
  if (earnedPoints === maxPoints && paidHintsUsedTotal === 0) return 3;
  if (earnedPoints * 100 >= 90 * maxPoints) return 2;
  return 1;
}

/**
 * PRD §4.6 Paid hint cost: hints 1 & 2 are free; hints 3, 4, 5 cost 10%, 20%, 40%.
 * Integer floor of challengeMaxPoints * percent / 100.
 */
export function computeHintCostPoints(challengeMaxPoints: number, hintNumber1Based: number): number {
  if (hintNumber1Based <= CONFIG.FREE_HINTS) return 0;
  const paidIndex = hintNumber1Based - CONFIG.FREE_HINTS - 1;
  const percent = CONFIG.PAID_HINT_PERCENT[paidIndex];
  if (percent === undefined) return 0;
  return Math.floor((challengeMaxPoints * percent) / 100);
}

export function computeTotalPaidPenalty(
  challengeMaxPoints: number,
  totalHintsRevealed: number,
): number {
  let sum = 0;
  for (let h = 1; h <= totalHintsRevealed; h++) {
    sum += computeHintCostPoints(challengeMaxPoints, h);
  }
  return sum;
}

export function computeNewMastery(previousMastery: number, latestTopicAccuracy: number): number {
  const raw = Math.round(
    CONFIG.MASTERY_WEIGHTS.previous * previousMastery +
      CONFIG.MASTERY_WEIGHTS.latest * latestTopicAccuracy,
  );
  return Math.max(0, Math.min(100, raw));
}

export function advanceLeitnerBox(
  currentBox: 1 | 2 | 3 | 4 | 5 | undefined,
  correct: boolean,
  todayDay: number,
): { box: 1 | 2 | 3 | 4 | 5; dueDay: number; retired: boolean } {
  if (!correct) {
    return { box: 1, dueDay: todayDay, retired: false };
  }
  const prev = currentBox ?? 1;
  if (prev >= 5) {
    return { box: 5, dueDay: todayDay + (CONFIG.LEITNER_DAYS[4] ?? 21), retired: true };
  }
  const nextBox = (prev + 1) as 2 | 3 | 4 | 5;
  const interval = CONFIG.LEITNER_DAYS[nextBox - 1] ?? 1;
  return { box: nextBox, dueDay: todayDay + interval, retired: false };
}
