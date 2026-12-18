import { MIN_SECRET_LENGTH } from "./config.js";
import { PATTERNS, type SecretPattern } from "./patterns.js";

export interface DetectedSecret {
  /** Base type label, e.g. `github_pat`. Uniqueness of the placeholder token is the vault's job. */
  readonly label: string;
  readonly value: string;
}

export function detectSecrets(
  text: string,
  patterns: ReadonlyArray<SecretPattern> = PATTERNS,
): ReadonlyArray<DetectedSecret> {
  const found: DetectedSecret[] = [];
  const seen = new Set<string>();
  // Spans already claimed by an earlier (more specific) pattern. A later, more generic pattern
  // that matches inside a claimed span is skipped, so a GitHub token inside `Bearer <token>`
  // stays a `github_pat` instead of being swallowed by `bearer_token`.
  const claimed: Array<{ readonly start: number; readonly end: number }> = [];
  const overlaps = (start: number, end: number) =>
    claimed.some((span) => start < span.end && end > span.start);

  for (const { label, pattern } of patterns) {
    const regex = new RegExp(pattern.source, pattern.flags);
    let match = regex.exec(text);
    while (match !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const value = match[1] ?? match[0];
      if (
        match[0].length > 0 &&
        !overlaps(start, end) &&
        !seen.has(value) &&
        value.length >= MIN_SECRET_LENGTH
      ) {
        seen.add(value);
        claimed.push({ start, end });
        found.push({ label, value });
      }
      // Guard against zero-length matches (none of the shipped patterns can, but callers may pass their own).
      if (match[0].length === 0) regex.lastIndex += 1;
      match = regex.exec(text);
    }
  }

  return found;
}
