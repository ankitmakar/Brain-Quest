import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/engine/config';
import { GENERATOR_REGISTRY } from '../../src/engine/generators';
import { KINGDOM_ORDER, STAGE_ORDER } from '../../src/engine/kingdoms';
import { formatLevelKey } from '../../src/engine/scoring';
import { buildChallengeSet, toChallengeView } from '../../src/engine/selector';

describe('AT-07, AT-19, AT-22 & S09: Adaptive Selector & Generators', () => {
  it('Produces exact challenge counts with no duplicates across all 9 Kingdoms and 4 Stages', () => {
    for (const k of KINGDOM_ORDER) {
      for (const s of STAGE_ORDER) {
        const key = formatLevelKey(k, s, 45);
        const set = buildChallengeSet(key, {}, {}, new Set(), 98765, 100);
        expect(set.length).toBe(CONFIG.CHALLENGES[s]);
        const ids = new Set(set.map((q) => q.id));
        expect(ids.size).toBe(set.length);

        for (const item of set) {
          expect(item.kingdom).toBe(k);
          expect(item.stage).toBe(s);
        }

        if (s === 'hell' || s === 'nightmare') {
          const nonMcqCount = set.filter((i) => i.format !== 'MCQ').length;
          expect(nonMcqCount / set.length).toBeGreaterThanOrEqual(CONFIG.ADV_MIN_NON_MCQ_SHARE);
        }
      }
    }
  });

  it('S09: ChallengeView strips answer keys and caps hints', () => {
    const key = formatLevelKey('math', 'nightmare', 100);
    const set = buildChallengeSet(key, {}, {}, new Set(), 4242, 100);
    set.forEach((item, idx) => {
      const view = toChallengeView(item, idx, set.length, 'nightmare', 4242);
      const serialized = JSON.stringify(view);
      expect(serialized).not.toContain('"answer"');
      expect(serialized).not.toContain('"explanation"');
      expect(view.totalHints).toBeLessThanOrEqual(5);
    });
  });

  it('All seeded generators pass 500 seeds each without throwing or duplicate options', () => {
    for (const gen of GENERATOR_REGISTRY) {
      for (let s = 1; s <= 500; s++) {
        const item = gen.generate(s, ((s - 1) % 10) + 1);
        expect(item.id).toContain(gen.id);
        if (item.options) {
          const texts = new Set(item.options.map((o) => o.text));
          expect(texts.size).toBe(item.options.length);
        }
      }
    }
  });
});
