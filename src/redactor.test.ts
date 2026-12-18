import { describe, expect, it } from "vitest";
import { redactDeep, redactString, unredactDeep } from "./redactor.js";
import { createVault } from "./vault.js";

describe("redactString", () => {
  it("detects and redacts a JWT in text", () => {
    const vault = createVault();
    const jwt =
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U";
    const result = redactString(`token: ${jwt}`, vault);

    expect(result.text).toBe("token: 🔒jwt_1🔓");
    expect(result.tokens).toEqual(["🔒jwt_1🔓"]);
  });

  it("redacts pre-stored secrets before pattern detection", () => {
    const vault = createVault();
    vault.store("my_secret", "custom-secret-value");

    const result = redactString("using custom-secret-value here", vault);

    expect(result.text).toBe("using 🔒my_secret_1🔓 here");
  });

  it("leaves text without secrets unchanged and reports no tokens", () => {
    const vault = createVault();
    const result = redactString("nothing to see here", vault);

    expect(result.text).toBe("nothing to see here");
    expect(result.tokens).toEqual([]);
  });

  it("does not collide placeholders for two secrets of the same type across calls", () => {
    const vault = createVault();
    const a = "ghp_" + "A".repeat(36);
    const b = "ghp_" + "B".repeat(36);

    const first = redactString(`a=${a}`, vault);
    const second = redactString(`b=${b}`, vault);

    expect(first.text).not.toBe(second.text);
    expect(vault.unscrubText(first.text)).toBe(`a=${a}`);
    expect(vault.unscrubText(second.text)).toBe(`b=${b}`);
  });
});

describe("redactDeep", () => {
  it("redacts secrets in nested objects", () => {
    const vault = createVault();
    const input = {
      stdout: "token: glpat-xyzABCDEFGH12345678901234",
      nested: { deep: "ghp_1234567890abcdefghijklmnopqrstuvwxyz1234" },
    };

    const result = redactDeep(input, vault);
    const output = result.value as Record<string, unknown>;

    expect(output.stdout).toBe("token: 🔒gitlab_pat_1🔓");
    expect((output.nested as Record<string, unknown>).deep).toBe("🔒github_pat_2🔓");
    expect(result.tokens).toHaveLength(2);
  });

  it("redacts secrets in arrays", () => {
    const vault = createVault();
    const input = ["glpat-xyzABCDEFGH12345678901234", "no secret here"];

    const result = redactDeep(input, vault);
    const output = result.value as string[];

    expect(output[0]).toBe("🔒gitlab_pat_1🔓");
    expect(output[1]).toBe("no secret here");
  });

  it("passes through non-string primitives unchanged", () => {
    const vault = createVault();
    const input = { count: 42, active: true, empty: null };

    const result = redactDeep(input, vault);

    expect(result.value).toEqual(input);
    expect(result.tokens).toHaveLength(0);
  });

  it("keeps the original object identity when nothing changes", () => {
    const vault = createVault();
    const input = { a: "hello", b: [1, 2] };

    expect(redactDeep(input, vault).value).toBe(input);
  });

  it("does not mangle non-plain objects such as Date", () => {
    const vault = createVault();
    const date = new Date("2026-01-01T00:00:00Z");
    const input = { when: date, token: "ghp_" + "A".repeat(36) };

    const result = redactDeep(input, vault).value as Record<string, unknown>;

    expect(result.when).toBe(date);
  });
});

describe("unredactDeep", () => {
  it("restores redacted tokens to real values", () => {
    const vault = createVault();
    const secret = "glpat-xyzABCDEFGH12345678901234";
    vault.store("gitlab_pat", secret);

    const result = unredactDeep("🔒gitlab_pat_1🔓", vault);

    expect(result).toBe(secret);
  });

  it("restores nested redacted objects", () => {
    const vault = createVault();
    vault.store("tok", "real-value");

    const input = { cmd: "curl 🔒tok_1🔓", meta: { x: "🔒tok_1🔓" } };
    const result = unredactDeep(input, vault) as Record<string, unknown>;

    expect(result.cmd).toBe("curl real-value");
    expect((result.meta as Record<string, unknown>).x).toBe("real-value");
  });
});

describe("round-trip", () => {
  it("redact then unredact produces original input", () => {
    const vault = createVault();
    const original = {
      stdout: "ya29.a0ARrdaM8abc123def456ghi789jkl012mno345pqr678stu901vwx234yz",
      stderr: "using glpat-xyzABCDEFGH12345678901234 for auth",
    };

    const redacted = redactDeep(original, vault);
    const restored = unredactDeep(redacted.value, vault);

    expect(restored).toEqual(original);
  });
});
