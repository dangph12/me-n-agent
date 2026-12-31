import type { AiStatus, IssueStatus } from "@/types/automation";

const SETTLED: AiStatus[] = [
  "partially_resolved",
  "waiting_approval",
  "waiting_input",
  "human_required",
  "completed",
  "failed",
];

const RESUMED: AiStatus[] = ["queued", "analyzing", "decomposing", "executing", "verifying"];

export const AI_TRANSITIONS: Record<AiStatus, AiStatus[]> = {
  not_started: ["queued"],
  queued: ["analyzing", "paused", "cancelled", "human_required"],
  analyzing: ["decomposing", "paused", "cancelled", "human_required", "failed"],
  // A ticket too vague to split goes straight back to the requester.
  decomposing: ["executing", "waiting_input", "paused", "cancelled", "human_required", "failed"],
  executing: ["verifying", "paused", "cancelled", ...SETTLED],
  verifying: ["executing", "paused", "cancelled", ...SETTLED],
  partially_resolved: ["executing", "verifying", "paused", "cancelled", ...SETTLED],
  waiting_approval: ["executing", "verifying", "paused", "cancelled", ...SETTLED],
  waiting_input: ["executing", "verifying", "paused", "cancelled", ...SETTLED],
  human_required: ["executing", "verifying", "paused", "cancelled", ...SETTLED],
  failed: ["executing", "verifying", "paused", "cancelled", ...SETTLED],
  // A finished process only moves again when the ticket is reopened.
  completed: ["executing", "human_required", "partially_resolved", "cancelled"],
  paused: ["cancelled", ...RESUMED, ...SETTLED],
  cancelled: ["queued"],
};

export const ISSUE_TRANSITIONS: Record<IssueStatus, IssueStatus[]> = {
  pending: ["analyzing", "blocked", "escalated", "human_in_progress"],
  blocked: ["analyzing", "escalated", "human_in_progress"],
  analyzing: [
    "processing",
    "waiting_input",
    "waiting_approval",
    "blocked",
    "escalated",
    "human_in_progress",
  ],
  processing: [
    "resolved",
    "verification_failed",
    "analyzing",
    // An approval can run out before the approved action starts.
    "waiting_approval",
    "escalated",
    "human_in_progress",
  ],
  waiting_approval: ["processing", "escalated", "human_in_progress"],
  waiting_input: ["analyzing", "escalated", "human_in_progress"],
  verification_failed: ["escalated", "human_in_progress"],
  escalated: ["human_in_progress", "analyzing", "completed"],
  human_in_progress: ["completed", "escalated", "analyzing"],
  resolved: ["escalated"],
  completed: ["escalated"],
};

export function canMoveAi(from: AiStatus, to: AiStatus): boolean {
  return AI_TRANSITIONS[from].includes(to);
}

export function canMoveIssue(from: IssueStatus, to: IssueStatus): boolean {
  return ISSUE_TRANSITIONS[from].includes(to);
}

const DONE: ReadonlySet<IssueStatus> = new Set(["resolved", "completed"]);
const WITH_PEOPLE: ReadonlySet<IssueStatus> = new Set([
  "escalated",
  "human_in_progress",
  "verification_failed",
]);

export function isIssueDone(status: IssueStatus): boolean {
  return DONE.has(status);
}

/** The issue is in a technician's hands, so agents leave it alone. */
export function isWithPeople(status: IssueStatus): boolean {
  return WITH_PEOPLE.has(status);
}

/** Where a process stands once no agent has work left. */
export function settledStatus(statuses: IssueStatus[], hasFailed: boolean): AiStatus {
  const done = statuses.filter(isIssueDone).length;
  const hasPeople = statuses.some(isWithPeople);
  if (statuses.length > 0 && done === statuses.length) return "completed";
  if (hasFailed && done === 0) return "failed";
  if (done > 0 && hasPeople) return "partially_resolved";
  if (statuses.includes("waiting_approval")) return "waiting_approval";
  if (statuses.includes("waiting_input")) return "waiting_input";
  return "human_required";
}
