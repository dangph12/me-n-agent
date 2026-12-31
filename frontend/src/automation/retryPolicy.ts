/** `transient`: worth another try. `business`: the system answered, and the answer is no. */
export type FailureKind = "transient" | "business";

const FIRST_WAIT_MS = 800;

export function canRetry(kind: FailureKind, retryCount: number, maxRetries: number): boolean {
  return kind === "transient" && retryCount < maxRetries;
}

/** Waits twice as long before each new attempt. */
export function retryDelay(retryCount: number): number {
  return FIRST_WAIT_MS * 2 ** retryCount;
}
