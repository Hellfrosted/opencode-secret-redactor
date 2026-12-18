import { redactDeep, redactString } from "./redactor.js";
import type { SecretVault } from "./vault.js";

type LooseRecord = Record<string, unknown>;
type LooseArray = unknown[];

function isRecord(value: unknown): value is LooseRecord {
  return typeof value === "object" && value !== null;
}

function collect(target: Set<string>, tokens: ReadonlyArray<string>): void {
  for (const token of tokens) target.add(token);
}

/** Redacts a `ToolResultValue`: json/text/error carry `value`, content carries text items. */
function redactToolResultValue(result: unknown, vault: SecretVault, tokens: Set<string>): unknown {
  if (!isRecord(result)) return result;

  let changed = false;
  const next: LooseRecord = { ...result };

  if (result.type === "content" && Array.isArray(result.value)) {
    let itemChanged = false;
    const items = result.value.map((item) => {
      if (!isRecord(item) || item.type !== "text" || typeof item.text !== "string") return item;
      const redacted = redactString(item.text, vault);
      collect(tokens, redacted.tokens);
      if (redacted.text === item.text) return item;
      itemChanged = true;
      return { ...item, text: redacted.text };
    });
    if (itemChanged) {
      next.value = items;
      changed = true;
    }
    return changed ? next : result;
  }

  if ("value" in result) {
    const redacted = redactDeep(result.value, vault);
    collect(tokens, redacted.tokens);
    if (redacted.value !== result.value) {
      next.value = redacted.value;
      changed = true;
    }
  }

  return changed ? next : result;
}

/** Redacts one message content part (`text`, `reasoning`, `tool-call`, `tool-result`, ...). */
function redactPart(part: unknown, vault: SecretVault, tokens: Set<string>): unknown {
  if (!isRecord(part)) return part;

  let changed = false;
  const next: LooseRecord = { ...part };

  // TextPart and ReasoningPart both carry `text`.
  if (typeof part.text === "string") {
    const redacted = redactString(part.text, vault);
    collect(tokens, redacted.tokens);
    if (redacted.text !== part.text) {
      next.text = redacted.text;
      changed = true;
    }
  }

  if (part.type === "tool-call" && "input" in part) {
    const redacted = redactDeep(part.input, vault);
    collect(tokens, redacted.tokens);
    if (redacted.value !== part.input) {
      next.input = redacted.value;
      changed = true;
    }
  }

  if (part.type === "tool-result") {
    const redacted = redactToolResultValue(part.result, vault, tokens);
    if (redacted !== part.result) {
      next.result = redacted;
      changed = true;
    }
  }

  return changed ? next : part;
}

function redactContent(content: unknown, vault: SecretVault, tokens: Set<string>): unknown {
  if (!Array.isArray(content)) return content;
  let changed = false;
  const next = content.map((part) => {
    const redacted = redactPart(part, vault, tokens);
    if (redacted !== part) changed = true;
    return redacted;
  });
  return changed ? next : content;
}

/**
 * Redacts a model request in place: every message part plus the system prompt parts.
 * Works for the `context`, `compaction`, `generate` and `title` session hooks.
 */
export function redactSessionRequest(
  event: { system?: unknown; messages?: unknown },
  vault: SecretVault,
): string[] {
  const tokens = new Set<string>();

  if (Array.isArray(event.system)) {
    const system = event.system as LooseArray;
    for (let index = 0; index < system.length; index += 1) {
      const part = system[index];
      if (!isRecord(part) || typeof part.text !== "string") continue;
      const redacted = redactString(part.text, vault);
      collect(tokens, redacted.tokens);
      if (redacted.text !== part.text) system[index] = { ...part, text: redacted.text };
    }
  }

  if (Array.isArray(event.messages)) {
    const messages = event.messages as LooseArray;
    for (let index = 0; index < messages.length; index += 1) {
      const message = messages[index];
      if (!isRecord(message)) continue;
      const content = redactContent(message.content, vault, tokens);
      if (content !== message.content) {
        messages[index] = { ...message, content };
      }
    }
  }

  return Array.from(tokens);
}

/** Redacts the user's prompt text before it is stored as a message. */
export function redactPrompt(event: { prompt?: unknown }, vault: SecretVault): string[] {
  const prompt = event.prompt;
  if (!isRecord(prompt) || typeof prompt.text !== "string") return [];
  const redacted = redactString(prompt.text, vault);
  if (redacted.text !== prompt.text) {
    try {
      prompt.text = redacted.text;
    } catch {
      // Immutable prompt object: the context hook will still redact the request sent to the model.
    }
  }
  return redacted.tokens;
}

export { isRecord };
