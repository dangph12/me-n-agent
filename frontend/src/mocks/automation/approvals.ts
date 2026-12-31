import dayjs from "dayjs";

import { requiresApproval } from "@/automation/decision";
import { ACTIONS } from "@/lib/automationRules";
import type { AgentRecord } from "@/types/agent";
import type { ActionId, IssueApproval } from "@/types/automation";

import { type Database, nextId, type StoredIssue } from "../database";
import { addHistory, notify, SYSTEM_ACTOR } from "../engine/ticketChanges";
import { setIssueStatus, toIso } from "./processStore";

const APPROVAL_MS = 3 * 60_000;

export function approvalExpiry(now: number): string {
  return toIso(now + APPROVAL_MS);
}

export function requestApproval(
  db: Database,
  issue: StoredIssue,
  request: Pick<IssueApproval, "kind" | "reason"> & { action: ActionId },
  now: number,
): void {
  const { kind, reason, action } = request;
  const at = toIso(now);
  setIssueStatus(issue, "waiting_approval", at);
  issue.approval = {
    id: nextId(db, "PD"),
    kind,
    status: "pending",
    requestedAt: at,
    decidedAt: null,
    decidedBy: null,
    expiresAt: null,
    reason,
  };
  notify(
    db,
    {
      kind: "approval",
      title: `Chờ phê duyệt: ${ACTIONS[action].label}`,
      message: `${issue.ticketId}, ${issue.title}. ${reason}`,
      ticketId: issue.ticketId,
    },
    at,
  );
}

function findProblem(
  { approval }: StoredIssue,
  { action, agent, now }: { action: ActionId; agent: AgentRecord; now: number },
): string | null {
  const { risk, needsApproval } = ACTIONS[action];
  const { executionMode, config } = agent;
  const approvalRequired = Boolean(config.approvalRequired || needsApproval);
  if (!approval && !requiresApproval({ approvalRequired, risk, executionMode })) return null;
  if (approval?.status !== "approved" || !approval.expiresAt) {
    return "Hành động này cần được phê duyệt trước khi thực hiện.";
  }
  if (Date.parse(approval.expiresAt) > now) return null;
  const time = dayjs(approval.expiresAt).format("HH:mm");
  return `Phê duyệt ${approval.id} đã hết hiệu lực lúc ${time} nên Agent chưa thực hiện hành động.`;
}

/**
 * Last check before an action changes data. Without a valid approval the issue goes back to
 * waiting for one, and the reason is returned.
 */
export function holdWithoutApproval(
  db: Database,
  issue: StoredIssue,
  context: { action: ActionId; agent: AgentRecord; now: number },
): string | null {
  const reason = findProblem(issue, context);
  if (!reason) return null;
  const { action, now } = context;
  const entry = { actor: SYSTEM_ACTOR, action: "Dừng để chờ phê duyệt" };
  addHistory(db, issue.ticketId, { ...entry, detail: `${issue.title}\n${reason}` }, toIso(now));
  requestApproval(db, issue, { kind: issue.approval?.kind ?? "action", reason, action }, now);
  return reason;
}
