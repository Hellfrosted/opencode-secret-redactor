import type { Context } from "@opencode/plugin";
import { describe, expect, it, vi } from "vitest";
import SecretRedactorDefault, { SecretRedactor } from "./plugin.js";

const GH_A = `ghp_${"A".repeat(36)}`;
const GH_B = `ghp_${"B".repeat(36)}`;

type HookFn = (event: never) => unknown;
type HookName = "prompt" | "context" | "compaction" | "generate" | "title";
type ToolHookName = "execute.before" | "execute.after";

function createHarness(options: Record<string, unknown> = {}) {
  const sessionHooks = new Map<string, HookFn[]>();
  const toolHooks = new Map<string, HookFn[]>();

  const register = (map: Map<string, HookFn[]>) => (name: string, callback: HookFn) => {
    const list = map.get(name) ?? [];
    list.push(callback);
    map.set(name, list);
    return Promise.resolve({ dispose: async () => {} });
  };

  const ctx = {
    options,
    session: { hook: register(sessionHooks) },
    tool: { hook: register(toolHooks) },
  } as unknown as Context;

  const ready = SecretRedactor.setup(ctx);

  const call = <T>(map: Map<string, HookFn[]>, name: string, event: T): T => {
    for (const callback of map.get(name) ?? []) callback(event as never);
    return event;
  };

  return {
    ready,
    sessionNames: () => Array.from(sessionHooks.keys()).sort(),
    toolNames: () => Array.from(toolHooks.keys()).sort(),
    session: <T>(name: HookName, event: T): T => {
      call(sessionHooks, name, event);
      return event;
    },
    tool: <T>(name: ToolHookName, event: T): T => {
      call(toolHooks, name, event);
      return event;
    },
  };
}

describe("SecretRedactor v2 plugin definition", () => {
  it("exports the v2 shape: default object with id and setup", () => {
    expect(SecretRedactorDefault).toBe(SecretRedactor);
    expect(SecretRedactor.id).toBe("opencode-secret-redactor");
    expect(typeof SecretRedactor.setup).toBe("function");
  });

  it("registers the v2 session and tool hooks", async () => {
    const harness = createHarness();
    await harness.ready;

    expect(harness.sessionNames()).toEqual([
      "compaction",
      "context",
      "generate",
      "prompt",
      "title",
    ]);
    expect(harness.toolNames()).toEqual(["execute.after", "execute.before"]);
  });

  it("redacts secrets in the user prompt hook", async () => {
    const harness = createHarness({ log: false });
    await harness.ready;
    const event = { sessionID: "s1", prompt: { text: `my token is ${GH_A}` } };

    harness.session("prompt", event);

    expect(event.prompt.text).toBe("my token is 🔒github_pat_1🔓");
  });

  it("redacts secrets in the LLM context hook", async () => {
    const harness = createHarness({ log: false });
    await harness.ready;
    const event = {
      system: [{ type: "text", text: "system" }],
      messages: [
        { role: "user", content: [{ type: "text", text: `key ${GH_A}` }] },
        {
          role: "tool",
          content: [
            {
              type: "tool-result",
              id: "1",
              name: "read",
              result: { type: "text", value: `out ${GH_B}` },
            },
          ],
        },
      ],
    };

    harness.session("context", event);

    expect((event.messages[0].content[0] as { text: string }).text).toBe("key 🔒github_pat_1🔓");
    const toolPart = event.messages[1].content[0] as { result: { value: string } };
    expect(toolPart.result.value).toBe("out 🔒github_pat_2🔓");
    expect(event.system[0].text).toBe("system");
  });

  it("redacts secrets in compaction, generate and title requests too", async () => {
    const harness = createHarness({ log: false });
    await harness.ready;

    for (const hook of ["compaction", "generate", "title"] as const) {
      const event = {
        system: [],
        messages: [{ role: "user", content: [{ type: "text", text: `key ${GH_A}` }] }],
      };
      harness.session(hook, event);
      expect((event.messages[0].content[0] as { text: string }).text).toBe("key 🔒github_pat_1🔓");
    }
  });
});

describe("tool.execute.after (v2)", () => {
  it("redacts output, content, metadata and fires a log line", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const harness = createHarness();
    await harness.ready;
    const event = {
      tool: "shell",
      status: "completed" as const,
      input: { command: "cat .env" },
      result: {
        output: { stdout: `token ${GH_A}` },
        content: `output: ${GH_A}`,
        metadata: { stderr: `also ${GH_A}` },
      },
    };

    harness.tool("execute.after", event);

    const result = event.result as {
      output: { stdout: string };
      content: string;
      metadata: { stderr: string };
    };
    expect(result.output.stdout).toBe("token 🔒github_pat_1🔓");
    expect(result.content).toBe("output: 🔒github_pat_1🔓");
    expect(result.metadata.stderr).toBe("also 🔒github_pat_1🔓");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("Redacted 1 secret(s) from shell"));
    warn.mockRestore();
  });

  it("redacts content items in the array form", async () => {
    const harness = createHarness({ log: false });
    await harness.ready;
    const event = {
      tool: "read",
      status: "completed" as const,
      input: {},
      result: {
        content: [
          { type: "text", text: `line: ${GH_A}` },
          { type: "file", uri: "data:image/png;base64,AAAA", mime: "image/png" },
        ],
      },
    };

    harness.tool("execute.after", event);

    const content = (event.result as { content: Array<Record<string, unknown>> }).content;
    expect(content[0].text).toBe("line: 🔒github_pat_1🔓");
    expect(content[1]).toEqual({
      type: "file",
      uri: "data:image/png;base64,AAAA",
      mime: "image/png",
    });
  });

  it("redacts tool error messages and metadata", async () => {
    const harness = createHarness({ log: false });
    await harness.ready;
    const event = {
      tool: "shell",
      status: "error" as const,
      input: {},
      error: { message: `command failed with ${GH_A}`, metadata: { hint: GH_A } },
    };

    harness.tool("execute.after", event);

    expect((event.error as { message: string }).message).toBe(
      "command failed with 🔒github_pat_1🔓",
    );
    expect((event.error as { metadata: { hint: string } }).metadata.hint).toBe("🔒github_pat_1🔓");
  });

  it("does not collide placeholders for two secrets of the same type", async () => {
    const harness = createHarness({ log: false });
    await harness.ready;
    const first = harness.tool("execute.after", {
      tool: "read",
      status: "completed" as const,
      input: {},
      result: { content: `a ${GH_A}` },
    });
    const second = harness.tool("execute.after", {
      tool: "read",
      status: "completed" as const,
      input: {},
      result: { content: `b ${GH_B}` },
    });

    const aToken = (first.result as { content: string }).content.replace("a ", "");
    const bToken = (second.result as { content: string }).content.replace("b ", "");
    expect(aToken).not.toBe(bToken);

    // Using the first placeholder in a shell command must restore the first secret, not the second.
    const before = harness.tool("execute.before", {
      tool: "shell",
      input: { command: `echo ${aToken}` },
    });
    expect((before.input as { command: string }).command).toBe(`echo ${GH_A}`);
  });
});

describe("tool.execute.before (v2)", () => {
  it("restores placeholders in shell, bash, write, edit and patch inputs", async () => {
    const harness = createHarness({ log: false });
    await harness.ready;
    harness.tool("execute.after", {
      tool: "shell",
      status: "completed" as const,
      input: {},
      result: { content: GH_A },
    });
    const token = "🔒github_pat_1🔓";

    for (const tool of ["shell", "bash", "write", "edit", "patch"]) {
      const event = {
        tool,
        input: { command: `curl -H 'Authorization: Bearer ${token}'`, nested: { text: token } },
      };
      harness.tool("execute.before", event);
      const input = event.input as { command: string; nested: { text: string } };
      expect(input.command).toBe(`curl -H 'Authorization: Bearer ${GH_A}'`);
      expect(input.nested.text).toBe(GH_A);
    }
  });

  it("does not unredact placeholders for other tools", async () => {
    const harness = createHarness({ log: false });
    await harness.ready;
    const event = { tool: "read", input: { path: "🔒github_pat_1🔓" } };

    harness.tool("execute.before", event);

    expect((event.input as { path: string }).path).toBe("🔒github_pat_1🔓");
  });

  it("round-trips: redact a bash output then reuse the placeholder in a new command", async () => {
    const harness = createHarness({ log: false });
    await harness.ready;
    const after = harness.tool("execute.after", {
      tool: "shell",
      status: "completed" as const,
      input: { command: "printenv GITHUB_TOKEN" },
      result: { content: `GITHUB_TOKEN=${GH_A}\n` },
    });
    const placeholder = (after.result as { content: string }).content.split("=")[1].trim();
    const before = harness.tool("execute.before", {
      tool: "shell",
      input: { command: `gh auth login --with-token <<< '${placeholder}'` },
    });

    expect(placeholder).toBe("🔒github_pat_1🔓");
    expect((before.input as { command: string }).command).toBe(
      `gh auth login --with-token <<< '${GH_A}'`,
    );
  });
});
