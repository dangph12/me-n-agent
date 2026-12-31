import { PURPOSE_LABELS } from "@/lib/automationRules";
import type { AgentRun } from "@/types/agent";

/**
 * A failed run can start again on its own, or for one issue of a ticket. A step that serves the
 * whole ticket process cannot: only the process decides when that step runs.
 */
export function canRetryRun({ status, processId, issueId }: AgentRun): boolean {
  return status === "failed" && (issueId !== null || processId === null);
}

/** What the run was for; only runs started by the ticket process carry a purpose. */
export function describePurpose({ purpose, workflowRunId }: AgentRun): string {
  if (purpose) return PURPOSE_LABELS[purpose];
  return workflowRunId ? "Bước trong workflow" : "Chạy riêng";
}
