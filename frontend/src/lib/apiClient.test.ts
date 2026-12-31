import { afterEach, describe, expect, it, vi } from "vitest";

import { delay } from "./apiClient";

describe("delay", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("resolves immediately when duration is zero or negative", async () => {
    await expect(delay(0)).resolves.toBeUndefined();
    await expect(delay(-50)).resolves.toBeUndefined();
  });

  it("resolves after the specified duration", async () => {
    vi.useFakeTimers();

    let settled = false;
    const promise = delay(200).then(() => {
      settled = true;
    });

    await vi.advanceTimersByTimeAsync(199);
    expect(settled).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await promise;
    expect(settled).toBe(true);
  });

  it("rejects immediately when signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort(new Error("Đã hủy trước"));

    await expect(delay(200, controller.signal)).rejects.toThrow("Đã hủy trước");
  });

  it("rejects and cancels pending timer when aborted mid-flight", async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const pending = delay(500, controller.signal);

    await vi.advanceTimersByTimeAsync(100);
    controller.abort();

    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect(vi.getTimerCount()).toBe(0);
  });
});
