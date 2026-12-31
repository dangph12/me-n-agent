import dayjs from "dayjs";

import { findOpenBreaker, recordFailure, recordSuccess } from "@/automation/circuitBreaker";
import { TOOLS } from "@/lib/agentCatalog";
import { ACTIONS } from "@/lib/automationRules";

import type { Database, StoredIssue } from "../database";
import { actionFor } from "./issueFactory";

function toolFor(issue: StoredIssue) {
  const action = actionFor(issue.kind);
  return action && ACTIONS[action].tool;
}

/** Why the tool that fixes this issue must not be called now, or null when it may be. */
export function describeOutage(db: Database, issue: StoredIssue, now: number): string | null {
  const tool = toolFor(issue);
  const breaker = tool && findOpenBreaker(db.toolHealth, tool, now);
  if (!breaker) return null;
  const time = dayjs(breaker.openUntil).format("HH:mm");
  return `${TOOLS[breaker.tool].label} lỗi ${breaker.failureCount} lần liên tiếp nên tạm ngắt đến ${time}.`;
}

export function recordToolCall(
  db: Database,
  issue: StoredIssue,
  { isSuccess, now }: { isSuccess: boolean; now: number },
): void {
  const tool = toolFor(issue);
  if (!tool) return;
  db.toolHealth = isSuccess
    ? recordSuccess(db.toolHealth, tool)
    : recordFailure(db.toolHealth, tool, now);
}
