export interface SeededRng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(arr: readonly T[]): T;
  shuffle<T>(arr: readonly T[]): T[];
}

/**
 * Mulberry32 deterministic PRNG. Never uses Math.random().
 */
export function createRng(seed: number): SeededRng {
  let state = seed >>> 0;

  function next(): number {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function int(min: number, max: number): number {
    if (max < min) {
      throw new Error(`Invalid int range [${min}, ${max}]`);
    }
    return min + Math.floor(next() * (max - min + 1));
  }

  function pick<T>(arr: readonly T[]): T {
    if (arr.length === 0) {
      throw new Error('Cannot pick from empty array');
    }
    const item = arr[int(0, arr.length - 1)];
    if (item === undefined) {
      throw new Error('Picked undefined item');
    }
    return item;
  }

  function shuffle<T>(arr: readonly T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = int(0, i);
      const tmp = copy[i];
      const target = copy[j];
      if (tmp !== undefined && target !== undefined) {
        copy[i] = target;
        copy[j] = tmp;
      }
    }
    return copy;
  }

  return { next, int, pick, shuffle };
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x === 0 ? 1 : x;
}

export function reduceFraction(num: number, den: number): [number, number] {
  if (den === 0) {
    throw new Error('Zero denominator');
  }
  const sign = den < 0 ? -1 : 1;
  const g = gcd(num, den);
  return [(sign * num) / g, Math.abs(den) / g];
}
