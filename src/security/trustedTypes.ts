interface TrustedTypePolicyLike {
  createScriptURL(input: string): unknown;
}

interface TrustedTypesGlobal {
  createPolicy(
    name: string,
    rules: {
      createHTML?: () => never;
      createScript?: () => never;
      createScriptURL?: (input: string) => string;
    },
  ): TrustedTypePolicyLike;
}

let cachedPolicy: TrustedTypePolicyLike | null | undefined;

function getBqPolicy(): TrustedTypePolicyLike | null {
  if (cachedPolicy !== undefined) return cachedPolicy;
  const tt = (globalThis as unknown as { trustedTypes?: TrustedTypesGlobal }).trustedTypes;
  if (!tt) {
    cachedPolicy = null;
    return null;
  }
  try {
    cachedPolicy = tt.createPolicy('bq-policy', {
      createHTML: () => {
        throw new Error('S02: HTML creation is forbidden by bq-policy');
      },
      createScript: () => {
        throw new Error('S02: Inline script creation is forbidden by bq-policy');
      },
      createScriptURL: (input: string) => {
        const parsed = new URL(input, globalThis.location.origin);
        if (parsed.origin !== globalThis.location.origin) {
          throw new Error(`S02: Cross-origin script URL blocked: ${parsed.origin}`);
        }
        return parsed.href;
      },
    });
  } catch {
    cachedPolicy = null;
  }
  return cachedPolicy;
}

export function initTrustedTypes(): void {
  getBqPolicy();
}

export function createSameOriginScriptUrl(url: string): string {
  const parsed = new URL(url, globalThis.location.origin);
  if (parsed.origin !== globalThis.location.origin) {
    throw new Error(`S02: Cross-origin script URL blocked: ${parsed.origin}`);
  }
  const policy = getBqPolicy();
  if (policy) {
    return policy.createScriptURL(parsed.href) as string;
  }
  return parsed.href;
}
