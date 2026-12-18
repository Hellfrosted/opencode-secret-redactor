import { describe, expect, it } from "vitest";
import { redactPrompt, redactSessionRequest } from "./messages.js";
import { createVault } from "./vault.js";

const GH_A = `ghp_${"A".repeat(36)}`;
const GH_B = `ghp_${"B".repeat(36)}`;

describe("redactSessionRequest", () => {
  it("redacts text and reasoning parts of messages", () => {
    const vault = createVault();
    const messages = [
      {
        role: "user",
        content: [{ type: "text", text: `my token is ${GH_A}` }],
      },
      {
        role: "assistant",
        content: [
          { type: "reasoning", text: `thinking about ${GH_A}` },
          { type: "text", text: "done" },
        ],
      },
    ];

    const tokens = redactSessionRequest({ messages }, vault);
    const content0 = messages[0].content[0] as { text: string };
    const content1 = messages[1].content as Array<{ type: string; text?: string }>;

    expect(content0.text).toBe("my token is 🔒github_pat_1🔓");
    expect(content1[0].text).toBe("thinking about 🔒github_pat_1🔓");
    expect(content1[1].text).toBe("done");
    expect(tokens).toEqual(["🔒github_pat_1🔓"]);
  });

  it("redacts tool-call inputs", () => {
    const vault = createVault();
    const messages = [
      {
        role: "assistant",
        content: [
          {
            type: "tool-call",
            id: "call_1",
            name: "shell",
            input: { command: `curl -H 'Authorization: Bearer ${GH_A}'` },
          },
        ],
      },
    ];

    redactSessionRequest({ messages }, vault);
    const part = messages[0].content[0] as { input: { command: string } };

    expect(part.input.command).toBe("curl -H 'Authorization: Bearer 🔒github_pat_1🔓'");
  });

  it("redacts tool-result text, json and content values", () => {
    const vault = createVault();
    const messages = [
      {
        role: "tool",
        content: [
          {
            type: "tool-result",
            id: "c1",
            name: "shell",
            result: { type: "text", value: `out ${GH_A}` },
          },
          {
            type: "tool-result",
            id: "c2",
            name: "shell",
            result: { type: "json", value: { token: GH_B } },
          },
          {
            type: "tool-result",
            id: "c3",
            name: "read",
            result: { type: "content", value: [{ type: "text", text: `line ${GH_A}` }] },
          },
        ],
      },
    ];

    redactSessionRequest({ messages }, vault);
    const parts = messages[0].content as Array<{ result: { value: unknown } }>;

    expect(parts[0].result.value).toBe("out 🔒github_pat_1🔓");
    expect(parts[1].result.value).toEqual({ token: "🔒github_pat_2🔓" });
    expect(parts[2].result.value).toEqual([{ type: "text", text: "line 🔒github_pat_1🔓" }]);
  });

  it("redacts system prompt parts", () => {
    const vault = createVault();
    const system = [
      { type: "text", text: "You are helpful." },
      { type: "text", text: `Project key: ${GH_A}` },
    ];

    redactSessionRequest({ system, messages: [] }, vault);

    expect(system[0].text).toBe("You are helpful.");
    expect(system[1].text).toBe("Project key: 🔒github_pat_1🔓");
  });

  it("leaves messages untouched when there are no secrets", () => {
    const vault = createVault();
    const messages = [{ role: "user", content: [{ type: "text", text: "hello" }] }];
    const before = messages[0];

    const tokens = redactSessionRequest({ messages }, vault);

    expect(tokens).toEqual([]);
    expect(messages[0]).toBe(before);
  });

  it("is idempotent across repeated calls", () => {
    const vault = createVault();
    const messages = [{ role: "user", content: [{ type: "text", text: `key ${GH_A}` }] }];

    redactSessionRequest({ messages }, vault);
    const once = (messages[0].content[0] as { text: string }).text;
    const again = redactSessionRequest({ messages }, vault);

    expect(again).toEqual([]);
    expect((messages[0].content[0] as { text: string }).text).toBe(once);
  });
});

describe("redactPrompt", () => {
  it("redacts the prompt text in place", () => {
    const vault = createVault();
    const event = { prompt: { text: `here is my key ${GH_A}` } };

    const tokens = redactPrompt(event, vault);

    expect(event.prompt.text).toBe("here is my key 🔒github_pat_1🔓");
    expect(tokens).toEqual(["🔒github_pat_1🔓"]);
  });

  it("handles a missing prompt without throwing", () => {
    const vault = createVault();
    expect(redactPrompt({}, vault)).toEqual([]);
  });
});
