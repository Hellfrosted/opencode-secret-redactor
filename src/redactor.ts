import { REDACTED_PREFIX, REDACTED_SUFFIX } from "./config.js";
import { detectSecrets } from "./detector.js";
import type { SecretVault } from "./vault.js";

export interface RedactResult {
  readonly value: unknown;
  /** Placeholder tokens present in the redacted value (deduplicated, in order encountered). */
  readonly tokens: ReadonlyArray<string>;
}

const tokenPattern = new RegExp(
  `${escapeRegExp(REDACTED_PREFIX)}[A-Za-z0-9_]+${escapeRegExp(REDACTED_SUFFIX)}`,
  "g",
);

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function placeholdersIn(text: string): string[] {
  return text.match(tokenPattern) ?? [];
}

/**
 * Redacts one string: replaces any already-known secret, detects new secrets, stores them in the
 * vault, and replaces those too. Returns the placeholders that were applied.
 */
export function redactString(text: string, vault: SecretVault): { text: string; tokens: string[] } {
  if (text.length === 0) return { text, tokens: [] };

  let result = vault.scrubText(text);
  for (const secret of detectSecrets(result)) {
    vault.store(secret.label, secret.value);
  }
  result = vault.scrubText(result);

  if (result === text) return { text, tokens: [] };
  return { text: result, tokens: Array.from(new Set(placeholdersIn(result))) };
}

export function redactDeep(value: unknown, vault: SecretVault): RedactResult {
  const tokens = new Set<string>();
  const walk = (input: unknown, seen: WeakSet<object>): unknown => {
    if (typeof input === "string") {
      const result = redactString(input, vault);
      for (const token of result.tokens) tokens.add(token);
      return result.text;
    }
    if (input === null || typeof input !== "object") return input;
    if (seen.has(input)) return input;

    if (Array.isArray(input)) {
      seen.add(input);
      let changed = false;
      const next = input.map((item) => {
        const redacted = walk(item, seen);
        if (redacted !== item) changed = true;
        return redacted;
      });
      return changed ? next : input;
    }

    if (!isPlainObject(input)) return input;
    seen.add(input);
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(input)) {
      const redacted = walk(item, seen);
      if (redacted !== item) changed = true;
      next[key] = redacted;
    }
    return changed ? next : input;
  };

  return { value: walk(value, new WeakSet()), tokens: Array.from(tokens) };
}

export function unredactDeep(value: unknown, vault: SecretVault): unknown {
  const walk = (input: unknown, seen: WeakSet<object>): unknown => {
    if (typeof input === "string") return vault.unscrubText(input);
    if (input === null || typeof input !== "object") return input;
    if (seen.has(input)) return input;

    if (Array.isArray(input)) {
      seen.add(input);
      let changed = false;
      const next = input.map((item) => {
        const restored = walk(item, seen);
        if (restored !== item) changed = true;
        return restored;
      });
      return changed ? next : input;
    }

    if (!isPlainObject(input)) return input;
    seen.add(input);
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(input)) {
      const restored = walk(item, seen);
      if (restored !== item) changed = true;
      next[key] = restored;
    }
    return changed ? next : input;
  };

  return walk(value, new WeakSet());
}

export function isPlainObject(value: object): value is Record<string, unknown> {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
