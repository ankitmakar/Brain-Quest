import { describe, expect, it } from 'vitest';
import { gradeChallenge } from '../../src/engine/checker';
import { CONFIG } from '../../src/engine/config';
import { EXPANSION_ITEMS } from '../../src/engine/expansionBank';
import { getAllCuratedItems } from '../../src/engine/selector';
import { STARTER_BANK_ITEMS } from '../../src/engine/starterBank';
import type { PlayerInput, QuestionItem } from '../../src/engine/types';

function makeCorrectInput(item: QuestionItem): PlayerInput {
  const ans = item.answer;
  switch (ans.kind) {
    case 'mcq':
      return { kind: 'mcq', optionId: ans.correct };
    case 'multi':
      return { kind: 'multi', optionIds: [...ans.correct] };
    case 'numeric':
    case 'integer':
    case 'decimal2':
      return { kind: 'numeric', value: String(ans.value) };
    case 'fraction': {
      const [n, d] = ans.value.split('/');
      return { kind: 'fraction', numerator: n ?? '0', denominator: d ?? '1' };
    }
    case 'text':
      return { kind: 'text', value: ans.accepted[0] ?? ans.display };
    case 'order':
      return { kind: 'order', sequence: [...ans.sequence] };
    case 'match':
      return { kind: 'match', pairs: { ...ans.pairs } };
    case 'text_completion':
      return { kind: 'text_completion', values: { ...ans.correct } };
    case 'sim':
      return { kind: 'sim', value: ans.target };
  }
}

function makeWrongInput(item: QuestionItem): PlayerInput {
  const ans = item.answer;
  switch (ans.kind) {
    case 'mcq': {
      const wrong = item.options?.find((o) => o.id !== ans.correct)?.id ?? 'ZZ';
      return { kind: 'mcq', optionId: wrong };
    }
    case 'multi': {
      const wrong = item.options?.find((o) => !ans.correct.includes(o.id))?.id ?? 'ZZ';
      return { kind: 'multi', optionIds: [wrong] };
    }
    case 'numeric':
    case 'integer':
    case 'decimal2':
      return { kind: 'numeric', value: String(ans.value + 99) };
    case 'fraction':
      return { kind: 'fraction', numerator: '99', denominator: '101' };
    case 'text':
      return { kind: 'text', value: '__wrong_answer__' };
    case 'order':
      return { kind: 'order', sequence: [...ans.sequence].reverse() };
    case 'match':
      return { kind: 'match', pairs: {} };
    case 'text_completion':
      return { kind: 'text_completion', values: {} };
    case 'sim':
      return { kind: 'sim', value: ans.target + 999 };
  }
}

describe('AT-25 & AT-31: Golden Question Bank (144 Starter + Supplemental)', () => {
  it('Loads exactly 144 starter bank questions', () => {
    expect(STARTER_BANK_ITEMS.length).toBe(144);
  });

  it('Loads the expansion packs with at least one question per Kingdom and Stage', () => {
    expect(EXPANSION_ITEMS.length).toBe(108);
    const cells = new Set(EXPANSION_ITEMS.map((q) => `${q.kingdom}:${q.stage}`));
    expect(cells.size).toBe(36);
  });

  it('Has no duplicate question IDs across all curated sources', () => {
    const ids = getAllCuratedItems().map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('Grades every curated question key as correct and distractor as incorrect', () => {
    const all = getAllCuratedItems();
    for (const q of all) {
      const basePts = CONFIG.BASE_POINTS[q.stage];
      const right = gradeChallenge(q, makeCorrectInput(q), basePts, 0);
      expect(right.correct, `Expected ${q.id} to grade correct`).toBe(true);
      expect(right.earnedPoints).toBe(basePts);

      const wrong = gradeChallenge(q, makeWrongInput(q), basePts, 0);
      expect(wrong.correct, `Expected distractor for ${q.id} to fail`).toBe(false);
      expect(wrong.earnedPoints).toBe(0);

      const [, maxHints] = CONFIG.HINT_LIMITS[q.difficulty];
      expect(q.hints.length).toBeLessThanOrEqual(maxHints);
      expect(q.hints.length).toBeLessThanOrEqual(5);
    }
  });
});
