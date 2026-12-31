import { describe, expect, it } from "vitest";

import { canRetry, retryDelay } from "./retryPolicy";

describe("canRetry", () => {
  it("retries a transient failure up to the limit", () => {
    expect(canRetry("transient", 0, 2)).toBe(true);
    expect(canRetry("transient", 1, 2)).toBe(true);
    expect(canRetry("transient", 2, 2)).toBe(false);
  });

  it("never retries when retries are switched off", () => {
    expect(canRetry("transient", 0, 0)).toBe(false);
  });

  it("never repeats a call the system answered with a refusal", () => {
    expect(canRetry("business", 0, 2)).toBe(false);
  });
});

describe("retryDelay", () => {
  it("doubles before each new attempt", () => {
    const [first, second, third] = [0, 1, 2].map(retryDelay);
    expect(first).toBeGreaterThan(0);
    expect(second).toBe(first * 2);
    expect(third).toBe(second * 2);
  });
});
