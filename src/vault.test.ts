import { describe, expect, it } from "vitest";
import { createVault } from "./vault.js";

describe("vault", () => {
  it("stores a secret and returns a numbered token", () => {
    const vault = createVault();
    const token = vault.store("api_key", "sk-secret-123");

    expect(token).toBe("🔒api_key_1🔓");
  });

  it("returns the same token for duplicate values", () => {
    const vault = createVault();
    const first = vault.store("key_a", "same-value");
    const second = vault.store("key_b", "same-value");

    expect(first).toBe(second);
  });

  it("gives different values different tokens even with the same name", () => {
    const vault = createVault();
    const a = "ghp_" + "A".repeat(36);
    const b = "ghp_" + "B".repeat(36);

    const tokenA = vault.store("github_pat", a);
    const tokenB = vault.store("github_pat", b);

    expect(tokenA).not.toBe(tokenB);
    expect(vault.size).toBe(2);
    // Regression: the first placeholder must still resolve to the first secret.
    expect(vault.unscrubText(tokenA)).toBe(a);
    expect(vault.unscrubText(tokenB)).toBe(b);
  });

  it("scrubs known secrets from text", () => {
    const vault = createVault();
    vault.store("db_pass", "hunter2");

    const result = vault.scrubText("password is hunter2 ok");

    expect(result).toBe("password is 🔒db_pass_1🔓 ok");
  });

  it("unscrubs redacted tokens back to real values", () => {
    const vault = createVault();
    vault.store("db_pass", "hunter2");

    const result = vault.unscrubText("password is 🔒db_pass_1🔓 ok");

    expect(result).toBe("password is hunter2 ok");
  });

  it("round-trips scrub then unscrub", () => {
    const vault = createVault();
    vault.store("token", "abc123xyz");
    const original = "use abc123xyz for auth";

    const scrubbed = vault.scrubText(original);
    const restored = vault.unscrubText(scrubbed);

    expect(restored).toBe(original);
    expect(scrubbed).not.toBe(original);
  });

  it("prefers the longer secret when one contains another", () => {
    const vault = createVault();
    vault.store("short", "abcdefgh");
    vault.store("long", "abcdefghijkl");

    const scrubbed = vault.scrubText("value abcdefghijkl end");

    expect(scrubbed).toBe("value 🔒long_2🔓 end");
    expect(vault.unscrubText(scrubbed)).toBe("value abcdefghijkl end");
  });

  it("treats regex metacharacters in secret values literally", () => {
    const vault = createVault();
    const secret = "p@ss(w0rd)+[x]*?";
    vault.store("pw", secret);

    const scrubbed = vault.scrubText(`pw: ${secret}.`);
    expect(scrubbed).toBe("pw: 🔒pw_1🔓.");
    expect(vault.unscrubText(scrubbed)).toBe(`pw: ${secret}.`);
  });

  it("tracks size correctly", () => {
    const vault = createVault();

    expect(vault.size).toBe(0);

    vault.store("a", "value-a");
    vault.store("b", "value-b");

    expect(vault.size).toBe(2);
  });

  it("handles multiple secrets in one text", () => {
    const vault = createVault();
    vault.store("user", "admin");
    vault.store("pass", "s3cret");

    const result = vault.scrubText("login admin with s3cret");

    expect(result).toBe("login 🔒user_1🔓 with 🔒pass_2🔓");
  });
});
