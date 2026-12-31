import { canMoveAi, canMoveIssue, isIssueDone, settledStatus } from "@/automation/states";
import { AI_STATUS_LABELS, ISSUE_STATUS_LABELS } from "@/lib/automationRules";
import type { AgentRecord } from "@/types/agent";
import type { AiStatus, AutomationTrigger, IssueStatus } from "@/types/automation";
import type { Actor } from "@/types/common";
import type { TicketRecord } from "@/types/ticket";

import {
  type Database,
  nextId,
  type StoredIssue,
  type StoredProcess,
  type StoredRun,
} from "../database";
import { MockApiError } from "../errors";

const MAX_EVENTS = 400;

export function toIso(time: number): string {
  return new Date(time).toISOString();
}

export function findProcess(db: Database, ticketId: string): StoredProcess | null {
  return db.processes.find((process) => process.ticketId === ticketId) ?? null;
}

export function ticketOf(db: Database, process: StoredProcess): TicketRecord | null {
  return db.tickets.find((ticket) => ticket.id === process.ticketId) ?? null;
}

export function issuesOf(db: Database, ticketId: string): StoredIssue[] {
  return db.issues.filter((issue) => issue.ticketId === ticketId);
}

/** Runs the orchestrator started that have not finished yet. */
export function liveRuns(db: Database, processId?: string): StoredRun[] {
  return db.runs.filter(
    (run) =>
      run.plan !== null &&
      run.processId !== null &&
      (processId === undefined || run.processId === processId),
  );
}

export function hasWork(db: Database, process: StoredProcess): boolean {
  return db.jobs.some((job) => job.processId === process.id) || liveRuns(db, process.id).length > 0;
}

export function agentActor(agent: Pick<AgentRecord, "id" | "name">): Actor {
  return { type: "agent", id: agent.id, name: agent.name };
}

export function logEvent(
  db: Database,
  event: { kind: AutomationTrigger; ticketId: string; source: Actor["type"]; outcome: string },
  at: string,
): void {
  db.events.push({ id: nextId(db, "SK"), createdAt: at, ...event });
  if (db.events.length > MAX_EVENTS) db.events.splice(0, db.events.length - MAX_EVENTS);
}

export function setIssueStatus(issue: StoredIssue, status: IssueStatus, at: string): void {
  if (issue.status === status) return;
  if (!canMoveIssue(issue.status, status)) {
    throw new MockApiError(
      409,
      "INVALID_ISSUE_TRANSITION",
      `Không thể chuyển vấn đề từ "${ISSUE_STATUS_LABELS[issue.status]}" sang "${ISSUE_STATUS_LABELS[status]}".`,
    );
  }
  issue.status = status;
  if (status !== "blocked") issue.startedAt ??= at;
  issue.finishedAt = isIssueDone(status) ? at : null;
}

function currentStatus(db: Database, process: StoredProcess): AiStatus {
  if (process.phase === "cancelled") return "cancelled";
  if (process.isPaused) return "paused";
  if (process.phase === "queued") return "queued";
  if (process.phase === "intake" || process.phase === "classification") return "analyzing";
  if (process.phase === "decomposition") return "decomposing";
  const purposes = [
    ...liveRuns(db, process.id).map((run) => run.purpose),
    ...db.jobs.filter((job) => job.processId === process.id).map((job) => job.purpose),
  ];
  if (purposes.length > 0) {
    return purposes.every((purpose) => purpose === "verification") ? "verifying" : "executing";
  }
  const statuses = issuesOf(db, process.ticketId).map((issue) => issue.status);
  return settledStatus(statuses, process.hasFailed);
}

/** Recomputes the AI status from the work left and the issues, then moves it if the rules allow. */
export function refreshStatus(db: Database, process: StoredProcess, at: string): void {
  const next = currentStatus(db, process);
  if (next === process.status) return;
  if (!canMoveAi(process.status, next)) {
    const outcome = `Đã chặn chuyển trạng thái AI từ "${AI_STATUS_LABELS[process.status]}" sang "${AI_STATUS_LABELS[next]}"`;
    logEvent(db, { kind: "manual", ticketId: process.ticketId, source: "system", outcome }, at);
    return;
  }
  process.status = next;
  if (next === "completed" || next === "cancelled") process.finishedAt = at;
}
