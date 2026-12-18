export const MIN_SECRET_LENGTH = 8;
export const REDACTED_PREFIX = "🔒";
export const REDACTED_SUFFIX = "🔓";

/**
 * Tools whose input arguments may contain placeholders that must be restored to real secrets
 * before the tool executes. Everything else sees placeholders only.
 *
 * OpenCode v2 names the shell tool `shell`; `bash` is kept as an alias because models and
 * adapters still emit it.
 */
export const UNREDACT_INPUT_TOOLS = ["shell", "bash", "write", "edit", "patch"] as const;

/**
 * These hooks are registered for every tool; the list is exported for documentation and tests.
 */
export const BUILTIN_V2_TOOL_NAMES = [
  "shell",
  "read",
  "write",
  "edit",
  "patch",
  "grep",
  "glob",
  "webfetch",
  "websearch",
  "subagent",
  "skill",
  "todowrite",
  "question",
  "request_secret",
] as const;
