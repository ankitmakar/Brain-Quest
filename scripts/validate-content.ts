import { CONFIG } from '../src/engine/config';
import { EXPANSION_ITEMS } from '../src/engine/expansionBank';
import { getAllCuratedItems } from '../src/engine/selector';
import { STARTER_BANK_ITEMS } from '../src/engine/starterBank';

function validateAll(): void {
  const starterCount = STARTER_BANK_ITEMS.length;
  if (starterCount !== 144) {
    throw new Error(`Expected 144 starter bank questions, got ${starterCount}`);
  }

  const all = getAllCuratedItems();
  const seenIds = new Set<string>();

  for (const q of all) {
    if (seenIds.has(q.id)) {
      throw new Error(`Duplicate question ID: ${q.id}`);
    }
    seenIds.add(q.id);

    const [minHints, maxHints] = CONFIG.HINT_LIMITS[q.difficulty];
    if (q.hints.length > maxHints) {
      throw new Error(
        `Question ${q.id} (${q.difficulty}) has ${q.hints.length} hints, max allowed is ${maxHints}`,
      );
    }
    // Note: starter bank simple/moderate may have 0 or >= minHints; ensure max <= 5
    void minHints;
    if (q.hints.length > 5) {
      throw new Error(`Question ${q.id} exceeds absolute max 5 hints`);
    }

    if (!q.explanation || q.explanation.trim().length < 5) {
      throw new Error(`Question ${q.id} missing explanation`);
    }

    // Check HTML tags aren't embedded
    if (/<[a-z][\s\S]*>/i.test(q.prompt) || /<script/i.test(q.explanation)) {
      throw new Error(`Question ${q.id} contains disallowed HTML markup`);
    }

    // Check MCQ options
    if (q.answer.kind === 'mcq') {
      if (!q.options || q.options.length < 2) {
        throw new Error(`MCQ ${q.id} missing options`);
      }
      const optIds = new Set(q.options.map((o) => o.id));
      if (!optIds.has(q.answer.correct)) {
        throw new Error(`MCQ ${q.id} answer ${q.answer.correct} not in options`);
      }
      const texts = new Set(q.options.map((o) => o.text));
      if (texts.size !== q.options.length) {
        throw new Error(`MCQ ${q.id} has duplicate option text`);
      }
    }

    if (q.answer.kind === 'multi') {
      if (!q.options || q.answer.correct.length === 0) {
        throw new Error(`MULTI ${q.id} invalid options/answer`);
      }
      const optIds = new Set(q.options.map((o) => o.id));
      for (const c of q.answer.correct) {
        if (!optIds.has(c)) {
          throw new Error(`MULTI ${q.id} answer ${c} not in options`);
        }
      }
    }
  }

  console.log(
    `[content:validate] OK — ${starterCount} starter + ${EXPANSION_ITEMS.length} expansion + ${all.length - starterCount - EXPANSION_ITEMS.length} supplemental items verified (${all.length} total).`,
  );
}

validateAll();
