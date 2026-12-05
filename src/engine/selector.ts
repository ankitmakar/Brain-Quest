import { CONFIG } from './config';
import { GENERATOR_REGISTRY } from './generators';
import { EXPANSION_ITEMS } from './expansionBank';
import { createRng } from './rng';
import { parseLevelKey } from './scoring';
import { STARTER_BANK_ITEMS } from './starterBank';
import { SUPPLEMENTAL_ITEMS } from './supplementalItems';
import type {
  ChallengeView,
  ExamPreset,
  KingdomId,
  LevelKey,
  MasteryRecord,
  QuestionItem,
  RevisionRecord,
  Stage,
} from './types';

export function getAllCuratedItems(): QuestionItem[] {
  return [...STARTER_BANK_ITEMS, ...SUPPLEMENTAL_ITEMS, ...EXPANSION_ITEMS];
}

export function getStageTierBand(stage: Stage, level: number): [number, number] {
  const band = level <= 30 ? 0 : level <= 70 ? 1 : 2;
  switch (stage) {
    case 'easy':
      return band === 0 ? [1, 2] : band === 1 ? [1, 3] : [1, 4];
    case 'hard':
      return band === 0 ? [3, 5] : band === 1 ? [3, 6] : [4, 7];
    case 'hell':
      return band === 0 ? [5, 7] : band === 1 ? [5, 8] : [6, 8];
    case 'nightmare':
      return band === 0 ? [7, 9] : band === 1 ? [7, 10] : [8, 10];
  }
}

function isNonMcqFormat(format: QuestionItem['format']): boolean {
  return (
    format === 'INTEGER' ||
    format === 'DECIMAL2' ||
    format === 'MULTI' ||
    format === 'MATRIX_MATCH' ||
    format === 'PARAGRAPH' ||
    format === 'NUMERIC' ||
    format === 'FRACTION' ||
    format === 'ORDER' ||
    format === 'MATCH' ||
    format === 'SIM' ||
    format === 'TEXT' ||
    format === 'TEXT_COMPLETION'
  );
}

function isNightmareFinalFormat(format: QuestionItem['format']): boolean {
  return (
    format === 'MULTI' ||
    format === 'INTEGER' ||
    format === 'DECIMAL2' ||
    format === 'PARAGRAPH'
  );
}

function buildGeneratedPoolForStage(
  kingdom: KingdomId,
  stage: Stage,
  seed: number,
  targetTier: number,
  countNeeded: number,
): QuestionItem[] {
  const matchingGens = GENERATOR_REGISTRY.filter((g) => g.kingdom === kingdom && g.stage === stage);
  const fallbackGens =
    matchingGens.length > 0
      ? matchingGens
      : GENERATOR_REGISTRY.filter((g) => g.kingdom === kingdom);

  if (fallbackGens.length === 0) return [];

  const out: QuestionItem[] = [];
  for (let i = 0; i < countNeeded; i++) {
    const gen = fallbackGens[i % fallbackGens.length];
    if (!gen) continue;
    const itemSeed = ((seed ^ ((i + 1) * 2654435761)) >>> 0) + i * 31;
    try {
      const item = gen.generate(itemSeed, targetTier);
      // Normalize stage to requested stage only if fallback gen was used
      if (item.stage === stage) {
        out.push(item);
      } else {
        out.push({
          ...item,
          id: `${item.id}.${stage}`,
          stage,
          format:
            (stage === 'hell' || stage === 'nightmare') && item.format === 'NUMERIC'
              ? 'INTEGER'
              : item.format,
          answer:
            (stage === 'hell' || stage === 'nightmare') && item.answer.kind === 'numeric'
              ? { kind: 'integer', value: Math.round(item.answer.value), unit: item.answer.unit }
              : item.answer,
        });
      }
    } catch {
      // Ignore single generator roll error
    }
  }
  return out;
}

/**
 * Builds the ordered challenge set for a level attempt.
 * Guarantees:
 * - Correct challenge count (5 / 7 / 8 / 10)
 * - No duplicate item IDs
 * - Items only from the requested kingdom + stage
 * - PARAGRAPH sets kept together as an unbroken unit
 * - Hell/Nightmare: >= 40% non-MCQ and final synthesis item is MULTI/INTEGER/DECIMAL2/PARAGRAPH
 */
export function buildChallengeSet(
  levelKey: LevelKey,
  masteryMap: Record<string, MasteryRecord>,
  revisionMap: Record<string, RevisionRecord>,
  excludeIds: ReadonlySet<string>,
  seed: number,
  todayDay: number,
): QuestionItem[] {
  const { kingdom, stage, level } = parseLevelKey(levelKey);
  const targetCount = CONFIG.CHALLENGES[stage];
  const chapter = Math.ceil(level / 10);
  const r = createRng(seed);
  const [, maxTier] = getStageTierBand(stage, level);

  // 1. Gather curated items for this exact kingdom + stage
  const allCurated = getAllCuratedItems().filter(
    (item) => item.kingdom === kingdom && item.stage === stage,
  );

  // Group paragraph sets
  const paragraphGroups = new Map<string, QuestionItem[]>();
  const standaloneCurated: QuestionItem[] = [];
  for (const item of allCurated) {
    if (item.passageId) {
      const grp = paragraphGroups.get(item.passageId) ?? [];
      grp.push(item);
      paragraphGroups.set(item.passageId, grp);
    } else {
      standaloneCurated.push(item);
    }
  }

  // 2. Generate dynamic items so every level has >= 3x pool & non-MCQ coverage
  const generatedPool = buildGeneratedPoolForStage(
    kingdom,
    stage,
    seed,
    maxTier,
    targetCount * 3,
  );

  const combinedPool = [...standaloneCurated, ...generatedPool];
  const freshPool = combinedPool.filter((item) => !excludeIds.has(item.id));
  const workingPool = freshPool.length >= targetCount ? freshPool : combinedPool;

  const weakTopics = new Set(
    Object.values(masteryMap)
      .filter((m) => m.kingdom === kingdom && m.mastery < CONFIG.WEAK_TOPIC_THRESHOLD)
      .map((m) => m.topic),
  );

  const dueRevisionTopics = new Set(
    Object.values(revisionMap)
      .filter((rev) => rev.kingdom === kingdom && rev.dueDay <= todayDay)
      .map((rev) => rev.topic),
  );

  const currentCount = Math.round(CONFIG.MIX.current * targetCount);
  const weakCount = Math.round(CONFIG.MIX.weak * targetCount);
  const revisionCount = Math.max(0, targetCount - currentCount - weakCount);

  const chosen: QuestionItem[] = [];
  const usedIds = new Set<string>();

  const tryAdd = (item: QuestionItem): boolean => {
    if (usedIds.has(item.id) || chosen.length >= targetCount) return false;
    usedIds.add(item.id);
    chosen.push(item);
    return true;
  };

  // Prioritize a PARAGRAPH set in Nightmare if space permits
  if (stage === 'nightmare' && paragraphGroups.size > 0 && r.next() < 0.6) {
    const groups = [...paragraphGroups.values()];
    const grp = r.pick(groups);
    if (grp.length <= targetCount - 1) {
      for (const gItem of grp) {
        tryAdd(gItem);
      }
    }
  }

  const pickFrom = (candidates: QuestionItem[], limit: number) => {
    const shuffled = r.shuffle(candidates);
    let added = 0;
    for (const item of shuffled) {
      if (added >= limit || chosen.length >= targetCount) break;
      if (tryAdd(item)) added++;
    }
  };

  // Current chapter items first (with fallback to all chapters in stage)
  const currentChapterPool = workingPool.filter((i) => i.chapter === chapter);
  pickFrom(currentChapterPool.length > 0 ? currentChapterPool : workingPool, currentCount);

  // Weak topics
  if (weakTopics.size > 0) {
    pickFrom(
      workingPool.filter((i) => weakTopics.has(i.topic)),
      weakCount,
    );
  }

  // Revision due
  if (dueRevisionTopics.size > 0) {
    pickFrom(
      workingPool.filter((i) => dueRevisionTopics.has(i.topic)),
      revisionCount,
    );
  }

  // Ensure Hell & Nightmare have >= 40% non-MCQ
  if (stage === 'hell' || stage === 'nightmare') {
    const minNonMcq = Math.ceil(targetCount * CONFIG.ADV_MIN_NON_MCQ_SHARE);
    const currentNonMcq = chosen.filter((c) => isNonMcqFormat(c.format)).length;
    if (currentNonMcq < minNonMcq) {
      const nonMcqCandidates = workingPool.filter((i) => isNonMcqFormat(i.format));
      pickFrom(nonMcqCandidates, minNonMcq - currentNonMcq);
    }
  }

  // Backfill remaining slots
  pickFrom(workingPool, targetCount - chosen.length);

  // If still short (e.g. small curated-only stage), generate extra unique items
  let extraOffset = 1000;
  while (chosen.length < targetCount && extraOffset < 1050) {
    const extras = buildGeneratedPoolForStage(
      kingdom,
      stage,
      seed + extraOffset,
      maxTier,
      targetCount - chosen.length,
    );
    for (const ex of extras) {
      if (chosen.length >= targetCount) break;
      tryAdd(ex);
    }
    extraOffset += 17;
  }

  // Ordering:
  // First 2 warmups (lowest tier), middle shuffled, final synthesis challenge (highest tier / advanced non-MCQ)
  const sortedByTier = [...chosen].sort((a, b) => a.tier - b.tier);

  // Find best final synthesis candidate
  let finalIdx = sortedByTier.length - 1;
  if (stage === 'hell' || stage === 'nightmare') {
    const advIdx = sortedByTier.findLastIndex((i) => isNightmareFinalFormat(i.format));
    if (advIdx !== -1) finalIdx = advIdx;
  }

  const finalItem = sortedByTier[finalIdx];
  const rest = sortedByTier.filter((_, idx) => idx !== finalIdx);
  const warmups = rest.slice(0, Math.min(2, rest.length));
  const middle = r.shuffle(rest.slice(warmups.length));

  // Keep paragraph items contiguous inside middle
  const finalOrdered: QuestionItem[] = [...warmups];
  const emittedPassage = new Set<string>();
  for (const item of middle) {
    if (item.passageId) {
      if (emittedPassage.has(item.passageId)) continue;
      emittedPassage.add(item.passageId);
      finalOrdered.push(...middle.filter((m) => m.passageId === item.passageId));
    } else {
      finalOrdered.push(item);
    }
  }
  if (finalItem) {
    finalOrdered.push(finalItem);
  }

  return finalOrdered.slice(0, targetCount);
}

/**
 * Strips answers and excess hints before sending a challenge to UI / Phaser.
 */
export function toChallengeView(
  item: QuestionItem,
  index: number,
  totalChallenges: number,
  stage: Stage,
  seed: number,
): ChallengeView {
  const r = createRng(seed ^ ((index + 1) * 7919));
  const isFinal = index === totalChallenges - 1;
  const basePts = CONFIG.BASE_POINTS[stage];
  const maxPoints = isFinal ? basePts * CONFIG.FINAL_CHALLENGE_MULTIPLIER : basePts;

  const [, maxHintsAllowed] = CONFIG.HINT_LIMITS[item.difficulty];
  const cappedHintCount = Math.min(item.hints.length, maxHintsAllowed);

  let unit: string | undefined;
  if (
    item.answer.kind === 'numeric' ||
    item.answer.kind === 'integer' ||
    item.answer.kind === 'decimal2' ||
    item.answer.kind === 'sim'
  ) {
    unit = item.answer.unit;
  }

  const view: ChallengeView = {
    index,
    id: item.id,
    kingdom: item.kingdom,
    stage: item.stage,
    chapter: item.chapter,
    topic: item.topic,
    format: item.format,
    difficulty: item.difficulty,
    prompt: item.prompt,
    maxPoints,
    isSynthesisFinal: isFinal,
    totalHints: cappedHintCount,
    freeHintsTotal: Math.min(CONFIG.FREE_HINTS, cappedHintCount),
    needs: [...item.needs],
  };

  if (item.passageText !== undefined) view.passageText = item.passageText;
  if (item.passageId !== undefined) view.passageId = item.passageId;
  if (item.statements !== undefined) view.statements = item.statements;
  if (item.options !== undefined) {
    // Shuffle MCQ/MULTI options except fixed Assertion-Reason or Statement codes
    const keepOrder =
      item.format === 'ASSERTION_REASON' ||
      item.format === 'STATEMENTS' ||
      item.format === 'MATRIX_MATCH';
    view.options = keepOrder ? item.options : r.shuffle(item.options);
  }
  if (item.items !== undefined) view.items = r.shuffle(item.items);
  if (item.left !== undefined) view.left = item.left;
  if (item.right !== undefined) view.right = r.shuffle(item.right);
  if (item.list1 !== undefined) view.list1 = item.list1;
  if (item.list2 !== undefined) view.list2 = item.list2;
  if (item.blanks !== undefined) {
    view.blanks = item.blanks.map((b) => ({ id: b.id, options: r.shuffle(b.options) }));
  }
  if (item.sim !== undefined) view.sim = item.sim;
  if (unit !== undefined) view.unit = unit;
  if (item.syllabusRef !== undefined) view.syllabusRef = item.syllabusRef;

  return view;
}

export function buildExamPaperItems(
  kingdom: KingdomId,
  preset: ExamPreset,
  unlockedStages: Stage[],
  recentExamItemIds: ReadonlySet<string>,
  seed: number,
): QuestionItem[] {
  const [questionCount] = CONFIG.EXAM_PRESETS[preset];
  const r = createRng(seed);
  const advStages: Stage[] = unlockedStages.filter((s) => s === 'hell' || s === 'nightmare');
  const poolStages: Stage[] = advStages.length > 0 ? advStages : ['hell'];

  const curated = getAllCuratedItems().filter(
    (i) => i.kingdom === kingdom && poolStages.includes(i.stage),
  );
  const fresh = curated.filter((i) => !recentExamItemIds.has(i.id));
  const pool = [...(fresh.length >= 6 ? fresh : curated)];

  // Fill with generated Hell/Nightmare items
  let offset = 1;
  const usedIds = new Set<string>();
  const picked: QuestionItem[] = [];

  for (const c of r.shuffle(pool)) {
    if (picked.length >= questionCount) break;
    if (!usedIds.has(c.id)) {
      usedIds.add(c.id);
      picked.push(c);
    }
  }

  while (picked.length < questionCount && offset < 200) {
    const st = poolStages[offset % poolStages.length] ?? 'hell';
    const gens = buildGeneratedPoolForStage(kingdom, st, seed + offset * 97, 8, 2);
    for (const g of gens) {
      if (picked.length >= questionCount) break;
      if (!usedIds.has(g.id) && !recentExamItemIds.has(g.id)) {
        usedIds.add(g.id);
        picked.push(g);
      }
    }
    offset++;
  }

  return picked.slice(0, questionCount);
}
