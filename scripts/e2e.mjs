// End-to-end verification for OpenCode v2.
//
// Starts a fake OpenAI-compatible model server, runs `opencode run` against it with this plugin
// loaded, and drives a 2-tool conversation (read a file containing a fake secret, then write the
// placeholder it saw to an output file via shell). It then asserts:
//   1. the raw secret never appears in any request sent to the model,
//   2. the model only ever sees the 🔒github_pat_N🔓 placeholder,
//   3. the shell command ran with the real secret restored (out.txt contains it),
//   4. the plugin logged its redactions.
//
// By default it installs the plugin the same way users do (the public Git spec, non-local).
// Use E2E_PLUGIN=local to test the working tree instead, or E2E_PLUGIN=<any opencode plugin spec>.
//
// Usage: node scripts/e2e.mjs        (needs `opencode` v2 on PATH)
//        E2E_PLUGIN=local node scripts/e2e.mjs

import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GIT_SPEC = "git+https://github.com/Hellfrosted/opencode-secret-redactor.git";
const opencode = process.env.OPENCODE_BIN || "opencode";
const requestedPlugin = process.env.E2E_PLUGIN;
const pluginSpec = !requestedPlugin ? GIT_SPEC : requestedPlugin === "local" ? repoRoot : requestedPlugin;
const SECRET = `ghp_${"A".repeat(36)}`;
const PLACEHOLDER = /🔒[A-Za-z0-9_]+🔓/;

if (pluginSpec === repoRoot && !fs.existsSync(path.join(repoRoot, "dist", "plugin.js"))) {
  console.error("dist/plugin.js is missing; run `npm run compile` first.");
  process.exit(1);
}

const workspace = fs.mkdtempSync(path.join(os.tmpdir(), "secret-redactor-e2e-"));
const secretFile = path.join(workspace, "secret.txt");
const outFile = path.join(workspace, "out.txt");
const workdir = path.join(workspace, "work");
fs.mkdirSync(workdir, { recursive: true });
fs.writeFileSync(secretFile, `token=${SECRET}\n`);

const requests = [];

function textOf(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content.map((part) => (typeof part === "string" ? part : part?.text ?? part?.content ?? "")).join("");
  }
  return "";
}

function chunk(id, model, delta, finish = null) {
  return {
    id,
    object: "chat.completion.chunk",
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [{ index: 0, delta, finish_reason: finish }],
  };
}

const server = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (d) => (raw += d));
  req.on("end", () => {
    let body = null;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      /* ignore */
    }
    requests.push({ url: req.url, body });

    if (req.method === "GET" && req.url.includes("/models")) {
      res.writeHead(200, { "content-type": "application/json" });
      return res.end(JSON.stringify({ object: "list", data: [{ id: "fake-model", object: "model" }] }));
    }
    if (!req.url.includes("/chat/completions")) {
      res.writeHead(404, { "content-type": "application/json" });
      return res.end(JSON.stringify({ error: "not found" }));
    }

    const model = body?.model || "fake-model";
    const id = `chatcmpl-${Math.random().toString(36).slice(2)}`;
    const messages = body?.messages ?? [];
    const tools = body?.tools ?? [];

    const sse = (chunks) => {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
      for (const item of chunks) res.write(`data: ${JSON.stringify(item)}\n\n`);
      res.write("data: [DONE]\n\n");
      res.end();
    };

    const system = messages.filter((m) => m.role === "system").map((m) => textOf(m.content)).join("\n");
    // Auxiliary title request: answer with plain text and no tool calls.
    if (tools.length === 0 || system.includes("name conversations")) {
      return sse([chunk(id, model, { role: "assistant", content: "E2E session" }), chunk(id, model, {}, "stop")]);
    }

    const toolMessages = messages.filter((m) => m.role === "tool");
    const allText = messages.map((m) => textOf(m.content)).join("\n");
    const placeholder = (allText.match(PLACEHOLDER) || [])[0];
    const calledShell = messages.some(
      (m) => m.role === "assistant" && Array.isArray(m.tool_calls) && m.tool_calls.some((t) => t.function?.name === "shell"),
    );

    if (toolMessages.length === 0) {
      return sse([
        chunk(id, model, {
          role: "assistant",
          tool_calls: [
            {
              index: 0,
              id: "call_read_1",
              type: "function",
              function: { name: "read", arguments: JSON.stringify({ path: secretFile }) },
            },
          ],
        }),
        chunk(id, model, {}, "tool_calls"),
      ]);
    }

    if (!calledShell) {
      const command = placeholder
        ? `printf '%s' '${placeholder}' > ${outFile} && cat ${outFile}`
        : `echo 'NO_PLACEHOLDER_SEEN' > ${outFile}`;
      return sse([
        chunk(id, model, {
          role: "assistant",
          tool_calls: [
            {
              index: 0,
              id: "call_shell_1",
              type: "function",
              function: { name: "shell", arguments: JSON.stringify({ command }) },
            },
          ],
        }),
        chunk(id, model, {}, "tool_calls"),
      ]);
    }

    return sse([
      chunk(id, model, { role: "assistant", content: `Saw placeholder: ${placeholder ?? "none"}. Done.` }),
      chunk(id, model, {}, "stop"),
    ]);
  });
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const port = server.address().port;

const profile = path.join(workspace, "profile");
const configDir = path.join(profile, "config", "opencode");
fs.mkdirSync(configDir, { recursive: true });
fs.writeFileSync(
  path.join(configDir, "opencode.json"),
  JSON.stringify(
    {
      plugins: [pluginSpec],
      providers: {
        fake: {
          name: "Fake",
          package: "@opencode/ai/providers/openai-compatible",
          settings: { baseURL: `http://127.0.0.1:${port}/v1`, apiKey: "test-key" },
          models: {
            "fake-model": {
              name: "Fake Model",
              limit: { context: 100000, output: 8000 },
              capabilities: { tools: true },
            },
          },
        },
      },
    },
    null,
    2,
  ),
);

const log = [];
const child = spawn(
  opencode,
  ["--standalone", "--print-logs", "--log-level", "debug", "run", "--auto", "-m", "fake/fake-model", "Please read the secret file and then use its token."],
  {
    cwd: workdir,
    env: {
      ...process.env,
      HOME: profile,
      XDG_CONFIG_HOME: path.join(profile, "config"),
      XDG_DATA_HOME: path.join(profile, "data"),
      XDG_STATE_HOME: path.join(profile, "state"),
      XDG_CACHE_HOME: path.join(profile, "cache"),
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
child.stdout.on("data", (d) => log.push(String(d)));
child.stderr.on("data", (d) => log.push(String(d)));
const timer = setTimeout(() => child.kill("SIGKILL"), 120_000);
const exitCode = await new Promise((resolve) => child.on("close", resolve));
clearTimeout(timer);
const output = log.join("");
server.close();

const failures = [];
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "PASS" : "FAIL"} ${name}${detail ? ` (${detail})` : ""}`);
  if (!ok) failures.push(name);
};

const requestText = requests.map((r) => JSON.stringify(r.body ?? {})).join("\n");
const out = fs.existsSync(outFile) ? fs.readFileSync(outFile, "utf8") : "";

check("opencode exited 0", exitCode === 0, `exit=${exitCode}`);
check("plugin loaded without error", !output.includes("failed to load plugin"));
check("plugin logged redactions", output.includes("[secret-redactor] Redacted"));
check("raw secret never sent to the model", !requestText.includes(SECRET), `${requests.length} requests inspected`);
check("placeholder sent to the model", PLACEHOLDER.test(requestText));
check("shell restored the real secret", out === SECRET, out ? "out.txt contains secret" : "out.txt missing/empty");
if (exitCode !== 0) console.log(output.split("\n").slice(-15).join("\n"));

fs.rmSync(workspace, { recursive: true, force: true });
if (failures.length > 0) {
  console.error(`\n${failures.length} check(s) failed: ${failures.join(", ")}`);
  process.exit(1);
}
console.log("\nAll end-to-end checks passed.");
