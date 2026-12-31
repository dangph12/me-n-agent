import type { ToolId } from "@/types/agent";
import type { ToolHealth } from "@/types/automation";

const FAILURE_LIMIT = 3;
const OPEN_MS = 2 * 60_000;

/** While a breaker is open nobody calls the tool. It ends by itself once the time has passed. */
export function findOpenBreaker(
  health: ToolHealth[],
  tool: ToolId,
  now: number,
): (ToolHealth & { openUntil: string }) | null {
  const entry = health.find((item) => item.tool === tool);
  if (!entry?.openUntil || Date.parse(entry.openUntil) <= now) return null;
  return { ...entry, openUntil: entry.openUntil };
}

/**
 * The count survives the open time, so the first call after it is a trial: one more failure opens
 * the breaker again at once.
 */
export function recordFailure(health: ToolHealth[], tool: ToolId, now: number): ToolHealth[] {
  // Calls that were already under way when the breaker opened do not make it last longer.
  if (findOpenBreaker(health, tool, now)) return health;
  const previous = health.find((item) => item.tool === tool);
  const failureCount = (previous?.failureCount ?? 0) + 1;
  const openUntil = failureCount >= FAILURE_LIMIT ? new Date(now + OPEN_MS).toISOString() : null;
  return [...recordSuccess(health, tool), { tool, failureCount, openUntil }];
}

export function recordSuccess(health: ToolHealth[], tool: ToolId): ToolHealth[] {
  return health.filter((item) => item.tool !== tool);
}
