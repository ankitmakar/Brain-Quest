import { CONFIG } from '../engine/config';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export class SafeJsonError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SafeJsonError';
  }
}

function measureAndInspect(
  value: unknown,
  depth: number,
  maxDepth: number,
  maxString: number,
  maxArray: number,
  keyName?: string,
): void {
  if (depth > maxDepth) {
    throw new SafeJsonError(`JSON depth exceeds limit of ${maxDepth}`);
  }
  if (keyName !== undefined && FORBIDDEN_KEYS.has(keyName)) {
    throw new SafeJsonError(`Forbidden key "${keyName}" rejected`);
  }
  if (typeof value === 'string') {
    if (value.length > maxString) {
      throw new SafeJsonError(`String exceeds maximum length of ${maxString}`);
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length > maxArray) {
      throw new SafeJsonError(`Array exceeds maximum length of ${maxArray}`);
    }
    for (let i = 0; i < value.length; i++) {
      measureAndInspect(value[i], depth + 1, maxDepth, maxString, maxArray);
    }
    return;
  }
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const keys = Object.keys(obj);
    for (const k of keys) {
      if (FORBIDDEN_KEYS.has(k)) {
        throw new SafeJsonError(`Forbidden key "${k}" rejected`);
      }
      measureAndInspect(obj[k], depth + 1, maxDepth, maxString, maxArray, k);
    }
  }
}

/**
 * Prototype-pollution-safe JSON parser enforcing byte, depth, string, and array limits.
 * Note: JSON.parse skips __proto__ in reviver only if caught via raw scan or Object.getOwnPropertyNames,
 * so we check raw key tokens AND inspect parsed objects.
 */
export function safeJsonParse(
  rawText: string,
  options: {
    maxBytes?: number;
    maxDepth?: number;
    maxString?: number;
    maxArray?: number;
  } = {},
): unknown {
  const maxBytes = options.maxBytes ?? CONFIG.IMPORT_MAX_BYTES;
  const maxDepth = options.maxDepth ?? CONFIG.IMPORT_MAX_DEPTH;
  const maxString = options.maxString ?? CONFIG.IMPORT_MAX_STRING;
  const maxArray = options.maxArray ?? 5000;

  const byteLen = new TextEncoder().encode(rawText).byteLength;
  if (byteLen > maxBytes) {
    throw new SafeJsonError(`File size (${byteLen} bytes) exceeds ${maxBytes} byte limit`);
  }

  // Reject literal forbidden property names before parsing so __proto__ cannot slip past reviver quirks
  if (/"(?:__proto__|constructor|prototype)"\s*:/.test(rawText)) {
    throw new SafeJsonError('Forbidden prototype key detected in JSON');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText, (key, val: unknown) => {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new SafeJsonError(`Forbidden key "${key}" rejected`);
      }
      return val;
    });
  } catch (err) {
    if (err instanceof SafeJsonError) throw err;
    throw new SafeJsonError('Malformed JSON file');
  }

  measureAndInspect(parsed, 0, maxDepth, maxString, maxArray);
  return parsed;
}

export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((v) => canonicalJson(v)).join(',')}]`;
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  const entries = keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`);
  return `{${entries.join(',')}}`;
}
