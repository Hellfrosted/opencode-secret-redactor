import { REDACTED_PREFIX, REDACTED_SUFFIX } from "./config.js";

export interface SecretVault {
  /**
   * Stores a secret under `name` and returns the placeholder token for it.
   * Re-storing the same value returns the token it already has; a new value always gets a
   * token that is unique across the lifetime of the vault (never reuses another value's token).
   */
  store(name: string, value: string): string;
  scrubText(text: string): string;
  unscrubText(text: string): string;
  readonly size: number;
}

interface Compiled {
  readonly version: number;
  readonly pattern: RegExp;
  readonly replacement: (match: string) => string | undefined;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function compile(map: ReadonlyMap<string, string>, version: number): Compiled | undefined {
  if (map.size === 0) return undefined;
  // Longest keys first so a longer secret wins over a shorter one it contains.
  const keys = Array.from(map.keys()).sort((a, b) => b.length - a.length);
  return {
    version,
    pattern: new RegExp(keys.map(escapeRegExp).join("|"), "g"),
    replacement: (match) => map.get(match),
  };
}

export function createVault(): SecretVault {
  const tokenByValue = new Map<string, string>();
  const valueByToken = new Map<string, string>();
  let nextId = 0;
  let version = 0;
  let byValue: Compiled | undefined;
  let byToken: Compiled | undefined;

  function freshToken(name: string): string {
    const base = name.replace(/[^A-Za-z0-9_]/g, "_") || "secret";
    for (;;) {
      nextId += 1;
      const token = `${REDACTED_PREFIX}${base}_${nextId}${REDACTED_SUFFIX}`;
      // Unique by construction: nextId never repeats and a fresh token cannot exist in the vault yet.
      if (!valueByToken.has(token)) return token;
    }
  }

  function store(name: string, value: string): string {
    const existing = tokenByValue.get(value);
    if (existing !== undefined) return existing;

    const token = freshToken(name);
    tokenByValue.set(value, token);
    valueByToken.set(token, value);
    version += 1;
    return token;
  }

  function scrubText(text: string): string {
    if (text.length === 0 || tokenByValue.size === 0) return text;
    if (byValue === undefined || byValue.version !== version)
      byValue = compile(tokenByValue, version);
    const compiled = byValue;
    if (compiled === undefined) return text;
    return text.replace(compiled.pattern, (match) => compiled.replacement(match) ?? match);
  }

  function unscrubText(text: string): string {
    if (text.length === 0 || valueByToken.size === 0) return text;
    if (byToken === undefined || byToken.version !== version)
      byToken = compile(valueByToken, version);
    const compiled = byToken;
    if (compiled === undefined) return text;
    return text.replace(compiled.pattern, (match) => compiled.replacement(match) ?? match);
  }

  return {
    store,
    scrubText,
    unscrubText,
    get size() {
      return tokenByValue.size;
    },
  };
}
