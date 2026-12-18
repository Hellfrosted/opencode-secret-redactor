export { SecretRedactor, SecretRedactorOptions, SecretRedactor as default } from './plugin.js';
import '@opencode/plugin/promise/plugin';

interface SecretPattern {
    readonly label: string;
    readonly pattern: RegExp;
}
declare const PATTERNS: ReadonlyArray<SecretPattern>;

interface DetectedSecret {
    /** Base type label, e.g. `github_pat`. Uniqueness of the placeholder token is the vault's job. */
    readonly label: string;
    readonly value: string;
}
declare function detectSecrets(text: string, patterns?: ReadonlyArray<SecretPattern>): ReadonlyArray<DetectedSecret>;

interface SecretVault {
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
declare function createVault(): SecretVault;

/**
 * Redacts a model request in place: every message part plus the system prompt parts.
 * Works for the `context`, `compaction`, `generate` and `title` session hooks.
 */
declare function redactSessionRequest(event: {
    system?: unknown;
    messages?: unknown;
}, vault: SecretVault): string[];
/** Redacts the user's prompt text before it is stored as a message. */
declare function redactPrompt(event: {
    prompt?: unknown;
}, vault: SecretVault): string[];

interface RedactResult {
    readonly value: unknown;
    /** Placeholder tokens present in the redacted value (deduplicated, in order encountered). */
    readonly tokens: ReadonlyArray<string>;
}
declare function placeholdersIn(text: string): string[];
/**
 * Redacts one string: replaces any already-known secret, detects new secrets, stores them in the
 * vault, and replaces those too. Returns the placeholders that were applied.
 */
declare function redactString(text: string, vault: SecretVault): {
    text: string;
    tokens: string[];
};
declare function redactDeep(value: unknown, vault: SecretVault): RedactResult;
declare function unredactDeep(value: unknown, vault: SecretVault): unknown;

export { type DetectedSecret, PATTERNS, type RedactResult, type SecretPattern, type SecretVault, createVault, detectSecrets, placeholdersIn, redactDeep, redactPrompt, redactSessionRequest, redactString, unredactDeep };
