export { type DetectedSecret, detectSecrets } from "./detector.js";
export { redactPrompt, redactSessionRequest } from "./messages.js";
export { PATTERNS, type SecretPattern } from "./patterns.js";
export { SecretRedactor as default, SecretRedactor, type SecretRedactorOptions } from "./plugin.js";
export {
  placeholdersIn,
  type RedactResult,
  redactDeep,
  redactString,
  unredactDeep,
} from "./redactor.js";
export { createVault, type SecretVault } from "./vault.js";
