import type { Context } from "@opencode/plugin/promise/plugin";
import { REDACTED_PREFIX, REDACTED_SUFFIX, UNREDACT_INPUT_TOOLS } from "./config.js";
import { isRecord, redactPrompt, redactSessionRequest } from "./messages.js";
import { redactDeep, redactString, unredactDeep } from "./redactor.js";
import { createVault, type SecretVault } from "./vault.js";

export interface SecretRedactorOptions {
  /** Log a one-line summary when secrets are redacted. Defaults to true. */
  readonly log?: boolean;
}

function addAll(target: Set<string>, tokens: ReadonlyArray<string>): void {
  for (const token of tokens) target.add(token);
}

function typeNames(tokens: Iterable<string>): string[] {
  const types = new Set<string>();
  for (const token of tokens) {
    if (!token.startsWith(REDACTED_PREFIX) || !token.endsWith(REDACTED_SUFFIX)) continue;
    const label = token.slice(REDACTED_PREFIX.length, token.length - REDACTED_SUFFIX.length);
    types.add(label.replace(/_\d+$/, ""));
  }
  return Array.from(types);
}

/** Redacts a `Tool.Result`: output (deep), content (string or text items) and metadata (deep). */
function redactResult(result: unknown, vault: SecretVault, tokens: Set<string>): unknown {
  if (!isRecord(result)) return result;

  let changed = false;
  const next: Record<string, unknown> = { ...result };

  if (result.output !== undefined) {
    const redacted = redactDeep(result.output, vault);
    addAll(tokens, redacted.tokens);
    if (redacted.value !== result.output) {
      next.output = redacted.value;
      changed = true;
    }
  }

  const content = result.content;
  if (typeof content === "string") {
    const redacted = redactString(content, vault);
    addAll(tokens, redacted.tokens);
    if (redacted.text !== content) {
      next.content = redacted.text;
      changed = true;
    }
  } else if (Array.isArray(content)) {
    let itemChanged = false;
    const items = content.map((item) => {
      if (!isRecord(item) || item.type !== "text" || typeof item.text !== "string") return item;
      const redacted = redactString(item.text, vault);
      addAll(tokens, redacted.tokens);
      if (redacted.text === item.text) return item;
      itemChanged = true;
      return { ...item, text: redacted.text };
    });
    if (itemChanged) {
      next.content = items;
      changed = true;
    }
  }

  if (result.metadata !== undefined) {
    const redacted = redactDeep(result.metadata, vault);
    addAll(tokens, redacted.tokens);
    if (redacted.value !== result.metadata) {
      next.metadata = redacted.value;
      changed = true;
    }
  }

  return changed ? next : result;
}

/** Redacts a tool error's message and metadata in place where possible. */
function redactError(error: unknown, vault: SecretVault, tokens: Set<string>): void {
  if (typeof error !== "object" || error === null) return;
  const record = error as { message?: unknown; metadata?: unknown };

  if (typeof record.message === "string") {
    const redacted = redactString(record.message, vault);
    addAll(tokens, redacted.tokens);
    if (redacted.text !== record.message) {
      try {
        record.message = redacted.text;
      } catch {
        // Read-only error object: the model-facing message is still scrubbed by the context hook.
      }
    }
  }

  if (record.metadata !== undefined) {
    const redacted = redactDeep(record.metadata, vault);
    addAll(tokens, redacted.tokens);
    if (redacted.value !== record.metadata) {
      try {
        record.metadata = redacted.value;
      } catch {
        // See above.
      }
    }
  }
}

/**
 * OpenCode v2 plugin definition. The v2 loader expects a default export object with an `id` and
 * a `setup` (Promise API) or `effect` (Effect API) function.
 */
export const SecretRedactor = {
  id: "opencode-secret-redactor",
  setup: async (ctx: Context): Promise<void> => {
    const vault = createVault();
    const logging = ctx.options?.log !== false;

    const log = (message: string) => {
      if (logging) console.warn(`[secret-redactor] ${message}`);
    };

    // Redact the user's prompt before it is stored, so the raw secret never enters the session.
    await ctx.session.hook("prompt", (event) => {
      const tokens = redactPrompt(event, vault);
      if (tokens.length > 0)
        log(
          `Redacted ${tokens.length} secret(s) from user prompt: ${typeNames(tokens).join(", ")}`,
        );
    });

    // Redact everything the model is about to receive: context, compaction, generate and title requests.
    const requestHook = (event: { system?: unknown; messages?: unknown }, kind: string) => {
      const tokens = redactSessionRequest(event, vault);
      if (tokens.length > 0)
        log(
          `Redacted ${tokens.length} secret(s) from ${kind} request: ${typeNames(tokens).join(", ")}`,
        );
    };
    await ctx.session.hook("context", (event) => requestHook(event, "LLM context"));
    await ctx.session.hook("compaction", (event) => requestHook(event, "compaction"));
    await ctx.session.hook("generate", (event) => requestHook(event, "generate"));
    await ctx.session.hook("title", (event) => requestHook(event, "title"));

    // Restore real secrets for placeholders in arguments of tools that execute or write.
    await ctx.tool.hook("execute.before", (event) => {
      if (!(UNREDACT_INPUT_TOOLS as readonly string[]).includes(event.tool)) return;
      const restored = unredactDeep(event.input, vault);
      if (restored !== event.input) event.input = restored;
    });

    // Redact tool output before it reaches the model or the session store.
    await ctx.tool.hook("execute.after", (event) => {
      const tokens = new Set<string>();
      if (event.status === "error") {
        redactError(event.error, vault, tokens);
      } else {
        const redacted = redactResult(event.result, vault, tokens);
        if (redacted !== event.result) event.result = redacted as typeof event.result;
      }
      if (tokens.size > 0) {
        log(
          `Redacted ${tokens.size} secret(s) from ${event.tool}: ${typeNames(tokens).join(", ")}`,
        );
      }
    });
  },
};

// OpenCode resolves plugins via the default export.
export default SecretRedactor;
