import { isIssueDone, isWithPeople } from "@/automation/states";
import { isRunLive } from "@/lib/agentCatalog";
import { ACTIONS } from "@/lib/automationRules";
import { isFinished } from "@/lib/ticketRules";
import type { TicketRecord } from "@/types/ticket";

import {
  type Database,
  nextId,
  type StoredIssue,
  type StoredProcess,
  type StoredRun,
} from "../database";
import { recordFeedback } from "../engine/feedback";
import { addHistory, assignTechnician, currentActor, notify } from "../engine/ticketChanges";
import { findOrThrow, MockApiError } from "../errors";
import { requesters } from "../fixtures/people";
import { emitTicketEvent } from "./events";
import { actionFor, createGeneralIssue, RUN_BUDGET } from "./issueFactory";
import {
  cancelLiveRun,
  decideApproval,
  escalate,
  fillCapacity,
  settle,
  startProcess,
  startSpecialist,
  stopWork,
} from "./orchestrator";
import {
  findProcess,
  hasWork,
  issuesOf,
  logEvent,
  refreshStatus,
  setIssueStatus,
  toIso,
} from "./processStore";
import { moveTicket, resolutionText } from "./ticketOutcome";

/** What technicians can do with a ticket the agents worked on. */

export function requireProcess(db: Database, ticketId: string): StoredProcess {
  const process = findProcess(db, ticketId);
  if (process) return process;
  throw new MockApiError(404, "NO_PROCESS", "Ticket này chưa có lượt xử lý tự động.");
}

function contextOf(db: Database, issueId: string) {
  const issue = findOrThrow(db.issues, issueId, "vấn đề");
  const ticket = findOrThrow(db.tickets, issue.ticketId, "ticket");
  return { issue, ticket, process: requireProcess(db, ticket.id) };
}

function assertOpen(ticket: TicketRecord): void {
  if (!isFinished(ticket.status)) return;
  throw new MockApiError(409, "TICKET_FINISHED", "Ticket đã kết thúc. Mở lại ticket để tiếp tục.");
}

export function startManually(db: Database, ticket: TicketRecord, now: number): void {
  assertOpen(ticket);
  const process = findProcess(db, ticket.id);
  if (process && process.phase !== "cancelled") {
    throw new MockApiError(409, "ALREADY_STARTED", "Ticket đã có lượt xử lý tự động.");
  }
  startProcess(db, ticket, "manual", now);
}

export function setProcessPaused(
  db: Database,
  ticket: TicketRecord,
  isPaused: boolean,
  now: number,
): void {
  const process = requireProcess(db, ticket.id);
  const isActive = process.phase === "queued" || hasWork(db, process);
  if (isPaused && !isActive) {
    throw new MockApiError(409, "NOTHING_RUNNING", "Agent không còn việc nào đang chạy.");
  }
  process.isPaused = isPaused;
  refreshStatus(db, process, toIso(now));
  fillCapacity(db, now);
}

function lockOwner(db: Database, ticket: TicketRecord, now: number, reason: string): void {
  const actor = currentActor(db);
  const context = { actor, at: toIso(now), reason, isSilent: true };
  assignTechnician(db, ticket, actor.id, context);
  ticket.manualFields = [...new Set([...ticket.manualFields, "technicianId" as const])];
}

/** The current technician leads from here: agents stop, finished results stay. */
export function takeOver(db: Database, ticket: TicketRecord, now: number): void {
  assertOpen(ticket);
  const process = requireProcess(db, ticket.id);
  const at = toIso(now);
  const actor = currentActor(db);
  stopWork(db, process, now);
  process.phase = "issues";
  process.isAssisting = true;
  process.isPaused = false;
  process.acceptedAt ??= at;
  if (issuesOf(db, ticket.id).length === 0) createGeneralIssue(db, process, ticket);
  for (const issue of issuesOf(db, ticket.id).filter((item) => !isIssueDone(item.status))) {
    issue.escalation ??= {
      reason: "stopped",
      detail: issue.isActionDone
        ? "Hành động đã chạy nhưng chưa xác minh."
        : "Agent dừng trước khi thực hiện hành động.",
      createdAt: at,
    };
    if (issue.approval?.status === "pending") issue.approval = null;
    issue.technicianId = actor.id;
    issue.isHandoffSent = true;
    setIssueStatus(issue, "human_in_progress", at);
  }
  lockOwner(db, ticket, now, "Kỹ thuật viên tiếp quản, Agent chuyển sang hỗ trợ");
  moveTicket(db, ticket, "in_progress", { actor, at });
  refreshStatus(db, process, at);
  const outcome = "Agent dừng các bước chưa chạy, giữ kết quả đã có";
  logEvent(db, { kind: "ticket_assigned", ticketId: ticket.id, source: "human", outcome }, at);
}

/** Accepts the handover: the current technician owns the ticket and every issue nobody else has. */
export function acceptHandoff(db: Database, ticket: TicketRecord, now: number): void {
  assertOpen(ticket);
  const process = requireProcess(db, ticket.id);
  const actor = currentActor(db);
  const at = toIso(now);
  const waiting = issuesOf(db, ticket.id).filter((issue) => issue.status === "escalated");
  if (waiting.length === 0) {
    throw new MockApiError(409, "NOTHING_TO_ACCEPT", "Không có vấn đề nào đang chờ tiếp nhận.");
  }
  const isOwner = ticket.technicianId === actor.id;
  const mine = waiting.filter(
    (issue) =>
      issue.technicianId === actor.id ||
      issue.technicianId === null ||
      issue.technicianId === ticket.technicianId,
  );
  for (const issue of mine) startHumanWork(issue, actor.id, at);
  process.acceptedAt ??= at;
  if (!isOwner) lockOwner(db, ticket, now, "Nhận xử lý ticket được chuyển giao");
  moveTicket(db, ticket, "in_progress", { actor, at });
  const detail = mine.map((issue) => issue.title).join("\n");
  addHistory(db, ticket.id, { actor, action: "Nhận chuyển giao", detail }, at);
  refreshStatus(db, process, at);
}

function startHumanWork(issue: StoredIssue, technicianId: string, at: string): void {
  issue.technicianId = technicianId;
  issue.isHandoffSent = true;
  setIssueStatus(issue, "human_in_progress", at);
}

export function acceptIssue(db: Database, issueId: string, now: number): StoredIssue {
  const { issue, ticket, process } = contextOf(db, issueId);
  assertOpen(ticket);
  const at = toIso(now);
  const actor = currentActor(db);
  startHumanWork(issue, actor.id, at);
  addHistory(db, ticket.id, { actor, action: "Nhận vấn đề", detail: issue.title }, at);
  refreshStatus(db, process, at);
  return issue;
}

export function addIssueNote(
  db: Database,
  issueId: string,
  content: string,
  now: number,
): StoredIssue {
  const { issue, ticket } = contextOf(db, issueId);
  const at = toIso(now);
  const actor = currentActor(db);
  issue.notes.push({ author: actor.name, content, createdAt: at });
  const detail = `${issue.title}\n${content}`;
  addHistory(db, ticket.id, { actor, action: "Ghi chú cho vấn đề", detail }, at);
  return issue;
}

/** Runs the agents again for this issue only. The technician keeps it if they fail once more. */
export function rerunIssue(db: Database, issueId: string, now: number): StoredIssue {
  const { issue, ticket, process } = contextOf(db, issueId);
  assertOpen(ticket);
  if (!isWithPeople(issue.status)) {
    throw new MockApiError(
      409,
      "ISSUE_NOT_RERUNNABLE",
      "Chỉ chạy lại được vấn đề đã chuyển cho người.",
    );
  }
  const at = toIso(now);
  if (issue.verification?.isPassed === false) issue.isActionDone = false;
  Object.assign(issue, {
    triedAgentIds: [],
    questionCount: 0,
    runBudget: RUN_BUDGET,
    hasDeepSearch: false,
    verification: null,
    approval: null,
    escalation: null,
  });
  process.phase = "issues";
  process.hasFailed = false;
  const actor = currentActor(db);
  addHistory(db, ticket.id, { actor, action: "Yêu cầu AI hỗ trợ lại", detail: issue.title }, at);
  const outcome = `Chạy lại riêng "${issue.title}"`;
  logEvent(db, { kind: "manual", ticketId: ticket.id, source: "human", outcome }, at);
  startSpecialist(db, process, issue, now);
  settle(db, process, now);
  fillCapacity(db, now);
  return issue;
}

export function rerunOpenIssues(db: Database, ticket: TicketRecord, now: number): void {
  requireProcess(db, ticket.id);
  const open = issuesOf(db, ticket.id).filter((issue) => isWithPeople(issue.status));
  if (open.length === 0) {
    throw new MockApiError(409, "NOTHING_TO_RERUN", "Không còn vấn đề nào để Agent chạy lại.");
  }
  for (const issue of open) rerunIssue(db, issue.id, now);
}

export function completeIssue(
  db: Database,
  issueId: string,
  resolution: string,
  now: number,
): StoredIssue {
  const { issue, ticket, process } = contextOf(db, issueId);
  assertOpen(ticket);
  const at = toIso(now);
  const actor = currentActor(db);
  if (issue.status === "escalated") startHumanWork(issue, actor.id, at);
  setIssueStatus(issue, "completed", at);
  issue.technicianId = actor.id;
  issue.resolution = resolution;
  const detail = `${issue.title}\n${resolution}`;
  addHistory(db, ticket.id, { actor, action: "Hoàn tất vấn đề", detail }, at);
  process.acceptedAt ??= at;
  settle(db, process, now);
  const isReady = issuesOf(db, ticket.id).every((item) => isIssueDone(item.status));
  if (!isReady) return issue;
  process.phase = "closed";
  refreshStatus(db, process, at);
  const isOwner = ticket.technicianId === actor.id;
  if (isOwner) return issue;
  notify(
    db,
    {
      kind: "handoff",
      title: `${ticket.id} chờ bạn xác nhận`,
      message: "Mọi vấn đề đã xong. Kiểm tra kết quả rồi xác nhận giải quyết ticket.",
      ticketId: ticket.id,
      recipientId: ticket.technicianId,
    },
    at,
  );
  return issue;
}

export function transferIssue(
  db: Database,
  issueId: string,
  { technicianId, reason }: { technicianId: string; reason: string },
  now: number,
): StoredIssue {
  const { issue, ticket, process } = contextOf(db, issueId);
  assertOpen(ticket);
  const receiver = findOrThrow(db.technicians, technicianId, "kỹ thuật viên");
  if (!isWithPeople(issue.status)) {
    throw new MockApiError(
      409,
      "ISSUE_WITH_AGENT",
      "Agent đang xử lý vấn đề này, chưa thể chuyển.",
    );
  }
  const at = toIso(now);
  setIssueStatus(issue, "escalated", at);
  const previousId = issue.technicianId;
  issue.technicianId = receiver.id;
  issue.groupId = receiver.groupId;
  issue.match = null;
  issue.isHandoffSent = true;
  const actor = currentActor(db);
  const detail = `${issue.title}\nChuyển cho ${receiver.name}. Lý do: ${reason}`;
  addHistory(db, ticket.id, { actor, action: "Chuyển người khác", detail }, at);
  const hasOther = issuesOf(db, ticket.id).some(
    (item) => item.technicianId === previousId && isWithPeople(item.status),
  );
  // The owner follows the work: with nothing left for the old one, the receiver leads the ticket.
  if (!hasOther && (ticket.technicianId === previousId || !ticket.technicianId)) {
    assignTechnician(db, ticket, receiver.id, { actor, at, reason, isSilent: true });
    process.acceptedAt = null;
  }
  notify(
    db,
    {
      kind: "handoff",
      title: `${actor.name} chuyển ${ticket.id} cho bạn`,
      message: `${issue.title}. Lý do: ${reason}`,
      ticketId: ticket.id,
      recipientId: receiver.id,
    },
    at,
  );
  refreshStatus(db, process, at);
  return issue;
}

export function decideIssue(
  db: Database,
  issueId: string,
  { isApproved, reason }: { isApproved: boolean; reason: string },
  now: number,
): StoredIssue {
  const { issue, ticket, process } = contextOf(db, issueId);
  if (issue.status !== "waiting_approval") {
    throw new MockApiError(409, "NOT_WAITING", "Vấn đề này không còn chờ phê duyệt.");
  }
  const actor = currentActor(db);
  const action = isApproved ? "Phê duyệt hành động của Agent" : "Từ chối hành động của Agent";
  const detail = [issue.title, reason && `Lý do: ${reason}`].filter(Boolean).join("\n");
  addHistory(db, ticket.id, { actor, action, detail }, toIso(now));
  const proposed = actionFor(issue.kind);
  if (!isApproved && proposed && issue.agentId) {
    const feedback = {
      agentId: issue.agentId,
      ticketId: ticket.id,
      field: "Hành động",
      predicted: ACTIONS[proposed].label,
      corrected: `Từ chối: ${reason}`,
      actorName: actor.name,
    };
    recordFeedback(db, feedback, toIso(now));
  }
  decideApproval(db, process, issue, { isApproved, reason, decidedBy: actor.name }, now);
  return issue;
}

/** Stands in for the requester answering by email, which the demo has no mailbox for. */
export function replyAsRequester(
  db: Database,
  issueId: string,
  content: string,
  now: number,
): StoredIssue {
  const { issue, ticket } = contextOf(db, issueId);
  if (issue.status !== "waiting_input") {
    throw new MockApiError(409, "NOT_WAITING", "Vấn đề này không chờ bổ sung thông tin.");
  }
  const requester = findOrThrow(requesters, ticket.requesterId, "người yêu cầu");
  const author = { type: "human" as const, id: requester.id, name: requester.name };
  const at = toIso(now);
  const visibility = "public" as const;
  const comment = { ticketId: ticket.id, author, visibility, content, createdAt: at };
  db.comments.push({ id: nextId(db, "BL"), ...comment });
  addHistory(db, ticket.id, { actor: author, action: "Bổ sung thông tin", detail: content }, at);
  emitTicketEvent(
    db,
    ticket,
    { kind: "comment_added", author, isFromRequester: true, content },
    now,
  );
  return issue;
}

export function confirmTicket(db: Database, ticket: TicketRecord, now: number): void {
  assertOpen(ticket);
  const issues = issuesOf(db, ticket.id);
  const open = issues.filter((issue) => !isIssueDone(issue.status));
  if (issues.length === 0 || open.length > 0) {
    throw new MockApiError(409, "OPEN_ISSUES", `Còn ${open.length} vấn đề chưa giải quyết.`);
  }
  const at = toIso(now);
  const previous = ticket.status;
  ticket.resolution = resolutionText(issues);
  moveTicket(db, ticket, "resolved", {
    actor: currentActor(db),
    at,
    reason: "Kỹ thuật viên xác nhận mọi vấn đề đã xong",
  });
  emitTicketEvent(db, ticket, { kind: "status_changed", status: "resolved", previous }, now);
}

/** Stops one run of the orchestrator and passes its issue to a person. */
export function stopRun(db: Database, run: StoredRun, now: number): void {
  const process = db.processes.find((item) => item.id === run.processId);
  if (!process || !isRunLive(run.status)) {
    throw new MockApiError(409, "NOT_RUNNING", "Lượt chạy đã kết thúc.");
  }
  const issue = db.issues.find((item) => item.id === run.issueId);
  if (!issue || run.purpose === "routing") {
    throw new MockApiError(
      409,
      "CORE_STEP",
      "Đây là bước chung của ticket. Dùng Tiếp quản trong tab Xử lý AI để dừng Agent.",
    );
  }
  cancelLiveRun(run, now);
  const cause = { reason: "stopped" as const, detail: "Người dùng đã dừng lượt chạy." };
  escalate(db, process, issue, cause, now);
  settle(db, process, now);
  fillCapacity(db, now);
}
