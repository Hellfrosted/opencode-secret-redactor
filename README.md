# opencode-secret-redactor (OpenCode v2 port)

An [OpenCode](https://github.com/anomalyco/opencode) plugin that keeps secrets out of LLM
context. Secrets found in tool output, user prompts, and conversation history are replaced with
`🔒label_N🔓` placeholders before the model sees them, then transparently restored when a tool
needs the real value for execution.

This repository is a fork of
[`casonadams/opencode-secret-redactor`](https://github.com/casonadams/opencode-secret-redactor)
ported to the **OpenCode v2 plugin API** (`@opencode/plugin`, OpenCode 2.x). The original 0.5.1
targeted the v1 API (`@opencode-ai/plugin`) and does not load on OpenCode 2.x.

## Requirements

- OpenCode v2 (`@opencode/cli` >= 2.0.0; tested with **2.6.3**)
- Node.js 20+ (only for building from source)

## Install

```sh
opencode plugin add git+https://github.com/Hellfrosted/opencode-secret-redactor.git
```

or the GitHub shorthand:

```sh
opencode plugin add github:Hellfrosted/opencode-secret-redactor
```

The built `dist/` is committed and has no runtime dependencies, so the install needs no build step.

Remove it again with:

```sh
opencode plugin remove opencode-secret-redactor
```

> Why no npm package? This fork is not published to npm (the original
> `opencode-secret-redactor@0.5.1` there is the v1-only release). Install from Git.
>
> Note for maintainers: the package deliberately has no `build`, `prepare`, `prepack`,
> `preinstall`, `install`, or `postinstall` script. OpenCode 2.6.3's bundled npm runs "git dep
> preparation" for any Git dependency that declares one of those scripts, and that preparation is
> broken in 2.6.3 (`Unrecognized flag: --no-dry-run`). The compile script is therefore named
> `compile`; keep it that way, or `opencode plugin add <git>` will fail again.

## Detected secret types

AWS keys, GitHub/GitLab tokens, OpenAI/Anthropic keys, Google Cloud credentials, Stripe keys,
Slack tokens, JWTs, private keys, database connection strings, Azure/Shopify/Docker/PyPI/npm
tokens, and more, plus PII patterns (email, credit card, US SSN, phone). See
[`src/patterns.ts`](src/patterns.ts) for the full list.

## How it works (OpenCode v2 hooks)

| Hook | What it does |
|---|---|
| `ctx.session.hook("prompt")` | Redacts the user's prompt text before it is stored in the session. |
| `ctx.session.hook("context" \| "compaction" \| "generate" \| "title")` | Redacts everything sent to the model: system parts, message text/reasoning parts, `tool-call` inputs, and `tool-result` values (text/json/content). |
| `ctx.tool.hook("execute.after")` | Redacts tool results (`output`, `content`, `metadata`) and tool error messages before the model or session store sees them. Applies to every tool (`shell`, `read`, `grep`, `webfetch`, `subagent`, `skill`, MCP tools, ...). |
| `ctx.tool.hook("execute.before")` | Restores placeholders back to real secrets in the arguments of `shell`, `bash`, `write`, `edit`, and `patch`, so commands run with the real value. |

Detection is regex based (`src/detector.ts` + `src/patterns.ts`). Placeholders are allocated by a
per-process in-memory vault (`src/vault.ts`) with strictly unique numbering, so two different
secrets of the same type can never share a placeholder (a bug in the original 0.5.1).

A one-line summary is logged per redaction event (visible with `opencode --print-logs --log-level debug`).
Set plugin option `log: false` to silence it.

## Verify it is working

1. Install the plugin (`opencode plugin add github:Hellfrosted/opencode-secret-redactor`).
2. Confirm it loaded (note: `opencode plugin list` does not reliably show git-installed plugins):

   ```sh
   opencode --standalone --print-logs --log-level debug debug config 2>&1 | grep 'loading plugin'
   ```

   You should see a line for `opencode-secret-redactor` pointing at
   `~/.cache/opencode/npm/git-opencode-secret-redactor-.../dist/plugin.js` and no
   `failed to load plugin` warning.

3. Create a fake secret file:

   ```sh
   echo "token=ghp_$(printf 'A%.0s' {1..36})" > /tmp/fake-secret.txt
   ```

4. Ask the agent to read `/tmp/fake-secret.txt`. The model should report seeing
   `🔒github_pat_1🔓` (not the raw token), the session store holds the placeholder, and the log
   contains `[secret-redactor] Redacted 1 secret(s) from read: github_pat`.
5. Ask the agent to run a `shell` command containing `🔒github_pat_1🔓`, e.g.
   `echo '🔒github_pat_1🔓'`. The real `ghp_AAA...` value is printed, proving `execute.before`
   restored it.

## Development

```sh
npm install
npm run typecheck   # tsc against @opencode/plugin 2.6.3
npm test            # vitest (unit + fake-v2-context harness)
npm run compile     # tsup -> dist/ (commit dist/ after building)
npm run e2e         # end-to-end against the public Git spec (non-local install)
E2E_PLUGIN=local npm run e2e   # same checks against the working tree
```

`npm run e2e` starts a stub model server, loads the plugin into a throwaway OpenCode v2 profile
using the same public Git spec users install (non-local), and asserts that a secret read by the
model never reaches any model request, the placeholder is used, and the shell tool received the
restored real value. `E2E_PLUGIN=local npm run e2e` points the profile at this checkout instead.

> Current status: verified against OpenCode **2.6.3** on 2026-12-18 (70 unit tests + E2E pass; the
> original plugin fails to load on 2.6.3 with `Plugin must export a default definition with an id
> and an effect or setup function`).

## Security notes

- This is context hygiene, not an exfiltration firewall. The `shell` tool can still read
  environment variables or files directly without the model ever seeing the secret, and a
  prompt-injected instruction can reference a placeholder by name, which `execute.before` will
  restore. Treat it as protection against secrets leaking into model context, logs, and session
  history.
- The vault is in-memory per server process. After a restart, placeholders already stored in old
  sessions can no longer be resolved (new tool calls using them run literally).
- Pattern matching has false positives (emails, phone numbers, public keys, generic `PASSWORD=`
  values). Raise the minimum length or trim [`PATTERNS`](src/patterns.ts) if that bothers you.
- OpenCode v2 also ships a built-in secret store (`request_secret` tool) for env-var secrets entered
  by the user; this plugin complements it by catching secrets that appear in arbitrary output.

## License

[MIT](LICENSE). Original work by casonadams; v2 port by Hellfrosted.
