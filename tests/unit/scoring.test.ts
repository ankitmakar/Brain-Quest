import { describe, expect, it } from 'vitest';
import { gradeChallenge, gradeExamItem } from '../../src/engine/checker';
import {
  advanceLeitnerBox,
  computeFloorPercentTimes10,
  computeHintCostPoints,
  computeNewMastery,
  computeStars,
  formatPercentTimes10,
  isLevelPassed,
} from '../../src/engine/scoring';
import type { QuestionItem } from '../../src/engine/types';

describe('PRD §4.4 Exact Integer Pass Rule & Display', () => {
  it('AT-02: 398/500 (79.6%) fails standard 80% gate and displays 79.6%', () => {
    expect(isLevelPassed(398, 500, 80)).toBe(false);
    const pct10 = computeFloorPercentTimes10(398, 500);
    expect(pct10).toBe(796);
    expect(formatPercentTimes10(pct10)).toBe('79.6%');
  });

  it('79.99% never rounds up to 80.0%', () => {
    expect(isLevelPassed(7999, 10000, 80)).toBe(false);
    const pct10 = computeFloorPercentTimes10(7999, 10000);
    expect(formatPercentTimes10(pct10)).toBe('79.9%');
  });

  it('AT-03: 400/500 (80.0%) passes standard 80% gate', () => {
    expect(isLevelPassed(400, 500, 80)).toBe(true);
    expect(formatPercentTimes10(computeFloorPercentTimes10(400, 500))).toBe('80.0%');
  });

  it('AT-04: 1124/1250 (89.92%) fails Guardian 90% gate; 1125 passes', () => {
    expect(isLevelPassed(1124, 1250, 90)).toBe(false);
    expect(formatPercentTimes10(computeFloorPercentTimes10(1124, 1250))).toBe('89.9%');
    expect(isLevelPassed(1125, 1250, 90)).toBe(true);
  });

  it('Stars rule: 3 stars requires 100% with 0 paid hints (free hints do not cost stars)', () => {
    expect(computeStars(true, 100, 100, 0)).toBe(3);
    expect(computeStars(true, 100, 100, 1)).toBe(2);
    expect(computeStars(true, 90, 100, 0)).toBe(2);
    expect(computeStars(true, 80, 100, 0)).toBe(1);
    expect(computeStars(false, 79, 100, 0)).toBe(0);
  });
});

describe('PRD §4.6 Hint System & §4A.4 Partial Credit / Decimal2', () => {
  const hard25Item: QuestionItem = {
    id: 'TEST-HARD-25',
    kingdom: 'math',
    stage: 'nightmare',
    chapter: 7,
    topic: 'test.topic',
    tier: 9,
    format: 'INTEGER',
    difficulty: 'hard',
    prompt: 'Test?',
    answer: { kind: 'integer', value: 25, unit: '' },
    hints: ['h1', 'h2', 'h3', 'h4', 'h5'],
    explanation: 'exp',
    needs: ['paper'],
  };

  it('AT-26: Hints 1-2 free; hints 3,4,5 cost 2, 5, 10 on 25-pt challenge -> earns 8 pts', () => {
    expect(computeHintCostPoints(25, 1)).toBe(0);
    expect(computeHintCostPoints(25, 2)).toBe(0);
    expect(computeHintCostPoints(25, 3)).toBe(2);
    expect(computeHintCostPoints(25, 4)).toBe(5);
    expect(computeHintCostPoints(25, 5)).toBe(10);

    const res = gradeChallenge(hard25Item, { kind: 'numeric', value: '25' }, 25, 5);
    expect(res.correct).toBe(true);
    expect(res.paidHintPenalty).toBe(17);
    expect(res.earnedPoints).toBe(8);
  });

  it('AT-28: Paid hint then wrong answer scores 0 (never negative)', () => {
    const res = gradeChallenge(hard25Item, { kind: 'numeric', value: '99' }, 25, 3);
    expect(res.correct).toBe(false);
    expect(res.earnedPoints).toBe(0);
    expect(res.paidHintPenalty).toBe(0);
  });

  it('AT-20: MULTI partial credit floor(25 * 1 / 2) = 12, any wrong = 0', () => {
    const multiItem: QuestionItem = {
      ...hard25Item,
      format: 'MULTI',
      options: [
        { id: 'A', text: '1' },
        { id: 'B', text: '2' },
        { id: 'C', text: '3' },
        { id: 'D', text: '4' },
      ],
      answer: { kind: 'multi', correct: ['A', 'C'] },
    };
    const partial = gradeChallenge(multiItem, { kind: 'multi', optionIds: ['A'] }, 25, 0);
    expect(partial.partial).toBe(true);
    expect(partial.earnedPoints).toBe(12);

    const wrong = gradeChallenge(multiItem, { kind: 'multi', optionIds: ['A', 'B'] }, 25, 0);
    expect(wrong.earnedPoints).toBe(0);
  });

  it('AT-21: DECIMAL2 tolerance +/-0.01', () => {
    const decItem: QuestionItem = {
      ...hard25Item,
      format: 'DECIMAL2',
      answer: { kind: 'decimal2', value: 4.9, tolerance: 0.01, unit: '' },
    };
    expect(gradeChallenge(decItem, { kind: 'numeric', value: '4.89' }, 25, 0).correct).toBe(true);
    expect(gradeChallenge(decItem, { kind: 'numeric', value: '4.91' }, 25, 0).correct).toBe(true);
    expect(gradeChallenge(decItem, { kind: 'numeric', value: '4.88' }, 25, 0).correct).toBe(false);
  });

  it('AT-23: Exam Simulation negative marking grades independently', () => {
    const mcq: QuestionItem = {
      ...hard25Item,
      format: 'MCQ',
      options: [
        { id: 'A', text: '1' },
        { id: 'B', text: '2' },
      ],
      answer: { kind: 'mcq', correct: 'A' },
    };
    const wrong = gradeExamItem(mcq, { kind: 'mcq', optionId: 'B' });
    expect(wrong.score).toBe(-1);
    expect(wrong.wrong).toBe(true);
  });

  it('Mastery & Leitner box calculations', () => {
    expect(computeNewMastery(0, 100)).toBe(30);
    expect(computeNewMastery(50, 100)).toBe(65);
    const b2 = advanceLeitnerBox(1, true, 10);
    expect(b2).toEqual({ box: 2, dueDay: 11, retired: false });
    const reset = advanceLeitnerBox(4, false, 10);
    expect(reset).toEqual({ box: 1, dueDay: 10, retired: false });
  });
});
