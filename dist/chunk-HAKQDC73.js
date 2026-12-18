// src/config.ts
var MIN_SECRET_LENGTH = 8;
var REDACTED_PREFIX = "\u{1F512}";
var REDACTED_SUFFIX = "\u{1F513}";
var UNREDACT_INPUT_TOOLS = ["shell", "bash", "write", "edit", "patch"];

// src/patterns.ts
var PATTERNS = [
  // -- GitLab token family --
  { label: "gitlab_pat", pattern: /glpat-[A-Za-z0-9\-_]{20,}/g },
  { label: "gitlab_pipeline_trigger", pattern: /glptt-[A-Za-z0-9\-_]{20,}/g },
  { label: "gitlab_deploy_token", pattern: /gldt-[A-Za-z0-9\-_]{20,}/g },
  { label: "gitlab_ci_job_token", pattern: /glcbt-[A-Za-z0-9\-_]{20,}/g },
  { label: "gitlab_runner_token", pattern: /glrt-[A-Za-z0-9\-_]{20,}/g },
  { label: "gitlab_service_account", pattern: /glsoat-[A-Za-z0-9\-_]{20,}/g },
  { label: "gitlab_feed_token", pattern: /glft-[A-Za-z0-9\-_]{20,}/g },
  { label: "gitlab_incoming_mail", pattern: /glimt-[A-Za-z0-9\-_]{20,}/g },
  { label: "gitlab_oauth_secret", pattern: /gloas-[A-Za-z0-9\-_]{20,}/g },
  { label: "gitlab_agent_token", pattern: /glagent-[A-Za-z0-9\-_]{20,}/g },
  // -- GitHub token family --
  { label: "github_pat", pattern: /ghp_[A-Za-z0-9]{36,}/g },
  { label: "github_oauth", pattern: /gho_[A-Za-z0-9]{36,}/g },
  { label: "github_app_token", pattern: /ghu_[A-Za-z0-9]{36,}/g },
  { label: "github_app_install", pattern: /ghs_[A-Za-z0-9]{36,}/g },
  { label: "github_fine_grained", pattern: /github_pat_[A-Za-z0-9_]{22,}/g },
  // -- AWS --
  { label: "aws_access_key", pattern: /AKIA[0-9A-Z]{16}/g },
  {
    label: "aws_secret_key",
    pattern: /(?:aws_secret_access_key|AWS_SECRET_ACCESS_KEY|SecretAccessKey)[=:\s"']+([A-Za-z0-9/+=]{40})/g
  },
  // -- AI providers (anthropic before openai to avoid prefix collision) --
  { label: "anthropic_key", pattern: /sk-ant-[A-Za-z0-9\-_]{20,}/g },
  { label: "openai_project_key", pattern: /sk-proj-[A-Za-z0-9\-_]{20,}/g },
  { label: "openai_key", pattern: /sk-(?!ant-)(?!proj-)[A-Za-z0-9]{20,}/g },
  { label: "cohere_key", pattern: /co-[A-Za-z0-9]{30,}/g },
  { label: "huggingface_token", pattern: /hf_[A-Za-z0-9]{30,}/g },
  // -- Google Cloud --
  { label: "google_api_key", pattern: /AIza[0-9A-Za-z\-_]{35}/g },
  { label: "google_oauth_secret", pattern: /GOCSPX-[A-Za-z0-9\-_]{28}/g },
  { label: "gcloud_access_token", pattern: /ya29\.[A-Za-z0-9\-_]{50,}/g },
  { label: "google_refresh_token", pattern: /1\/\/[A-Za-z0-9\-_]{40,}/g },
  // -- Cloud infrastructure --
  { label: "digitalocean_pat", pattern: /dop_v1_[a-f0-9]{64}/g },
  { label: "digitalocean_oauth", pattern: /doo_v1_[a-f0-9]{64}/g },
  { label: "hashicorp_vault", pattern: /hvs\.[A-Za-z0-9]{24,}/g },
  {
    label: "heroku_api_key",
    pattern: /(?:HEROKU_API_KEY|heroku_api_key)[=:\s"']+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/g
  },
  { label: "vercel_token", pattern: /vercel_[A-Za-z0-9]{24,}/g },
  // -- SaaS --
  { label: "slack_token", pattern: /xox[bpors]-[A-Za-z0-9-]{10,}/g },
  {
    label: "slack_webhook",
    pattern: /hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[A-Za-z0-9]+/g
  },
  { label: "twilio_api_key", pattern: /SK[a-f0-9]{32}/g },
  { label: "sendgrid_key", pattern: /SG\.[A-Za-z0-9\-_]{22,}\.[A-Za-z0-9\-_]{22,}/g },
  { label: "postman_key", pattern: /PMAK-[A-Za-z0-9-]{50,}/g },
  { label: "datadog_api_key", pattern: /dd[a-z]{1,2}_[A-Za-z0-9]{32,40}/g },
  // -- Payments --
  { label: "stripe_secret", pattern: /sk_(?:test|live)_[A-Za-z0-9]{10,}/g },
  { label: "stripe_restricted", pattern: /rk_(?:test|live)_[A-Za-z0-9]{10,}/g },
  { label: "stripe_webhook", pattern: /whsec_[A-Za-z0-9]{32,}/g },
  { label: "square_access_token", pattern: /sq0atp-[A-Za-z0-9\-_]{22,}/g },
  { label: "square_oauth", pattern: /sq0csp-[A-Za-z0-9\-_]{43}/g },
  // -- Package registries --
  { label: "npm_token", pattern: /npm_[A-Za-z0-9]{36,}/g },
  { label: "pypi_token", pattern: /pypi-[A-Za-z0-9\-_]{50,}/g },
  { label: "rubygems_key", pattern: /rubygems_[A-Za-z0-9]{48}/g },
  // -- Auth tokens --
  { label: "jwt", pattern: /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g },
  { label: "bearer_token", pattern: /Bearer\s+[A-Za-z0-9\-._~+/]+=*/g },
  { label: "basic_auth", pattern: /Basic\s+[A-Za-z0-9+/]{10,}={0,2}/g },
  {
    label: "private_key",
    pattern: /-----BEGIN\s+(?:RSA\s+|EC\s+|ED25519\s+|DSA\s+)?PRIVATE\s+KEY-----[\s\S]*?-----END\s+(?:RSA\s+|EC\s+|ED25519\s+|DSA\s+)?PRIVATE\s+KEY-----/g
  },
  // -- Database URLs --
  {
    label: "database_url",
    pattern: /(?:postgres|postgresql|mysql|mongodb|mongodb\+srv|redis):\/\/[^:\s]+:[^@\s]+@[^\s]+/g
  },
  // -- Observability --
  { label: "sentry_dsn", pattern: /https:\/\/[a-f0-9]{32}@[^\s/]+\.ingest\.sentry\.io\/[0-9]+/g },
  { label: "grafana_api_key", pattern: /glc_[A-Za-z0-9\-_]{32,}/g },
  { label: "doppler_token", pattern: /dp\.st\.[A-Za-z0-9_-]{40,}/g },
  // -- Azure / Microsoft --
  {
    label: "azure_connection_string",
    pattern: /DefaultEndpointsProtocol=https?;AccountName=[^;\s]+;AccountKey=[A-Za-z0-9+/]{86}==[^\s"']*/g
  },
  { label: "azure_storage_key", pattern: /AccountKey=([A-Za-z0-9+/]{86}==)/g },
  { label: "azure_sas_token", pattern: /[?&]sig=([A-Za-z0-9%+/=]{40,})/g },
  // -- Shopify --
  { label: "shopify_access_token", pattern: /shpat_[a-fA-F0-9]{20,}/g },
  { label: "shopify_custom_app", pattern: /shpca_[a-fA-F0-9]{20,}/g },
  { label: "shopify_private_app", pattern: /shppa_[a-fA-F0-9]{20,}/g },
  { label: "shopify_shared_secret", pattern: /shpss_[a-fA-F0-9]{20,}/g },
  // -- Additional SaaS --
  { label: "mailgun_api_key", pattern: /key-[a-z0-9]{30,}/g },
  { label: "mailchimp_api_key", pattern: /[a-f0-9]{32}-us\d{1,2}/g },
  { label: "linear_api_key", pattern: /lin_api_[A-Za-z0-9]{40,}/g },
  {
    label: "terraform_cloud_token",
    pattern: /[A-Za-z0-9]{14}\.atlasv1\.[A-Za-z0-9\-_]{60,}/g
  },
  { label: "pulumi_token", pattern: /pul-[a-f0-9]{40}/g },
  { label: "docker_pat", pattern: /dckr_pat_[A-Za-z0-9\-_]{24,}/g },
  { label: "age_secret_key", pattern: /AGE-SECRET-KEY-1[A-Za-z0-9]{58}/g },
  // -- SSH public keys --
  { label: "ssh_public_key", pattern: /ssh-(?:rsa|ed25519|dss)\s+[A-Za-z0-9+/]{60,}={0,2}/g },
  {
    label: "ssh_ecdsa_key",
    pattern: /ecdsa-sha2-nistp(?:256|384|521)\s+[A-Za-z0-9+/]{60,}={0,2}/g
  },
  // -- PII --
  { label: "email", pattern: /(?<![:/])[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g },
  {
    label: "credit_card",
    pattern: /\b(?:4[0-9]{3}|5[1-5][0-9]{2}|3[47][0-9]{2}|6(?:011|5[0-9]{2}))[-\s]?[0-9]{4}[-\s]?[0-9]{4}[-\s]?[0-9]{3,4}\b/g
  },
  { label: "us_ssn", pattern: /\b\d{3}-\d{2}-\d{4}\b/g },
  { label: "phone_us", pattern: /\+1[-.\s]?\(?[2-9]\d{2}\)?[-.\s]?[2-9]\d{2}[-.\s]?\d{4}/g },
  // -- Generic env var secrets (last -- most generic) --
  {
    label: "env_secret",
    pattern: /(?:PASSWORD|PASSWD|SECRET|API_KEY|PRIVATE_KEY|ACCESS_KEY|AUTH_TOKEN|ENCRYPTION_KEY|SIGNING_KEY|DB_PASSWORD|DATABASE_PASSWORD)\s*[=:]\s*["']?([^\s"']{8,})["']?/gi
  }
];

// src/detector.ts
function detectSecrets(text, patterns = PATTERNS) {
  const found = [];
  const seen = /* @__PURE__ */ new Set();
  const claimed = [];
  const overlaps = (start, end) => claimed.some((span) => start < span.end && end > span.start);
  for (const { label, pattern } of patterns) {
    const regex = new RegExp(pattern.source, pattern.flags);
    let match = regex.exec(text);
    while (match !== null) {
      const start = match.index;
      const end = start + match[0].length;
      const value = match[1] ?? match[0];
      if (match[0].length > 0 && !overlaps(start, end) && !seen.has(value) && value.length >= MIN_SECRET_LENGTH) {
        seen.add(value);
        claimed.push({ start, end });
        found.push({ label, value });
      }
      if (match[0].length === 0) regex.lastIndex += 1;
      match = regex.exec(text);
    }
  }
  return found;
}

// src/redactor.ts
var tokenPattern = new RegExp(
  `${escapeRegExp(REDACTED_PREFIX)}[A-Za-z0-9_]+${escapeRegExp(REDACTED_SUFFIX)}`,
  "g"
);
function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function placeholdersIn(text) {
  return text.match(tokenPattern) ?? [];
}
function redactString(text, vault) {
  if (text.length === 0) return { text, tokens: [] };
  let result = vault.scrubText(text);
  for (const secret of detectSecrets(result)) {
    vault.store(secret.label, secret.value);
  }
  result = vault.scrubText(result);
  if (result === text) return { text, tokens: [] };
  return { text: result, tokens: Array.from(new Set(placeholdersIn(result))) };
}
function redactDeep(value, vault) {
  const tokens = /* @__PURE__ */ new Set();
  const walk = (input, seen) => {
    if (typeof input === "string") {
      const result = redactString(input, vault);
      for (const token of result.tokens) tokens.add(token);
      return result.text;
    }
    if (input === null || typeof input !== "object") return input;
    if (seen.has(input)) return input;
    if (Array.isArray(input)) {
      seen.add(input);
      let changed2 = false;
      const next2 = input.map((item) => {
        const redacted = walk(item, seen);
        if (redacted !== item) changed2 = true;
        return redacted;
      });
      return changed2 ? next2 : input;
    }
    if (!isPlainObject(input)) return input;
    seen.add(input);
    let changed = false;
    const next = {};
    for (const [key, item] of Object.entries(input)) {
      const redacted = walk(item, seen);
      if (redacted !== item) changed = true;
      next[key] = redacted;
    }
    return changed ? next : input;
  };
  return { value: walk(value, /* @__PURE__ */ new WeakSet()), tokens: Array.from(tokens) };
}
function unredactDeep(value, vault) {
  const walk = (input, seen) => {
    if (typeof input === "string") return vault.unscrubText(input);
    if (input === null || typeof input !== "object") return input;
    if (seen.has(input)) return input;
    if (Array.isArray(input)) {
      seen.add(input);
      let changed2 = false;
      const next2 = input.map((item) => {
        const restored = walk(item, seen);
        if (restored !== item) changed2 = true;
        return restored;
      });
      return changed2 ? next2 : input;
    }
    if (!isPlainObject(input)) return input;
    seen.add(input);
    let changed = false;
    const next = {};
    for (const [key, item] of Object.entries(input)) {
      const restored = walk(item, seen);
      if (restored !== item) changed = true;
      next[key] = restored;
    }
    return changed ? next : input;
  };
  return walk(value, /* @__PURE__ */ new WeakSet());
}
function isPlainObject(value) {
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

// src/messages.ts
function isRecord(value) {
  return typeof value === "object" && value !== null;
}
function collect(target, tokens) {
  for (const token of tokens) target.add(token);
}
function redactToolResultValue(result, vault, tokens) {
  if (!isRecord(result)) return result;
  let changed = false;
  const next = { ...result };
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
function redactPart(part, vault, tokens) {
  if (!isRecord(part)) return part;
  let changed = false;
  const next = { ...part };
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
function redactContent(content, vault, tokens) {
  if (!Array.isArray(content)) return content;
  let changed = false;
  const next = content.map((part) => {
    const redacted = redactPart(part, vault, tokens);
    if (redacted !== part) changed = true;
    return redacted;
  });
  return changed ? next : content;
}
function redactSessionRequest(event, vault) {
  const tokens = /* @__PURE__ */ new Set();
  if (Array.isArray(event.system)) {
    const system = event.system;
    for (let index = 0; index < system.length; index += 1) {
      const part = system[index];
      if (!isRecord(part) || typeof part.text !== "string") continue;
      const redacted = redactString(part.text, vault);
      collect(tokens, redacted.tokens);
      if (redacted.text !== part.text) system[index] = { ...part, text: redacted.text };
    }
  }
  if (Array.isArray(event.messages)) {
    const messages = event.messages;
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
function redactPrompt(event, vault) {
  const prompt = event.prompt;
  if (!isRecord(prompt) || typeof prompt.text !== "string") return [];
  const redacted = redactString(prompt.text, vault);
  if (redacted.text !== prompt.text) {
    try {
      prompt.text = redacted.text;
    } catch {
    }
  }
  return redacted.tokens;
}

// src/vault.ts
function escapeRegExp2(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function compile(map, version) {
  if (map.size === 0) return void 0;
  const keys = Array.from(map.keys()).sort((a, b) => b.length - a.length);
  return {
    version,
    pattern: new RegExp(keys.map(escapeRegExp2).join("|"), "g"),
    replacement: (match) => map.get(match)
  };
}
function createVault() {
  const tokenByValue = /* @__PURE__ */ new Map();
  const valueByToken = /* @__PURE__ */ new Map();
  let nextId = 0;
  let version = 0;
  let byValue;
  let byToken;
  function freshToken(name) {
    const base = name.replace(/[^A-Za-z0-9_]/g, "_") || "secret";
    for (; ; ) {
      nextId += 1;
      const token = `${REDACTED_PREFIX}${base}_${nextId}${REDACTED_SUFFIX}`;
      if (!valueByToken.has(token)) return token;
    }
  }
  function store(name, value) {
    const existing = tokenByValue.get(value);
    if (existing !== void 0) return existing;
    const token = freshToken(name);
    tokenByValue.set(value, token);
    valueByToken.set(token, value);
    version += 1;
    return token;
  }
  function scrubText(text) {
    if (text.length === 0 || tokenByValue.size === 0) return text;
    if (byValue === void 0 || byValue.version !== version)
      byValue = compile(tokenByValue, version);
    const compiled = byValue;
    if (compiled === void 0) return text;
    return text.replace(compiled.pattern, (match) => compiled.replacement(match) ?? match);
  }
  function unscrubText(text) {
    if (text.length === 0 || valueByToken.size === 0) return text;
    if (byToken === void 0 || byToken.version !== version)
      byToken = compile(valueByToken, version);
    const compiled = byToken;
    if (compiled === void 0) return text;
    return text.replace(compiled.pattern, (match) => compiled.replacement(match) ?? match);
  }
  return {
    store,
    scrubText,
    unscrubText,
    get size() {
      return tokenByValue.size;
    }
  };
}

// src/plugin.ts
function addAll(target, tokens) {
  for (const token of tokens) target.add(token);
}
function typeNames(tokens) {
  const types = /* @__PURE__ */ new Set();
  for (const token of tokens) {
    if (!token.startsWith(REDACTED_PREFIX) || !token.endsWith(REDACTED_SUFFIX)) continue;
    const label = token.slice(REDACTED_PREFIX.length, token.length - REDACTED_SUFFIX.length);
    types.add(label.replace(/_\d+$/, ""));
  }
  return Array.from(types);
}
function redactResult(result, vault, tokens) {
  if (!isRecord(result)) return result;
  let changed = false;
  const next = { ...result };
  if (result.output !== void 0) {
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
  if (result.metadata !== void 0) {
    const redacted = redactDeep(result.metadata, vault);
    addAll(tokens, redacted.tokens);
    if (redacted.value !== result.metadata) {
      next.metadata = redacted.value;
      changed = true;
    }
  }
  return changed ? next : result;
}
function redactError(error, vault, tokens) {
  if (typeof error !== "object" || error === null) return;
  const record = error;
  if (typeof record.message === "string") {
    const redacted = redactString(record.message, vault);
    addAll(tokens, redacted.tokens);
    if (redacted.text !== record.message) {
      try {
        record.message = redacted.text;
      } catch {
      }
    }
  }
  if (record.metadata !== void 0) {
    const redacted = redactDeep(record.metadata, vault);
    addAll(tokens, redacted.tokens);
    if (redacted.value !== record.metadata) {
      try {
        record.metadata = redacted.value;
      } catch {
      }
    }
  }
}
var SecretRedactor = {
  id: "opencode-secret-redactor",
  setup: async (ctx) => {
    const vault = createVault();
    const logging = ctx.options?.log !== false;
    const log = (message) => {
      if (logging) console.warn(`[secret-redactor] ${message}`);
    };
    await ctx.session.hook("prompt", (event) => {
      const tokens = redactPrompt(event, vault);
      if (tokens.length > 0)
        log(
          `Redacted ${tokens.length} secret(s) from user prompt: ${typeNames(tokens).join(", ")}`
        );
    });
    const requestHook = (event, kind) => {
      const tokens = redactSessionRequest(event, vault);
      if (tokens.length > 0)
        log(
          `Redacted ${tokens.length} secret(s) from ${kind} request: ${typeNames(tokens).join(", ")}`
        );
    };
    await ctx.session.hook("context", (event) => requestHook(event, "LLM context"));
    await ctx.session.hook("compaction", (event) => requestHook(event, "compaction"));
    await ctx.session.hook("generate", (event) => requestHook(event, "generate"));
    await ctx.session.hook("title", (event) => requestHook(event, "title"));
    await ctx.tool.hook("execute.before", (event) => {
      if (!UNREDACT_INPUT_TOOLS.includes(event.tool)) return;
      const restored = unredactDeep(event.input, vault);
      if (restored !== event.input) event.input = restored;
    });
    await ctx.tool.hook("execute.after", (event) => {
      const tokens = /* @__PURE__ */ new Set();
      if (event.status === "error") {
        redactError(event.error, vault, tokens);
      } else {
        const redacted = redactResult(event.result, vault, tokens);
        if (redacted !== event.result) event.result = redacted;
      }
      if (tokens.size > 0) {
        log(
          `Redacted ${tokens.size} secret(s) from ${event.tool}: ${typeNames(tokens).join(", ")}`
        );
      }
    });
  }
};
var plugin_default = SecretRedactor;

export {
  PATTERNS,
  detectSecrets,
  placeholdersIn,
  redactString,
  redactDeep,
  unredactDeep,
  redactSessionRequest,
  redactPrompt,
  createVault,
  SecretRedactor,
  plugin_default
};
//# sourceMappingURL=chunk-HAKQDC73.js.map