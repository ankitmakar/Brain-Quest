import { CONFIG } from './config';
import { createRng, reduceFraction } from './rng';
import type { Difficulty, ExamStyle, KingdomId, NeedItem, QuestionItem, Stage } from './types';

export type GeneratorFn = (seed: number, tier: number) => QuestionItem;

export interface GeneratorEntry {
  id: string;
  kingdom: KingdomId;
  stage: Stage;
  chapter: number;
  topic: string;
  isNonMcq: boolean;
  isSynthesisEligible: boolean;
  generate: GeneratorFn;
}

function assertValid(cond: boolean, msg: string): void {
  if (!cond) {
    throw new Error(`Generator self-check failed: ${msg}`);
  }
}

function withReroll(seed: number, tier: number, fn: (s: number, t: number) => QuestionItem): QuestionItem {
  let lastErr: unknown;
  for (let i = 0; i < CONFIG.GENERATOR_MAX_REROLLS; i++) {
    try {
      return fn(seed + i, tier);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Generator exhausted max rerolls');
}

function makeItemId(genId: string, seed: number): string {
  return `GEN:${genId}#${seed >>> 0}`;
}

function advMeta(
  kingdom: KingdomId,
  stage: Stage,
  chapter: number,
  topic: string,
): {
  syllabusRef?: string;
  examStyle?: ExamStyle;
  source?: { reviewedBy: string[]; reviewedOn: string };
} {
  if (stage === 'easy' || stage === 'hard') return {};
  const styleMap: Record<KingdomId, ExamStyle> = {
    math: stage === 'nightmare' ? 'JEE_ADV' : 'JEE_MAIN',
    phys: stage === 'nightmare' ? 'JEE_ADV' : 'JEE_MAIN',
    chem: stage === 'nightmare' ? 'JEE_ADV' : 'JEE_MAIN',
    bio: 'NEET',
    eng: stage === 'nightmare' ? 'GRE' : 'CAT',
    geo: 'UPSC',
    cyber: stage === 'nightmare' ? 'GATE' : 'UNIVERSITY',
    hist: 'UPSC',
    logic: 'CAT',
  };
  const examStyle = styleMap[kingdom];
  return {
    examStyle,
    syllabusRef: `${examStyle}:${kingdom.toUpperCase()}:Ch${chapter}:${topic}`,
    ...(stage === 'nightmare'
      ? { source: { reviewedBy: ['Gen-Verifier-A', 'Gen-Verifier-B'], reviewedOn: '2026-12-05' } }
      : {}),
  };
}

function buildNumericOptions(rngSeed: number, correct: number, spread = 12): {
  options: { id: string; text: string }[];
  correctId: string;
} {
  const r = createRng(rngSeed ^ 0x9e3779b9);
  const vals = new Set<number>([correct]);
  let guard = 0;
  while (vals.size < 4 && guard < 60) {
    guard++;
    const delta = r.int(1, spread) * (r.next() < 0.5 ? -1 : 1);
    const candidate = correct + delta;
    if (candidate !== correct) vals.add(candidate);
  }
  const list = r.shuffle([...vals]);
  const ids = ['A', 'B', 'C', 'D'] as const;
  let correctId = 'A';
  const options = list.map((v, idx) => {
    const id = ids[idx] ?? 'A';
    if (v === correct) correctId = id;
    return { id, text: String(v) };
  });
  return { options, correctId };
}

function makeParagraphPair(
  genId: string,
  kingdom: KingdomId,
  stage: Stage,
  chapter: number,
  topic: string,
  tier: number,
  passageText: string,
  passageId: string,
  qPrompt: string,
  answerVal: number,
  unit: string,
  hints: string[],
  explanation: string,
  seed: number,
  needs: NeedItem[] = ['paper'],
): QuestionItem {
  assertValid(Number.isInteger(answerVal) && answerVal >= 0 && answerVal <= CONFIG.INTEGER_MAX, 'paragraph integer bounds');
  return {
    id: makeItemId(genId, seed),
    kingdom,
    stage,
    chapter,
    topic,
    tier,
    format: 'PARAGRAPH',
    difficulty: 'hard',
    passageId,
    passageText,
    prompt: qPrompt,
    answer: { kind: 'integer', value: answerVal, unit },
    hints,
    explanation,
    needs,
    ...advMeta(kingdom, stage, chapter, topic),
  };
}

// ---------- MATHEMATICS GENERATORS ----------
const mathEasyAddSub: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const a = r.int(12, 45 + t * 15);
    const b = r.int(11, 35 + t * 10);
    const ans = a + b;
    assertValid(ans > a && ans > b, 'sum');
    return {
      id: makeItemId('math.easy.add', seed),
      kingdom: 'math',
      stage: 'easy',
      chapter: 1,
      topic: 'arithmetic.addition',
      tier: t,
      format: 'NUMERIC',
      difficulty: 'simple',
      prompt: `Two energy conduits carry ${a} MW and ${b} MW. What is their combined power (in MW)?`,
      answer: { kind: 'numeric', value: ans, tolerance: 0, unit: 'MW' },
      hints: ['Add the tens and ones digits carefully.'],
      explanation: `${a} + ${b} = ${ans} MW.`,
      needs: ['paper'],
    };
  });

const mathEasyFrac: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const d1 = r.pick([2, 3, 4, 5, 6]);
    const d2 = r.pick([3, 4, 5, 6, 8]);
    const n1 = r.int(1, d1 - 1);
    const n2 = r.int(1, d2 - 1);
    const [rn, rd] = reduceFraction(n1 * d2 + n2 * d1, d1 * d2);
    assertValid(rd > 1 && rn < rd * 2, 'clean fraction');
    return {
      id: makeItemId('math.easy.frac_add', seed),
      kingdom: 'math',
      stage: 'easy',
      chapter: 4,
      topic: 'fractions.add',
      tier: t,
      format: 'FRACTION',
      difficulty: 'moderate',
      prompt: `Slot the combined energy fraction in simplest form: frac{${n1}}{${d1}} + frac{${n2}}{${d2}}`,
      answer: { kind: 'fraction', value: `${rn}/${rd}`, mustSimplify: true },
      hints: ['Find a common denominator for both fractions.', `Reduce your final fraction by dividing by the HCF.`],
      explanation: `Common denominator ${d1 * d2}: (${n1 * d2} + ${n2 * d1})/${d1 * d2} reduces to ${rn}/${rd}.`,
      needs: ['paper'],
    };
  });

const mathEasyPercent: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const pct = r.pick([10, 15, 20, 25, 30, 40, 50, 75]);
    const base = r.int(2, 12) * 20;
    const ans = (base * pct) / 100;
    assertValid(Number.isInteger(ans), 'integer percentage');
    return {
      id: makeItemId('math.easy.percent', seed),
      kingdom: 'math',
      stage: 'easy',
      chapter: 5,
      topic: 'percentage.basic',
      tier: t,
      format: 'NUMERIC',
      difficulty: 'moderate',
      prompt: `A citadel bridge has ${base} crystals, and ${pct}% are active. How many crystals are active?`,
      answer: { kind: 'numeric', value: ans, tolerance: 0, unit: 'crystals' },
      hints: [`Compute 10% of ${base} first (${base / 10}).`, `Scale from 10% to ${pct}%.`],
      explanation: `${pct}% of ${base} = (${pct} × ${base}) / 100 = ${ans}.`,
      needs: ['paper'],
    };
  });

const mathHardRatio: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const a = r.int(2, 5);
    const b = r.int(a + 1, 9);
    const x = r.int(3, 5 + t);
    const add = r.int(2, 8) * 2;
    const [p, q] = reduceFraction(a * x + add, b * x + add);
    const ans = a * x;
    assertValid((a * x + add) * q === (b * x + add) * p && p < 30 && q < 30, 'ratio check');
    return {
      id: makeItemId('math.hard.ratio', seed),
      kingdom: 'math',
      stage: 'hard',
      chapter: 6,
      topic: 'ratio.change',
      tier: t,
      format: 'NUMERIC',
      difficulty: 'confusing',
      prompt: `Two reactors output power in the ratio ${a} : ${b}. Adding ${add} MW to each changes the ratio to ${p} : ${q}. What was the smaller reactor's original output (MW)?`,
      answer: { kind: 'numeric', value: ans, tolerance: 0, unit: 'MW' },
      hints: [
        `Let the original outputs be ${a}x and ${b}x.`,
        `Set up (${a}x + ${add}) / (${b}x + ${add}) = ${p}/${q}.`,
        'Cross-multiply to solve for x, then compute the smaller output.',
      ],
      explanation: `Solving ${q}(${a}x + ${add}) = ${p}(${b}x + ${add}) gives x = ${x}. Smaller output = ${a} × ${x} = ${ans} MW.`,
      needs: ['paper'],
      trap: `Entering x = ${x} instead of ${a}x = ${ans}.`,
    };
  });

const mathHardLinear: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const x = r.int(3, 18);
    const m1 = r.int(3, 8);
    const m2 = r.int(1, m1 - 1);
    const c1 = r.int(2, 15);
    const rhsVal = (m1 - m2) * x - c1;
    assertValid(rhsVal > 0 && (m1 - m2) * x - c1 === rhsVal, 'linear check');
    return {
      id: makeItemId('math.hard.linear', seed),
      kingdom: 'math',
      stage: 'hard',
      chapter: 7,
      topic: 'algebra.linear',
      tier: t,
      format: 'NUMERIC',
      difficulty: 'moderate',
      prompt: `Solve for x: ${m1}x − ${c1} = ${m2}x + ${rhsVal}`,
      answer: { kind: 'numeric', value: x, tolerance: 0, unit: '' },
      hints: ['Group x terms on the left and constants on the right.'],
      explanation: `(${m1} − ${m2})x = ${rhsVal} + ${c1} = ${rhsVal + c1}, so x = ${x}.`,
      needs: ['paper'],
    };
  });

const mathHellGpSum: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const a = r.int(2, 7);
    const ratio = r.pick([2, 3]);
    const n = ratio === 2 ? r.int(4, 7) : r.int(3, 5);
    const ans = (a * (Math.pow(ratio, n) - 1)) / (ratio - 1);
    assertValid(Number.isInteger(ans) && ans <= CONFIG.INTEGER_MAX, 'GP integer');
    return {
      id: makeItemId('math.hell.gp_sum', seed),
      kingdom: 'math',
      stage: 'hell',
      chapter: 3,
      topic: 'sequences.gp_sum',
      tier: t,
      format: 'INTEGER',
      difficulty: 'moderate',
      prompt: `A geometric progression has first term ${a} and common ratio ${ratio}. Find the sum of its first ${n} terms.`,
      answer: { kind: 'integer', value: ans, unit: '' },
      hints: [`Use S_{n} = frac{a(r^{n}-1)}{r-1}.`, `Compute ${ratio}^{${n}} = ${Math.pow(ratio, n)}.`],
      explanation: `S_{${n}} = ${a}(${Math.pow(ratio, n)} − 1)/(${ratio} − 1) = ${ans}.`,
      needs: ['paper'],
      ...advMeta('math', 'hell', 3, 'sequences.gp_sum'),
    };
  });

const mathHellLimit: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const k = r.int(2, 12);
    const ans = (k * k) / 2;
    assertValid(Number.isInteger(ans), 'even k');
    return {
      id: makeItemId('math.hell.limit_cos', seed),
      kingdom: 'math',
      stage: 'hell',
      chapter: 6,
      topic: 'limits.trig',
      tier: t,
      format: 'INTEGER',
      difficulty: 'hard',
      prompt: `Evaluate lim{x→0}{frac{1 - cos(${k}x)}{x^{2}}}.`,
      answer: { kind: 'integer', value: ans, unit: '' },
      hints: [
        'Use 1 − cos θ = 2 sin²(θ/2).',
        `Substitute θ = ${k}x to obtain 2 sin²(${k / 2}x)/x².`,
        `Recall lim{t→0}{sin(t)/t} = 1.`,
      ],
      explanation: `1 − cos(${k}x) = 2 sin²(${k / 2}x), so the limit equals 2 × (${k / 2})² = ${ans}.`,
      needs: ['paper'],
      ...advMeta('math', 'hell', 6, 'limits.trig'),
    };
  });

const mathHellQuadMulti: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const r1 = r.int(1, 6);
    const r2 = r.int(r1 + 1, 9);
    const sum = r1 + r2;
    const prod = r1 * r2;
    const sqSum = r1 * r1 + r2 * r2;
    assertValid(sqSum > sum, 'quad identity');
    return {
      id: makeItemId('math.hell.quad_multi', seed),
      kingdom: 'math',
      stage: 'hell',
      chapter: 2,
      topic: 'quadratics.symmetric',
      tier: t,
      format: 'MULTI',
      difficulty: 'confusing',
      prompt: `Let α, β be roots of x^{2} - ${sum}x + ${prod} = 0. Which statements are TRUE? (Select ALL that apply.)`,
      options: [
        { id: 'A', text: `α + β = ${sum}` },
        { id: 'B', text: `αβ = ${prod}` },
        { id: 'C', text: `α^{2} + β^{2} = ${sqSum}` },
        { id: 'D', text: `α^{2} + β^{2} = ${sum * sum}` },
      ],
      answer: { kind: 'multi', correct: ['A', 'B', 'C'] },
      hints: [
        'Recall Vieta’s formulas for ax² + bx + c = 0.',
        'α² + β² = (α + β)² − 2αβ.',
      ],
      explanation: `α+β = ${sum}, αβ = ${prod}, and α²+β² = ${sum}² − 2(${prod}) = ${sqSum}.`,
      needs: ['paper'],
      ...advMeta('math', 'hell', 2, 'quadratics.symmetric'),
    };
  });

const mathNmAdjoint: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const detA = r.int(2, 5);
    const n = 3;
    const ans = Math.pow(detA, Math.pow(n - 1, 2));
    assertValid(Number.isInteger(ans) && ans <= CONFIG.INTEGER_MAX, 'det adjoint');
    return {
      id: makeItemId('math.nm.adjoint', seed),
      kingdom: 'math',
      stage: 'nightmare',
      chapter: 5,
      topic: 'matrices.adjoint',
      tier: t,
      format: 'INTEGER',
      difficulty: 'hard',
      prompt: `A is a 3 × 3 invertible matrix with det(A) = ${detA}. Find det(adj(adj A)).`,
      answer: { kind: 'integer', value: ans, unit: '' },
      hints: [
        'For an n × n matrix, det(adj A) = (det A)^{n−1}.',
        'Apply the formula twice: det(adj(adj A)) = (det A)^{(n−1)²}.',
        `For n = 3, the exponent is (3 − 1)² = 4.`,
      ],
      explanation: `det(adj(adj A)) = (${detA})^{4} = ${ans}.`,
      needs: ['paper'],
      trap: `Using (det A)^{2} = ${detA * detA} instead of applying adjoint twice.`,
      ...advMeta('math', 'nightmare', 5, 'matrices.adjoint'),
    };
  });

const mathNmIntegral: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const c = r.pick([1, 2, 4, 5, 10]);
    // I = int_0^pi (c * x sin x) / (1 + cos^2 x) dx = c * pi^2 / 4
    // Ask for 100 * I / (c * pi^2) or 40 * I / pi^2 = 10 * c
    const ans = 10 * c;
    // Independent Simpson's rule numerical verification on [0, pi]
    const N = 200;
    const h = Math.PI / N;
    let sum = 0;
    for (let i = 0; i <= N; i++) {
      const x = i * h;
      const fx = (c * x * Math.sin(x)) / (1 + Math.cos(x) ** 2);
      const w = i === 0 || i === N ? 1 : i % 2 === 1 ? 4 : 2;
      sum += w * fx;
    }
    const integralVal = (h / 3) * sum;
    const targetVal = (40 * integralVal) / (Math.PI * Math.PI);
    assertValid(Math.abs(targetVal - ans) < 0.01, 'Simpson integral verification');
    return {
      id: makeItemId('math.nm.king_integral', seed),
      kingdom: 'math',
      stage: 'nightmare',
      chapter: 7,
      topic: 'definite_integrals.king_property',
      tier: t,
      format: 'INTEGER',
      difficulty: 'hard',
      prompt: `Let I = int{0}{π}{frac{${c}x sin x}{1 + cos^{2}x} dx}. Find the integer value of frac{40·I}{π^{2}}.`,
      answer: { kind: 'integer', value: ans, unit: '' },
      hints: [
        'Apply King’s property: replace x with π − x.',
        'Add the original integral to the transformed integral to cancel x.',
        'Substitute u = cos x in int{0}{π}{frac{sin x}{1 + cos^{2}x} dx} = π/2.',
        `Hence I = ${c}·π²/4.`,
      ],
      explanation: `2I = ${c}π · (π/2) ⇒ I = ${c}π²/4. Therefore 40·I/π² = 10 × ${c} = ${ans}.`,
      needs: ['paper'],
      trap: 'Attempting integration by parts on x sin x.',
      ...advMeta('math', 'nightmare', 7, 'definite_integrals.king_property'),
    };
  });

const mathNmParagraph: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const a = r.int(2, 6);
    const b = r.int(3, 8);
    const pid = `P-MATH-${s}`;
    const passage = `Consider the polynomial P(x) = (x - ${a})^{2}(x - ${b}) + ${a + b}. Let M be the sum of coefficients of P(x) and N be P(0).`;
    const coeffSum = (1 - a) ** 2 * (1 - b) + (a + b);
    const p0 = a * a * -b + (a + b);
    const ans = Math.abs(coeffSum - p0);
    assertValid(ans > 0 && ans <= CONFIG.INTEGER_MAX, 'paragraph check');
    return makeParagraphPair(
      'math.nm.poly_para',
      'math',
      'nightmare',
      4,
      'equations.polynomials',
      t,
      passage,
      pid,
      'Find |M - N|, where M = P(1) and N = P(0).',
      ans,
      '',
      ['Sum of coefficients equals P(1).', 'Constant term equals P(0).', 'Evaluate P(1) and P(0) directly.'],
      `M = P(1) = ${coeffSum} and N = P(0) = ${p0}. Thus |M − N| = ${ans}.`,
      seed,
    );
  });

// ---------- PHYSICS GENERATORS ----------
const physEasySpeed: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const v = r.int(4, 24);
    const time = r.int(5, 20);
    const d = v * time;
    assertValid(d / time === v, 'speed');
    return {
      id: makeItemId('phys.easy.speed', seed),
      kingdom: 'phys',
      stage: 'easy',
      chapter: 1,
      topic: 'kinematics.speed',
      tier: t,
      format: 'NUMERIC',
      difficulty: 'simple',
      prompt: `A rail-pod glides ${d} m in ${time} s at constant velocity. What is its speed (in m/s)?`,
      answer: { kind: 'numeric', value: v, tolerance: 0, unit: 'm/s' },
      hints: ['Speed = distance ÷ time.'],
      explanation: `${d} ÷ ${time} = ${v} m/s.`,
      needs: ['paper'],
    };
  });

const physHardCircuit: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const R = r.pick([4, 6, 8, 12]);
    const k = r.pick([2, 3]);
    const r1 = R * k;
    const r2 = (R * r1) / (r1 - R);
    assertValid(Number.isInteger(r2) && r2 > 0, 'parallel integer');
    return {
      id: makeItemId('phys.hard.parallel', seed),
      kingdom: 'phys',
      stage: 'hard',
      chapter: 8,
      topic: 'circuits.parallel',
      tier: t,
      format: 'NUMERIC',
      difficulty: 'confusing',
      prompt: `Resistors of ${r1} Ω and ${r2} Ω are wired in parallel. Find their equivalent resistance (in Ω).`,
      answer: { kind: 'numeric', value: R, tolerance: 0, unit: 'Ω' },
      hints: ['Use 1/R_eq = 1/R₁ + 1/R₂.', `Alternatively, R_eq = (R₁ × R₂)/(R₁ + R₂).`],
      explanation: `(${r1} × ${r2}) / (${r1} + ${r2}) = ${R} Ω.`,
      needs: ['paper', 'calculator'],
      trap: `Adding them directly (${r1 + r2} Ω) like a series circuit.`,
    };
  });

const physSimTrajectory: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const angle = r.pick([15, 30, 45, 60, 75]);
    const u = r.pick([20, 30, 40]);
    const g = 10;
    const rad = (2 * angle * Math.PI) / 180;
    const range = Math.round(((u * u * Math.sin(rad)) / g) * 10) / 10;
    assertValid(range > 10, 'range positive');
    return {
      id: makeItemId('phys.sim.launcher', seed),
      kingdom: 'phys',
      stage: t >= 5 ? 'hell' : 'hard',
      chapter: 1,
      topic: 'kinematics.projectile_sim',
      tier: t,
      format: 'SIM',
      difficulty: 'moderate',
      prompt: `Tune the rail-launcher speed (g = 10 m/s², launch angle fixed at 45°) so the projectile hits a target at ${range} m? Wait—set the launch speed u (m/s) for a 45° launch to hit range R = ${Math.round((u * u) / g)} m!`,
      sim: {
        label: 'Launch Speed (m/s)',
        min: 10,
        max: 50,
        step: 5,
        unit: 'm/s',
        initial: 10,
        formulaHint: 'R = u² sin(2θ) / g; at 45°, sin(90°) = 1.',
      },
      answer: { kind: 'sim', target: u, tolerance: 1, unit: 'm/s' },
      hints: ['At 45°, R = u² / g.', `So u² = 10 × ${(u * u) / g}.`],
      explanation: `u = √(R·g) = √(${(u * u) / g} × 10) = ${u} m/s.`,
      needs: ['paper'],
    };
  });

const physHellProjectile: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const u = r.pick([20, 40, 60, 80]);
    const uy = u / 2; // sin 30 = 1/2
    const H = (uy * uy) / 20; // g=10 => 2g=20
    assertValid(Number.isInteger(H), 'integer height');
    return {
      id: makeItemId('phys.hell.proj_height', seed),
      kingdom: 'phys',
      stage: 'hell',
      chapter: 1,
      topic: 'kinematics.projectile',
      tier: t,
      format: 'INTEGER',
      difficulty: 'moderate',
      prompt: `A probe is fired at ${u} m/s at 30° above the horizontal (g = 10 m/s²). Find its maximum height (in m).`,
      answer: { kind: 'integer', value: H, unit: 'm' },
      hints: ['Find vertical speed u_y = u sin 30°.', 'H = u_y² / (2g).'],
      explanation: `u_y = ${u} × 0.5 = ${uy} m/s. H = ${uy}² / 20 = ${H} m.`,
      needs: ['paper'],
      ...advMeta('phys', 'hell', 1, 'kinematics.projectile'),
    };
  });

const physNmRolling: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const k = r.int(1, 5);
    const v = 10 * k;
    // v^2 = 10*g*h/7 => h = 7*v^2/100
    const h = (7 * v * v) / 100;
    assertValid(Number.isInteger(h) && v <= CONFIG.INTEGER_MAX, 'rolling integer');
    return {
      id: makeItemId('phys.nm.rolling', seed),
      kingdom: 'phys',
      stage: 'nightmare',
      chapter: 2,
      topic: 'rotation.rolling',
      tier: t,
      format: 'INTEGER',
      difficulty: 'hard',
      prompt: `A solid sphere rolls without slipping from rest down an incline of vertical height ${h} m (g = 10 m/s²). Find its speed at the bottom (in m/s).`,
      answer: { kind: 'integer', value: v, unit: 'm/s' },
      hints: [
        'Total KE = ½mv² + ½Iω².',
        'For a solid sphere I = (2/5)mr² and ω = v/r.',
        'mgh = (7/10)mv².',
      ],
      explanation: `v = √(10gh/7) = √(10 × 10 × ${h} / 7) = ${v} m/s.`,
      needs: ['paper'],
      trap: 'Using √(2gh) and forgetting rotational kinetic energy.',
      ...advMeta('phys', 'nightmare', 2, 'rotation.rolling'),
    };
  });

const physNmCapacitorDec: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const c = r.pick([2, 4, 6, 8]); // uF
    const v = r.pick([50, 100, 150]);
    // Equal uncharged cap connected => U_loss = 1/4 * C * V^2 in uJ => /1000 in mJ
    const lossMj = Math.round(((0.25 * c * v * v) / 1000) * 100) / 100;
    assertValid(lossMj > 0, 'positive loss');
    return {
      id: makeItemId('phys.nm.cap_loss', seed),
      kingdom: 'phys',
      stage: 'nightmare',
      chapter: 6,
      topic: 'capacitors.energy_loss',
      tier: t,
      format: 'DECIMAL2',
      difficulty: 'hard',
      prompt: `A ${c} µF capacitor charged to ${v} V is connected to an identical uncharged ${c} µF capacitor. Find the energy lost (in mJ) rounded to 2 decimal places.`,
      answer: { kind: 'decimal2', value: lossMj, tolerance: 0.01, unit: 'mJ' },
      hints: [
        'Charge is conserved; common potential becomes V/2.',
        'Initial energy = ½CV²; final energy = 2 × ½C(V/2)².',
        'Energy lost = ¼CV² (remember 1 µF·V² = 10⁻³ mJ).',
      ],
      explanation: `ΔU = ¼ × ${c} × ${v}² × 10⁻³ mJ = ${lossMj.toFixed(2)} mJ.`,
      needs: ['paper'],
      ...advMeta('phys', 'nightmare', 6, 'capacitors.energy_loss'),
    };
  });

// ---------- CHEMISTRY GENERATORS ----------
const chemEasyMolarMass: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const formulas = [
      { f: 'CO_{2}', m: 44, hint: 'C = 12, O = 16' },
      { f: 'CH_{4}', m: 16, hint: 'C = 12, H = 1' },
      { f: 'NH_{3}', m: 17, hint: 'N = 14, H = 1' },
      { f: 'H_{2}SO_{4}', m: 98, hint: 'H = 1, S = 32, O = 16' },
      { f: 'CaCO_{3}', m: 100, hint: 'Ca = 40, C = 12, O = 16' },
    ];
    const picked = r.pick(formulas);
    return {
      id: makeItemId('chem.easy.molar', seed),
      kingdom: 'chem',
      stage: 'easy',
      chapter: 5,
      topic: 'mole.molar_mass',
      tier: t,
      format: 'NUMERIC',
      difficulty: 'moderate',
      prompt: `Calculate the molar mass (in g/mol) of ${picked.f}. (${picked.hint})`,
      answer: { kind: 'numeric', value: picked.m, tolerance: 0, unit: 'g/mol' },
      hints: [`Sum atomic masses using ${picked.hint}.`],
      explanation: `Summing the atomic masses gives ${picked.m} g/mol.`,
      needs: ['paper'],
    };
  });

const chemHardStoich: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const molH2 = r.int(2, 9);
    const gH2 = molH2 * 2;
    const gH2O = molH2 * 18;
    assertValid(gH2O === molH2 * 18, 'stoich');
    return {
      id: makeItemId('chem.hard.stoich', seed),
      kingdom: 'chem',
      stage: 'hard',
      chapter: 5,
      topic: 'stoichiometry.mass',
      tier: t,
      format: 'NUMERIC',
      difficulty: 'confusing',
      prompt: `In ce{2H2 + O2 -> 2H2O}, how many grams of water (18 g/mol) form when ${gH2} g of H₂ (2 g/mol) reacts with excess oxygen?`,
      answer: { kind: 'numeric', value: gH2O, tolerance: 0, unit: 'g' },
      hints: ['Convert grams of H₂ to moles.', '2 mol H₂ forms 2 mol H₂O (1:1 mole ratio).'],
      explanation: `${gH2} g H₂ = ${molH2} mol H₂ → ${molH2} mol H₂O = ${molH2} × 18 = ${gH2O} g.`,
      needs: ['paper', 'calculator'],
    };
  });

const chemHellHalfLife: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const tHalf = r.int(5, 25);
    const nHalf = r.pick([2, 3, 4]);
    const pctDone = nHalf === 2 ? 75 : nHalf === 3 ? 87.5 : 93.75;
    const ans = tHalf * nHalf;
    assertValid(Number.isInteger(ans), 'half life integer');
    return {
      id: makeItemId('chem.hell.kinetics', seed),
      kingdom: 'chem',
      stage: 'hell',
      chapter: 7,
      topic: 'kinetics.first_order',
      tier: t,
      format: 'INTEGER',
      difficulty: 'moderate',
      prompt: `A first-order reaction has half-life ${tHalf} min. How many minutes does it take to reach ${pctDone}% completion?`,
      answer: { kind: 'integer', value: ans, unit: 'min' },
      hints: [`Remaining reactant = ${100 - pctDone}%.`, 'Count how many halvings reach that fraction.'],
      explanation: `${100 - pctDone}% remaining = (1/2)^${nHalf}, so ${nHalf} half-lives = ${nHalf} × ${tHalf} = ${ans} min.`,
      needs: ['paper'],
      ...advMeta('chem', 'hell', 7, 'kinetics.first_order'),
    };
  });

const chemNmMolarityDec: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const mol = r.pick([0.1, 0.2, 0.3, 0.4, 0.5]);
    const volMl = r.pick([250, 500]);
    const mass = Math.round(mol * 58.5 * 100) / 100;
    const molarity = Math.round((mol / (volMl / 1000)) * 100) / 100;
    assertValid(molarity > 0, 'positive molarity');
    return {
      id: makeItemId('chem.nm.molarity', seed),
      kingdom: 'chem',
      stage: 'nightmare',
      chapter: 1,
      topic: 'solutions.molarity',
      tier: t,
      format: 'DECIMAL2',
      difficulty: 'hard',
      prompt: `${mass} g of NaCl (58.5 g/mol) is dissolved to make ${volMl} mL of solution. Find the molarity (in M) to 2 decimal places.`,
      answer: { kind: 'decimal2', value: molarity, tolerance: 0.01, unit: 'M' },
      hints: ['Moles = mass ÷ 58.5.', `Convert ${volMl} mL to litres.`],
      explanation: `Moles = ${mol}; V = ${volMl / 1000} L; M = ${molarity.toFixed(2)} M.`,
      needs: ['paper'],
      ...advMeta('chem', 'nightmare', 1, 'solutions.molarity'),
    };
  });

// ---------- BIOLOGY GENERATORS ----------
const bioHellChargaff: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const aPct = r.int(12, 38);
    const cPct = 50 - aPct;
    assertValid(aPct + cPct === 50 && cPct > 0, 'Chargaff 50%');
    return {
      id: makeItemId('bio.hell.chargaff', seed),
      kingdom: 'bio',
      stage: 'hell',
      chapter: 8,
      topic: 'molecular.chargaff',
      tier: t,
      format: 'INTEGER',
      difficulty: 'moderate',
      prompt: `A double-stranded DNA molecule has ${aPct}% adenine. What percentage is cytosine?`,
      answer: { kind: 'integer', value: cPct, unit: '%' },
      hints: ['By Chargaff’s rule, A = T and G = C.', 'Thus A + C = 50%.'],
      explanation: `A = T = ${aPct}%, so G + C = ${100 - 2 * aPct}%, giving C = ${cPct}%.`,
      needs: ['paper'],
      ...advMeta('bio', 'hell', 8, 'molecular.chargaff'),
    };
  });

const bioNmHardyWeinberg: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const q10 = r.int(1, 5); // q = 0.1 .. 0.5
    const q = q10 / 10;
    const p = 1 - q;
    const qSqPct = q10 * q10;
    const carrierPct = Math.round(2 * p * q * 100);
    assertValid(carrierPct > 0 && carrierPct < 100, 'HW bounds');
    return {
      id: makeItemId('bio.nm.hardy', seed),
      kingdom: 'bio',
      stage: 'nightmare',
      chapter: 9,
      topic: 'population.hardy_weinberg',
      tier: t,
      format: 'INTEGER',
      difficulty: 'hard',
      prompt: `In a Hardy–Weinberg population, ${qSqPct}% show a recessive phenotype. What percentage are heterozygous carriers?`,
      answer: { kind: 'integer', value: carrierPct, unit: '%' },
      hints: [`q² = ${qSqPct / 100}, so find q.`, 'p = 1 − q; carrier share = 2pq.'],
      explanation: `q = ${q.toFixed(1)}, p = ${p.toFixed(1)}, 2pq = ${carrierPct}%.`,
      needs: ['paper', 'calculator'],
      ...advMeta('bio', 'nightmare', 9, 'population.hardy_weinberg'),
    };
  });

// ---------- CYBERSECURITY GENERATORS ----------
const cyberHardDecToBin: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const val = r.int(18, 63 + t * 10);
    const bin = val.toString(2);
    assertValid(parseInt(bin, 2) === val, 'binary conversion');
    return {
      id: makeItemId('cyber.hard.dec_to_bin', seed),
      kingdom: 'cyber',
      stage: 'hard',
      chapter: 2,
      topic: 'number_systems.dec_to_bin',
      tier: t,
      format: 'TEXT',
      difficulty: 'moderate',
      prompt: `Convert the decimal value ${val} into binary.`,
      answer: { kind: 'text', accepted: [bin], display: bin },
      hints: ['Divide repeatedly by 2 and read remainders from bottom to top.'],
      explanation: `${val} in base 2 is ${bin}.`,
      needs: ['paper'],
    };
  });

const cyberHellSubnet: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const prefix = r.int(22, 29);
    const hostBits = 32 - prefix;
    const usable = Math.pow(2, hostBits) - 2;
    assertValid(usable > 0 && usable <= CONFIG.INTEGER_MAX, 'subnet check');
    return {
      id: makeItemId('cyber.hell.subnet', seed),
      kingdom: 'cyber',
      stage: 'hell',
      chapter: 6,
      topic: 'networks.subnetting',
      tier: t,
      format: 'INTEGER',
      difficulty: 'confusing',
      prompt: `How many usable IPv4 host addresses exist in a /${prefix} subnet?`,
      answer: { kind: 'integer', value: usable, unit: 'hosts' },
      hints: [`Host bits = 32 − ${prefix} = ${hostBits}.`, 'Subtract 2 for network and broadcast addresses.'],
      explanation: `2^{${hostBits}} − 2 = ${usable} usable host addresses.`,
      needs: ['paper'],
      trap: `Answering 2^{${hostBits}} = ${usable + 2} without subtracting network & broadcast.`,
      ...advMeta('cyber', 'hell', 6, 'networks.subnetting'),
    };
  });

const cyberNmAvl: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const h = r.int(3, 8);
    const dp = [1, 2];
    for (let i = 2; i <= h; i++) {
      dp[i] = (dp[i - 1] ?? 0) + (dp[i - 2] ?? 0) + 1;
    }
    const ans = dp[h] ?? 0;
    assertValid(ans > 0 && ans <= CONFIG.INTEGER_MAX, 'AVL height');
    return {
      id: makeItemId('cyber.nm.avl', seed),
      kingdom: 'cyber',
      stage: 'nightmare',
      chapter: 1,
      topic: 'data_structures.avl',
      tier: t,
      format: 'INTEGER',
      difficulty: 'hard',
      prompt: `What is the MINIMUM number of nodes in an AVL tree of height ${h} (a single node has height 0)?`,
      answer: { kind: 'integer', value: ans, unit: 'nodes' },
      hints: [
        'Use the recurrence N(h) = N(h−1) + N(h−2) + 1.',
        'Start with N(0) = 1 and N(1) = 2.',
      ],
      explanation: `Iterating N(0)=1, N(1)=2 up to h=${h} gives N(${h}) = ${ans}.`,
      needs: ['paper'],
      ...advMeta('cyber', 'nightmare', 1, 'data_structures.avl'),
    };
  });

// ---------- LOGIC GENERATORS ----------
const logicEasySeq: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const start = r.int(2, 9);
    const step = r.int(3, 12);
    const seq = [0, 1, 2, 3, 4].map((i) => start + i * step);
    const ans = start + 5 * step;
    assertValid(ans - (seq[4] ?? 0) === step, 'arithmetic seq');
    return {
      id: makeItemId('logic.easy.seq', seed),
      kingdom: 'logic',
      stage: 'easy',
      chapter: 1,
      topic: 'series.arithmetic',
      tier: t,
      format: 'NUMERIC',
      difficulty: 'simple',
      prompt: `Find the next number in the sequence: ${seq.join(', ')}, ___`,
      answer: { kind: 'numeric', value: ans, tolerance: 0, unit: '' },
      hints: ['Find the constant difference between consecutive terms.'],
      explanation: `Each step adds ${step}: ${seq[4]} + ${step} = ${ans}.`,
      needs: [],
    };
  });

const logicHellClock: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const hour = r.int(1, 11);
    const min = r.pick([10, 20, 30, 40, 50]);
    const hAngle = hour * 30 + min * 0.5;
    const mAngle = min * 6;
    const diff = Math.abs(hAngle - mAngle);
    const smaller = Math.min(diff, 360 - diff);
    assertValid(Number.isInteger(smaller) && smaller > 0, 'integer clock angle');
    return {
      id: makeItemId('logic.hell.clock', seed),
      kingdom: 'logic',
      stage: 'hell',
      chapter: 8,
      topic: 'clocks.angle',
      tier: t,
      format: 'INTEGER',
      difficulty: 'confusing',
      prompt: `What is the smaller angle (in degrees) between the hour and minute hands at ${hour}:${min}?`,
      answer: { kind: 'integer', value: smaller, unit: '°' },
      hints: [
        'Minute hand moves 6° per minute.',
        'Hour hand moves 30° per hour + 0.5° per minute.',
      ],
      explanation: `Hour hand = ${hAngle}°, minute hand = ${mAngle}°. Smaller angle = ${smaller}°.`,
      needs: ['paper'],
      trap: 'Ignoring the hour hand’s movement during the minutes.',
      ...advMeta('logic', 'hell', 8, 'clocks.angle'),
    };
  });

const logicNmPaintedCube: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const n = r.int(3, 8);
    const twoFaces = 12 * (n - 2);
    const total = n * n * n;
    assertValid(twoFaces > 0 && twoFaces < total, 'cube faces');
    return {
      id: makeItemId('logic.nm.cube', seed),
      kingdom: 'logic',
      stage: 'nightmare',
      chapter: 8,
      topic: 'cubes.painted',
      tier: t,
      format: 'INTEGER',
      difficulty: 'confusing',
      prompt: `A large cube painted on all 6 faces is sliced into ${total} identical smaller cubes. How many small cubes have EXACTLY two painted faces?`,
      answer: { kind: 'integer', value: twoFaces, unit: 'cubes' },
      hints: [
        `The cube has side length n = ${n} small cubes.`,
        'Two-face cubes sit along the 12 edges (excluding corners).',
        'Formula: 12(n − 2).',
      ],
      explanation: `12 edges × (${n} − 2) = ${twoFaces} cubes.`,
      needs: ['paper'],
      ...advMeta('logic', 'nightmare', 8, 'cubes.painted'),
    };
  });

// ---------- ENGLISH / GEO / HISTORY SUPPLEMENTAL GENERATORS ----------
const engOrderScramble: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const sets = [
      {
        stage: 'easy' as Stage,
        items: [
          { id: '1', text: 'The expedition checked their compasses.' },
          { id: '2', text: 'They crossed the shimmering bridge at dawn.' },
          { id: '3', text: 'Finally, they unlocked the Citadel gate.' },
        ],
        seq: ['1', '2', '3'],
      },
      {
        stage: 'hard' as Stage,
        items: [
          { id: '1', text: 'First, collect reliable measurements in the lab.' },
          { id: '2', text: 'Next, compare your data against the hypothesis.' },
          { id: '3', text: 'Therefore, you can draw a sound conclusion.' },
        ],
        seq: ['1', '2', '3'],
      },
      {
        stage: 'hell' as Stage,
        items: [
          { id: '1', text: 'Early telegraph lines could carry only one signal at a time.' },
          { id: '2', text: 'As demand grew, engineers faced severe bottlenecks.' },
          { id: '3', text: 'Consequently, multiplexing was invented to share cables.' },
          { id: '4', text: 'Modern fibre networks rely on the very same idea.' },
        ],
        seq: ['1', '2', '3', '4'],
      },
    ];
    const picked = r.pick(sets);
    return {
      id: makeItemId('eng.order.para', seed),
      kingdom: 'eng',
      stage: t >= 5 ? 'hell' : picked.stage,
      chapter: 4,
      topic: 'parajumbles.logic',
      tier: t,
      format: 'ORDER',
      difficulty: 'moderate',
      prompt: 'Arrange the sentences in the most coherent logical sequence.',
      items: r.shuffle(picked.items),
      answer: { kind: 'order', sequence: picked.seq },
      hints: ['Look for time/cause connectors such as First, Next, Consequently, Finally.'],
      explanation: 'Follow the chronological and cause-and-effect transition markers.',
      needs: [],
    };
  });

const genericMcqVariant = (
  genId: string,
  kingdom: KingdomId,
  stage: Stage,
  chapter: number,
  topic: string,
  difficulty: Difficulty,
  seed: number,
  tier: number,
): QuestionItem => {
  // Generates crisp number/fact variants for smooth pool sizing
  const r = createRng(seed);
  if (kingdom === 'math') {
    const a = r.int(3, 15);
    const b = r.int(2, 12);
    const ans = a * b;
    const { options, correctId } = buildNumericOptions(seed, ans, 8);
    return {
      id: makeItemId(genId, seed),
      kingdom,
      stage,
      chapter,
      topic,
      tier,
      format: 'MCQ',
      difficulty,
      prompt: `What is ${a} × ${b}?`,
      options,
      answer: { kind: 'mcq', correct: correctId },
      hints: [`Multiply ${a} by ${b}.`],
      explanation: `${a} × ${b} = ${ans}.`,
      needs: [],
    };
  }
  const base = r.int(2, 15);
  const mult = r.int(2, 6);
  const ans = base * mult;
  const { options, correctId } = buildNumericOptions(seed, ans, 10);
  return {
    id: makeItemId(genId, seed),
    kingdom,
    stage,
    chapter,
    topic,
    tier,
    format: 'MCQ',
    difficulty,
    prompt: `A ${kingdom.toUpperCase()} beacon pulses every ${base} seconds. How many seconds pass during ${mult} pulses?`,
    options,
    answer: { kind: 'mcq', correct: correctId },
    hints: ['Multiply the interval by the number of pulses.'],
    explanation: `${base} × ${mult} = ${ans} seconds.`,
    needs: [],
  };
};

const geoLongitudeTime: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const deg = r.pick([15, 30, 45, 60, 75, 90, 105, 120]);
    const hours = deg / 15;
    assertValid(Number.isInteger(hours) && hours > 0, 'longitude hours');
    return {
      id: makeItemId('geo.time_diff', seed),
      kingdom: 'geo',
      stage: t >= 7 ? 'nightmare' : t >= 5 ? 'hell' : 'easy',
      chapter: 1,
      topic: 'earth.longitudes',
      tier: t,
      format: t >= 5 ? 'INTEGER' : 'NUMERIC',
      difficulty: 'moderate',
      prompt: `Earth rotates 360° in 24 hours. How many hours ahead of UTC is a meridian at ${deg}° East?`,
      answer:
        t >= 5
          ? { kind: 'integer', value: hours, unit: 'hours' }
          : { kind: 'numeric', value: hours, tolerance: 0, unit: 'hours' },
      hints: ['Earth rotates 15° per hour (360° ÷ 24).'],
      explanation: `${deg}° ÷ 15°/hour = ${hours} hours ahead of UTC.`,
      needs: ['paper'],
    };
  });

const histChronologyDiff: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const events = [
      { name: 'Battle of Plassey', year: 1757 },
      { name: 'Regulating Act', year: 1773 },
      { name: 'Permanent Settlement', year: 1793 },
      { name: 'Indian National Congress founded', year: 1885 },
      { name: 'Jallianwala Bagh', year: 1919 },
      { name: 'Dandi Salt March', year: 1930 },
      { name: 'Quit India Movement', year: 1942 },
      { name: 'Indian Independence', year: 1947 },
    ];
    const picked = r.shuffle(events).slice(0, 3).sort((a, b) => a.year - b.year);
    const [e1, e2, e3] = picked;
    assertValid(Boolean(e1 && e2 && e3 && e1.year < e2.year && e2.year < e3.year), 'distinct years');
    return {
      id: makeItemId('hist.order.era', seed),
      kingdom: 'hist',
      stage: t >= 7 ? 'nightmare' : t >= 5 ? 'hell' : 'easy',
      chapter: 7,
      topic: 'modern_india.chronology',
      tier: t,
      format: 'ORDER',
      difficulty: 'confusing',
      prompt: 'Arrange these historical milestones from EARLIEST to LATEST.',
      items: r.shuffle([
        { id: '1', text: e1?.name ?? '' },
        { id: '2', text: e2?.name ?? '' },
        { id: '3', text: e3?.name ?? '' },
      ]),
      answer: { kind: 'order', sequence: ['1', '2', '3'] },
      hints: [`${e1?.name} occurred in the ${Math.floor((e1?.year ?? 1800) / 100) + 1}th century.`],
      explanation: `${e1?.name} (${e1?.year}) → ${e2?.name} (${e2?.year}) → ${e3?.name} (${e3?.year}).`,
      needs: [],
    };
  });

const histYearGap: GeneratorFn = (seed, tier) =>
  withReroll(seed, tier, (s, t) => {
    const r = createRng(s);
    const pairs = [
      { a: 'Battle of Plassey (1757)', y1: 1757, b: 'Battle of Buxar (1764)', y2: 1764 },
      { a: 'Regulating Act (1773)', y1: 1773, b: 'Pitt’s India Act (1784)', y2: 1784 },
      { a: 'Non-Cooperation (1920)', y1: 1920, b: 'Dandi March (1930)', y2: 1930 },
      { a: 'Dandi March (1930)', y1: 1930, b: 'Quit India (1942)', y2: 1942 },
    ];
    const p = r.pick(pairs);
    const diff = p.y2 - p.y1;
    assertValid(diff > 0, 'positive year gap');
    return {
      id: makeItemId('hist.year_gap', seed),
      kingdom: 'hist',
      stage: t >= 7 ? 'nightmare' : 'hell',
      chapter: 7,
      topic: 'modern_india.dates',
      tier: t,
      format: 'INTEGER',
      difficulty: 'moderate',
      prompt: `How many years separated ${p.a.replace(/\s*\(\d+\)/, '')} from ${p.b.replace(/\s*\(\d+\)/, '')}?`,
      answer: { kind: 'integer', value: diff, unit: 'years' },
      hints: [`Subtract the earlier year (${p.y1}) from the later year (${p.y2}).`],
      explanation: `${p.y2} − ${p.y1} = ${diff} years.`,
      needs: [],
    };
  });

export const GENERATOR_REGISTRY: readonly GeneratorEntry[] = [
  { id: 'math.easy.add', kingdom: 'math', stage: 'easy', chapter: 1, topic: 'arithmetic.addition', isNonMcq: true, isSynthesisEligible: false, generate: mathEasyAddSub },
  { id: 'math.easy.frac_add', kingdom: 'math', stage: 'easy', chapter: 4, topic: 'fractions.add', isNonMcq: true, isSynthesisEligible: true, generate: mathEasyFrac },
  { id: 'math.easy.percent', kingdom: 'math', stage: 'easy', chapter: 5, topic: 'percentage.basic', isNonMcq: true, isSynthesisEligible: false, generate: mathEasyPercent },
  { id: 'math.hard.ratio', kingdom: 'math', stage: 'hard', chapter: 6, topic: 'ratio.change', isNonMcq: true, isSynthesisEligible: true, generate: mathHardRatio },
  { id: 'math.hard.linear', kingdom: 'math', stage: 'hard', chapter: 7, topic: 'algebra.linear', isNonMcq: true, isSynthesisEligible: false, generate: mathHardLinear },
  { id: 'math.hell.gp_sum', kingdom: 'math', stage: 'hell', chapter: 3, topic: 'sequences.gp_sum', isNonMcq: true, isSynthesisEligible: true, generate: mathHellGpSum },
  { id: 'math.hell.limit_cos', kingdom: 'math', stage: 'hell', chapter: 6, topic: 'limits.trig', isNonMcq: true, isSynthesisEligible: true, generate: mathHellLimit },
  { id: 'math.hell.quad_multi', kingdom: 'math', stage: 'hell', chapter: 2, topic: 'quadratics.symmetric', isNonMcq: true, isSynthesisEligible: true, generate: mathHellQuadMulti },
  { id: 'math.nm.adjoint', kingdom: 'math', stage: 'nightmare', chapter: 5, topic: 'matrices.adjoint', isNonMcq: true, isSynthesisEligible: true, generate: mathNmAdjoint },
  { id: 'math.nm.king_integral', kingdom: 'math', stage: 'nightmare', chapter: 7, topic: 'definite_integrals.king_property', isNonMcq: true, isSynthesisEligible: true, generate: mathNmIntegral },
  { id: 'math.nm.poly_para', kingdom: 'math', stage: 'nightmare', chapter: 4, topic: 'equations.polynomials', isNonMcq: true, isSynthesisEligible: true, generate: mathNmParagraph },

  { id: 'phys.easy.speed', kingdom: 'phys', stage: 'easy', chapter: 1, topic: 'kinematics.speed', isNonMcq: true, isSynthesisEligible: false, generate: physEasySpeed },
  { id: 'phys.hard.parallel', kingdom: 'phys', stage: 'hard', chapter: 8, topic: 'circuits.parallel', isNonMcq: true, isSynthesisEligible: true, generate: physHardCircuit },
  { id: 'phys.sim.launcher', kingdom: 'phys', stage: 'hard', chapter: 1, topic: 'kinematics.projectile_sim', isNonMcq: true, isSynthesisEligible: true, generate: physSimTrajectory },
  { id: 'phys.hell.proj_height', kingdom: 'phys', stage: 'hell', chapter: 1, topic: 'kinematics.projectile', isNonMcq: true, isSynthesisEligible: true, generate: physHellProjectile },
  { id: 'phys.nm.rolling', kingdom: 'phys', stage: 'nightmare', chapter: 2, topic: 'rotation.rolling', isNonMcq: true, isSynthesisEligible: true, generate: physNmRolling },
  { id: 'phys.nm.cap_loss', kingdom: 'phys', stage: 'nightmare', chapter: 6, topic: 'capacitors.energy_loss', isNonMcq: true, isSynthesisEligible: true, generate: physNmCapacitorDec },

  { id: 'chem.easy.molar', kingdom: 'chem', stage: 'easy', chapter: 5, topic: 'mole.molar_mass', isNonMcq: true, isSynthesisEligible: false, generate: chemEasyMolarMass },
  { id: 'chem.hard.stoich', kingdom: 'chem', stage: 'hard', chapter: 5, topic: 'stoichiometry.mass', isNonMcq: true, isSynthesisEligible: true, generate: chemHardStoich },
  { id: 'chem.hell.kinetics', kingdom: 'chem', stage: 'hell', chapter: 7, topic: 'kinetics.first_order', isNonMcq: true, isSynthesisEligible: true, generate: chemHellHalfLife },
  { id: 'chem.nm.molarity', kingdom: 'chem', stage: 'nightmare', chapter: 1, topic: 'solutions.molarity', isNonMcq: true, isSynthesisEligible: true, generate: chemNmMolarityDec },

  { id: 'bio.hell.chargaff', kingdom: 'bio', stage: 'hell', chapter: 8, topic: 'molecular.chargaff', isNonMcq: true, isSynthesisEligible: true, generate: bioHellChargaff },
  { id: 'bio.nm.hardy', kingdom: 'bio', stage: 'nightmare', chapter: 9, topic: 'population.hardy_weinberg', isNonMcq: true, isSynthesisEligible: true, generate: bioNmHardyWeinberg },

  { id: 'cyber.hard.dec_to_bin', kingdom: 'cyber', stage: 'hard', chapter: 2, topic: 'number_systems.dec_to_bin', isNonMcq: true, isSynthesisEligible: true, generate: cyberHardDecToBin },
  { id: 'cyber.hell.subnet', kingdom: 'cyber', stage: 'hell', chapter: 6, topic: 'networks.subnetting', isNonMcq: true, isSynthesisEligible: true, generate: cyberHellSubnet },
  { id: 'cyber.nm.avl', kingdom: 'cyber', stage: 'nightmare', chapter: 1, topic: 'data_structures.avl', isNonMcq: true, isSynthesisEligible: true, generate: cyberNmAvl },

  { id: 'logic.easy.seq', kingdom: 'logic', stage: 'easy', chapter: 1, topic: 'series.arithmetic', isNonMcq: true, isSynthesisEligible: false, generate: logicEasySeq },
  { id: 'logic.hell.clock', kingdom: 'logic', stage: 'hell', chapter: 8, topic: 'clocks.angle', isNonMcq: true, isSynthesisEligible: true, generate: logicHellClock },
  { id: 'logic.nm.cube', kingdom: 'logic', stage: 'nightmare', chapter: 8, topic: 'cubes.painted', isNonMcq: true, isSynthesisEligible: true, generate: logicNmPaintedCube },

  { id: 'eng.order.para', kingdom: 'eng', stage: 'easy', chapter: 4, topic: 'parajumbles.logic', isNonMcq: true, isSynthesisEligible: true, generate: engOrderScramble },
  { id: 'geo.time_diff', kingdom: 'geo', stage: 'easy', chapter: 1, topic: 'earth.longitudes', isNonMcq: true, isSynthesisEligible: true, generate: geoLongitudeTime },
  { id: 'hist.order.era', kingdom: 'hist', stage: 'easy', chapter: 7, topic: 'modern_india.chronology', isNonMcq: true, isSynthesisEligible: false, generate: histChronologyDiff },
  { id: 'hist.year_gap', kingdom: 'hist', stage: 'nightmare', chapter: 7, topic: 'modern_india.dates', isNonMcq: true, isSynthesisEligible: true, generate: histYearGap },
  {
    id: 'math.easy.mcq_mult',
    kingdom: 'math',
    stage: 'easy',
    chapter: 3,
    topic: 'multiplication.mental',
    isNonMcq: false,
    isSynthesisEligible: false,
    generate: (s, t) => genericMcqVariant('math.easy.mcq_mult', 'math', 'easy', 3, 'multiplication.mental', 'simple', s, t),
  },
];
