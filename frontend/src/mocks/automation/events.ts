import { inspectInput } from "@/automation/inputGuard";
import { isIssueDone, isWithPeople } from "@/automation/states";
import type { AutomationTrigger } from "@/types/automation";
import type { Actor } from "@/types/common";
import type { TicketRecord, TicketStatus } from "@/types/ticket";

import type { Database, StoredProcess } from "../database";
import { startListeners } from "../engine/listeners";
import { SYSTEM_ACTOR } from "../engine/ticketChanges";
import { dependencies } from "./dependencies";
import { alertGroup, markEscalated } from "./handoff";
import { createIssues, reportFaults, ticketText } from "./issueFactory";
import {
  escalate,
  fillCapacity,
  raiseToUrgentIssue,
  settle,
  startProcess,
  startSpecialist,
  stopWork,
  SUSPICIOUS_TEXT,
} from "./orchestrator";
import { findProcess, issuesOf, logEvent, refreshStatus, toIso } from "./processStore";

export type TicketEvent =
  | { kind: "ticket_created" }
  | { kind: "ticket_updated"; fields: string[] }
  | { kind: "sla_warning" }
  | { kind: "status_changed"; status: TicketStatus; previous: TicketStatus }
  | { kind: "assigned" }
  | { kind: "comment_added"; author: Actor; isFromRequester: boolean; content: string };

type Log = (kind: AutomationTrigger, outcome: string, source?: Actor["type"]) => void;

interface EventContext {
  db: Database;
  ticket: TicketRecord;
  process: StoredProcess;
  now: number;
  log: Log;
}

/** Stops the agents on this ticket and gives a person everything that is still open. */
function handOverSuspicious({ db, ticket, process, now }: EventContext): string {
  stopWork(db, process, now);
  for (const issue of issuesOf(db, ticket.id)) {
    const isWithAgents = !isIssueDone(issue.status) && !isWithPeople(issue.status);
    if (isWithAgents) escalate(db, process, issue, SUSPICIOUS_TEXT, now);
  }
  settle(db, process, now);
  return "Nội dung mới có dấu hiệu điều khiển Agent, chuyển các vấn đề còn mở cho người";
}

/** New text can add problems or fill in what was missing; finished issues are never run again. */
function readNewText(context: EventContext, rawText: string): string {
  const { db, ticket, process, now } = context;
  const { text, guard } = inspectInput(rawText);
  const waiting = issuesOf(db, ticket.id).filter((issue) => issue.status === "waiting_input");
  const unnamed = waiting.find((issue) => issue.kind === "unknown");
  const drafts = dependencies.brain.decompose(text);
  if (unnamed && drafts.length > 0) {
    // The reply names the problem, so the placeholder takes the first one it describes.
    const { dependsOnKinds: _dependsOn, ...draft } = drafts[0];
    Object.assign(unnamed, draft);
  }
  const at = toIso(now);
  reportFaults(db, ticket, text, at);
  const created = process.isAssisting ? [] : createIssues(db, process, ticket, text);
  raiseToUrgentIssue(db, process, ticket, { issues: created, actor: SYSTEM_ACTOR, now });
  if (guard.isSuspicious) return handOverSuspicious(context);
  for (const issue of waiting) {
    if (issue !== unnamed) issue.description = `${issue.description}. ${text}`;
    issue.missingData = [];
    issue.triedAgentIds = [];
    startSpecialist(db, process, issue, now);
  }
  settle(db, process, now);
  const parts = [
    waiting.length > 0 ? `chạy tiếp ${waiting.length} vấn đề đang chờ thông tin` : "",
    created.length > 0 ? `thêm ${created.length} vấn đề mới` : "",
  ].filter(Boolean);
  return parts.length > 0 ? `Đọc nội dung mới: ${parts.join(", ")}` : "Không có vấn đề mới";
}

function onUpdated(context: EventContext, fields: string[]): void {
  const { ticket, process, db, now, log } = context;
  if (fields.includes("priority")) {
    if (ticket.priority === "P1") alertGroup(db, process, "critical", now);
    log("ticket_priority_changed", `Xếp lại hàng đợi theo mức ${ticket.priority}`);
  }
  const hasNewText = ["title", "description", "vin", "dealerCode"].some((field) =>
    fields.includes(field),
  );
  if (!hasNewText) {
    if (!fields.includes("priority")) {
      log("ticket_updated", "Không đổi nội dung, không chạy lại Agent");
    }
    return;
  }
  if (process.phase !== "issues") {
    log("ticket_updated", "Agent đọc nội dung mới ở bước kế tiếp");
    return;
  }
  log("ticket_updated", readNewText(context, ticketText(ticket)));
}

function onComment(
  context: EventContext,
  { isFromRequester, content }: { isFromRequester: boolean; content: string },
): void {
  const { db, ticket, process, now, log } = context;
  if (!isFromRequester) {
    log("ticket_comment_added", "Phản hồi từ đội IT, không chạy lại Agent");
    return;
  }
  const { isSuspicious } = inspectInput(content).guard;
  if (!isSuspicious && dependencies.brain.wantsHuman(content)) {
    const cause = { reason: "requester_asked" as const, detail: "Theo phản hồi mới nhất." };
    for (const issue of issuesOf(db, ticket.id)) {
      if (issue.status === "waiting_input") escalate(db, process, issue, cause, now);
    }
    settle(db, process, now);
    log("ticket_comment_added", "Người yêu cầu muốn gặp kỹ thuật viên");
    return;
  }
  log("ticket_comment_added", readNewText(context, content));
}

/** A reopened ticket means the earlier fix did not hold, so a person looks before agents do. */
function onReopened({ db, ticket, process, now, log }: EventContext): void {
  const at = toIso(now);
  process.phase = "issues";
  process.finishedAt = null;
  const detail = "Người yêu cầu báo vẫn còn lỗi sau khi đã xử lý.";
  for (const issue of issuesOf(db, ticket.id)) {
    markEscalated(db, issue, { reason: "reopened", detail }, at);
    issue.isActionDone = false;
    issue.technicianId = db.currentTechnicianId;
    issue.isHandoffSent = true;
  }
  refreshStatus(db, process, at);
  log("ticket_reopened", "Giao lại cho kỹ thuật viên, không tự chạy lại toàn bộ");
}

const ANSWERED = new Set<TicketStatus>(["resolved", "closed"]);

function onStatusChanged(
  context: EventContext,
  { status, previous }: { status: TicketStatus; previous: TicketStatus },
): void {
  const { db, process, now } = context;
  if (status === "cancelled") {
    stopWork(db, process, now);
    process.phase = "cancelled";
    refreshStatus(db, process, toIso(now));
  } else if (status === "in_progress" && ANSWERED.has(previous)) {
    onReopened(context);
  }
}

/**
 * The single entry point for ticket events. Only people and the clock call it: what agents write
 * goes straight to the ticket, so their own changes can never start another round.
 */
export function emitTicketEvent(
  db: Database,
  ticket: TicketRecord,
  event: TicketEvent,
  now: number,
): void {
  const at = toIso(now);
  const isOrchestrated = event.kind === "ticket_created" && db.automation.isEnabled;
  if (event.kind !== "assigned" && event.kind !== "comment_added") {
    startListeners(db, ticket, event, { now, isOrchestrated });
  }
  if (isOrchestrated) {
    startProcess(db, ticket, "ticket_created", now);
    return;
  }
  const process = findProcess(db, ticket.id);
  if (!process) return;
  const log: Log = (kind, outcome, source = "human") =>
    logEvent(db, { kind, ticketId: ticket.id, source, outcome }, at);
  const context: EventContext = { db, ticket, process, now, log };
  if (event.kind === "status_changed") {
    onStatusChanged(context, event);
  } else if (process.phase === "cancelled" || process.phase === "closed") {
    return;
  } else if (event.kind === "ticket_updated") {
    onUpdated(context, event.fields);
  } else if (event.kind === "comment_added") {
    onComment(context, event);
  } else if (event.kind === "assigned") {
    log("ticket_assigned", "Ghi nhận người phụ trách, Agent giữ tiến độ hiện tại");
  } else if (event.kind === "sla_warning") {
    alertGroup(db, process, "sla_risk", now);
  }
  fillCapacity(db, now);
}
