import { describe, it, expect } from "vitest";
import { safeEqual, hasBearerToken, deriveAccessToken } from "../accessGate";

describe("safeEqual", () => {
  it("matches identical non-empty strings", () => {
    expect(safeEqual("secret-123", "secret-123")).toBe(true);
  });

  it("rejects mismatched strings including different lengths", () => {
    expect(safeEqual("secret-123", "secret-124")).toBe(false);
    expect(safeEqual("short", "much-longer-secret")).toBe(false);
  });

  it("fails closed on empty, null, or undefined values", () => {
    expect(safeEqual(undefined, undefined)).toBe(false);
    expect(safeEqual(null, undefined)).toBe(false);
    expect(safeEqual("", "")).toBe(false);
    expect(safeEqual("secret", undefined)).toBe(false);
  });
});

describe("hasBearerToken", () => {
  it("accepts a matching Bearer token", () => {
    expect(hasBearerToken("Bearer my-secret", "my-secret")).toBe(true);
  });

  it("fails closed when the configured secret is unset (no Bearer undefined bypass)", () => {
    expect(hasBearerToken("Bearer undefined", undefined)).toBe(false);
    expect(hasBearerToken("Bearer ", "")).toBe(false);
    expect(hasBearerToken(null, "my-secret")).toBe(false);
  });
});

describe("deriveAccessToken", () => {
  it("derives a deterministic hex token distinct from the raw passphrase", () => {
    const token = deriveAccessToken("my-passphrase");
    expect(token).toBe(deriveAccessToken("my-passphrase"));
    expect(token).not.toContain("my-passphrase");
    expect(token).toMatch(/^[0-9a-f]{64}$/);
  });
});
