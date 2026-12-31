import { expect, it } from "vitest";

import type { ToolHealth } from "@/types/automation";

import { findOpenBreaker, recordFailure, recordSuccess } from "./circuitBreaker";

const TOOL = "manage_network";
const NOW = Date.parse("2026-06-15T09:00:00+07:00");
const LATER = NOW + 10 * 60_000;

function failTimes(count: number, health: ToolHealth[] = []): ToolHealth[] {
  return Array.from({ length: count }).reduce<ToolHealth[]>(
    (current) => recordFailure(current, TOOL, NOW),
    health,
  );
}

it("opens after three failures in a row, for that tool only", () => {
  expect(findOpenBreaker(failTimes(2), TOOL, NOW)).toBeNull();
  const health = failTimes(3);
  expect(findOpenBreaker(health, TOOL, NOW)).toMatchObject({ failureCount: 3 });
  expect(findOpenBreaker(health, "manage_sap", NOW)).toBeNull();
});

it("starts counting again after a success", () => {
  const health = failTimes(2, recordSuccess(failTimes(2), TOOL));
  expect(findOpenBreaker(health, TOOL, NOW)).toBeNull();
});

it("allows one trial call after the open time, and opens again when it fails", () => {
  const health = failTimes(3);
  expect(findOpenBreaker(health, TOOL, LATER)).toBeNull();
  expect(findOpenBreaker(recordFailure(health, TOOL, LATER), TOOL, LATER)).not.toBeNull();
});

it("does not stay open longer because of calls that were already under way", () => {
  const health = failTimes(3);
  expect(recordFailure(health, TOOL, NOW + 1000)).toBe(health);
});
