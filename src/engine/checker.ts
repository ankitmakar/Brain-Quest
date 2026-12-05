import { CONFIG } from './config';
import { gcd, reduceFraction } from './rng';
import { computeTotalPaidPenalty } from './scoring';
import type { AnswerSpec, PlayerInput, QuestionItem } from './types';

export interface GradeResult {
  correct: boolean;
  partial: boolean;
  rawPoints: number;
  earnedPoints: number;
  paidHintPenalty: number;
  correctDisplay: string;
  playerDisplay: string;
}

function normalizeText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/['’′"]/g, '')
    .replace(/[.,!?;:]+$/g, '')
    .replace(/\s+/g, ' ');
}

function parseNumericString(raw: string): number | null {
  const cleaned = raw.trim();
  if (!/^[-+]?\d+(\.\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

export function formatAnswerDisplay(item: QuestionItem): string {
  const ans: AnswerSpec = item.answer;
  switch (ans.kind) {
    case 'mcq': {
      const opt = item.options?.find((o) => o.id === ans.correct);
      return opt ? `${opt.id}: ${opt.text}` : ans.correct;
    }
    case 'multi':
      return ans.correct.join(', ');
    case 'numeric':
    case 'integer':
    case 'decimal2':
      return ans.unit ? `${ans.value} ${ans.unit}` : String(ans.value);
    case 'fraction':
      return ans.value;
    case 'text':
      return ans.display;
    case 'order':
      return ans.sequence
        .map((id) => item.items?.find((i) => i.id === id)?.text ?? id)
        .join(' → ');
    case 'match':
      return Object.entries(ans.pairs)
        .map(([l, r]) => {
          const lt = item.left?.find((x) => x.id === l)?.text ?? l;
          const rt = item.right?.find((x) => x.id === r)?.text ?? r;
          return `${lt} → ${rt}`;
        })
        .join('; ');
    case 'text_completion':
      return Object.values(ans.correct).join(' / ');
    case 'sim':
      return ans.unit ? `${ans.target} ${ans.unit}` : String(ans.target);
  }
}

export function formatPlayerDisplay(item: QuestionItem, input: PlayerInput): string {
  switch (input.kind) {
    case 'mcq': {
      const opt = item.options?.find((o) => o.id === input.optionId);
      return opt ? `${opt.id}: ${opt.text}` : input.optionId || '(none)';
    }
    case 'multi':
      return input.optionIds.length > 0 ? [...input.optionIds].sort().join(', ') : '(none)';
    case 'numeric':
      return input.value.trim() || '(empty)';
    case 'fraction':
      return `${input.numerator.trim()}/${input.denominator.trim()}`;
    case 'text':
      return input.value.trim() || '(empty)';
    case 'order':
      return input.sequence
        .map((id) => item.items?.find((i) => i.id === id)?.text ?? id)
        .join(' → ');
    case 'match':
      return Object.entries(input.pairs)
        .map(([l, r]) => {
          const lt = item.left?.find((x) => x.id === l)?.text ?? l;
          const rt = item.right?.find((x) => x.id === r)?.text ?? r;
          return `${lt} → ${rt}`;
        })
        .join('; ');
    case 'text_completion':
      return Object.values(input.values).join(' / ');
    case 'sim':
      return String(input.value);
  }
}

export function gradeChallenge(
  item: QuestionItem,
  input: PlayerInput,
  maxPoints: number,
  hintsRevealed: number,
): GradeResult {
  const ans = item.answer;
  let correct = false;
  let partial = false;
  let rawPoints = 0;

  if (ans.kind === 'mcq' && input.kind === 'mcq') {
    correct = input.optionId === ans.correct;
    rawPoints = correct ? maxPoints : 0;
  } else if (ans.kind === 'multi' && input.kind === 'multi') {
    const expected = new Set(ans.correct);
    const chosen = new Set(input.optionIds);
    const hasWrong = [...chosen].some((id) => !expected.has(id));
    if (!hasWrong && chosen.size > 0) {
      if (chosen.size === expected.size) {
        correct = true;
        rawPoints = maxPoints;
      } else if (item.stage === 'hell' || item.stage === 'nightmare') {
        partial = true;
        rawPoints = Math.floor((maxPoints * chosen.size) / expected.size);
      }
    }
  } else if (ans.kind === 'numeric' && input.kind === 'numeric') {
    const n = parseNumericString(input.value);
    if (n !== null) {
      correct = Math.abs(n - ans.value) <= ans.tolerance + 1e-9;
      rawPoints = correct ? maxPoints : 0;
    }
  } else if (ans.kind === 'integer' && input.kind === 'numeric') {
    const cleaned = input.value.trim();
    if (/^\d+$/.test(cleaned)) {
      const n = Number.parseInt(cleaned, 10);
      if (n >= 0 && n <= CONFIG.INTEGER_MAX) {
        correct = n === ans.value;
        rawPoints = correct ? maxPoints : 0;
      }
    }
  } else if (ans.kind === 'decimal2' && input.kind === 'numeric') {
    const n = parseNumericString(input.value);
    if (n !== null) {
      const tol = ans.tolerance > 0 ? ans.tolerance : CONFIG.DECIMAL2_TOLERANCE;
      correct = Math.abs(n - ans.value) <= tol + 1e-9;
      rawPoints = correct ? maxPoints : 0;
    }
  } else if (ans.kind === 'fraction' && input.kind === 'fraction') {
    const numStr = input.numerator.trim();
    const denStr = input.denominator.trim();
    if (/^-?\d+$/.test(numStr) && /^-?\d+$/.test(denStr)) {
      const num = Number.parseInt(numStr, 10);
      const den = Number.parseInt(denStr, 10);
      if (den !== 0) {
        const [expNStr, expDStr] = ans.value.split('/');
        const expN = Number.parseInt(expNStr ?? '0', 10);
        const expD = Number.parseInt(expDStr ?? '1', 10);
        const [rn, rd] = reduceFraction(num, den);
        const [ern, erd] = reduceFraction(expN, expD);
        const equivalent = rn === ern && rd === erd;
        const isSimplified = gcd(num, den) === 1 && den > 0;
        correct = equivalent && (!ans.mustSimplify || isSimplified);
        rawPoints = correct ? maxPoints : 0;
      }
    }
  } else if (ans.kind === 'text' && input.kind === 'text') {
    const normInput = normalizeText(input.value);
    correct = ans.accepted.some((acc) => normalizeText(acc) === normInput);
    rawPoints = correct ? maxPoints : 0;
  } else if (ans.kind === 'order' && input.kind === 'order') {
    correct =
      input.sequence.length === ans.sequence.length &&
      input.sequence.every((id, idx) => id === ans.sequence[idx]);
    rawPoints = correct ? maxPoints : 0;
  } else if (ans.kind === 'match' && input.kind === 'match') {
    const keys = Object.keys(ans.pairs);
    correct =
      keys.length === Object.keys(input.pairs).length &&
      keys.every((k) => input.pairs[k] === ans.pairs[k]);
    rawPoints = correct ? maxPoints : 0;
  } else if (ans.kind === 'text_completion' && input.kind === 'text_completion') {
    const keys = Object.keys(ans.correct);
    correct = keys.every((k) => input.values[k] === ans.correct[k]);
    rawPoints = correct ? maxPoints : 0;
  } else if (ans.kind === 'sim' && input.kind === 'sim') {
    correct = Math.abs(input.value - ans.target) <= ans.tolerance + 1e-9;
    rawPoints = correct ? maxPoints : 0;
  }

  // PRD §4.6: Paid costs are deducted only if answered correctly (or partial points earned); score never goes below 0.
  const paidHintPenalty =
    rawPoints > 0 ? computeTotalPaidPenalty(maxPoints, hintsRevealed) : 0;
  const earnedPoints = Math.max(0, rawPoints - paidHintPenalty);

  return {
    correct,
    partial,
    rawPoints,
    earnedPoints,
    paidHintPenalty,
    correctDisplay: formatAnswerDisplay(item),
    playerDisplay: formatPlayerDisplay(item, input),
  };
}

/**
 * PRD §4A.4 Exam Simulation marking (independent of game points).
 */
export function gradeExamItem(
  item: QuestionItem,
  input: PlayerInput | null,
): { score: number; maxScore: number; correct: boolean; wrong: boolean; skipped: boolean } {
  const isMulti = item.format === 'MULTI';
  const isIntOrDec =
    item.format === 'INTEGER' ||
    item.format === 'DECIMAL2' ||
    item.format === 'NUMERIC' ||
    item.format === 'FRACTION';
  const isUpsc = item.format === 'STATEMENTS';
  const isGre = item.format === 'TEXT_COMPLETION';

  const maxScore = isMulti || isIntOrDec || item.format === 'ASSERTION_REASON' ? 4 : isUpsc ? 2 : isGre ? 1 : 3;

  if (input === null) {
    return { score: 0, maxScore, correct: false, wrong: false, skipped: true };
  }

  if (isMulti && item.answer.kind === 'multi' && input.kind === 'multi') {
    const expected = new Set(item.answer.correct);
    const chosen = new Set(input.optionIds);
    if (chosen.size === 0) {
      return { score: 0, maxScore: 4, correct: false, wrong: false, skipped: true };
    }
    const hasWrong = [...chosen].some((id) => !expected.has(id));
    if (hasWrong) {
      return { score: -2, maxScore: 4, correct: false, wrong: true, skipped: false };
    }
    if (chosen.size === expected.size) {
      return { score: 4, maxScore: 4, correct: true, wrong: false, skipped: false };
    }
    // Partial JEE Advanced rule: +3 if 3 of 4, +2 if 2 of >=3, +1 otherwise
    return { score: chosen.size, maxScore: 4, correct: false, wrong: false, skipped: false };
  }

  const res = gradeChallenge(item, input, maxScore, 0);
  if (res.correct) {
    return { score: maxScore, maxScore, correct: true, wrong: false, skipped: false };
  }

  // Wrong answer penalty per §4A.4
  if (isIntOrDec || isGre) {
    return { score: 0, maxScore, correct: false, wrong: true, skipped: false };
  }
  if (isUpsc) {
    return { score: -0.66, maxScore: 2, correct: false, wrong: true, skipped: false };
  }
  return { score: -1, maxScore, correct: false, wrong: true, skipped: false };
}
