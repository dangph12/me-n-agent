import { isWithPeople } from "@/automation/states";
import { isFinished } from "@/lib/ticketRules";
import type { AgentRecord } from "@/types/agent";
import type { TicketRecord, TicketStatus } from "@/types/ticket";

import { type Database, nextId, type StoredIssue, type StoredProcess } from "../database";
import { startListeners } from "../engine/listeners";
import { type ChangeContext, changeStatus, notify, SYSTEM_ACTOR } from "../engine/ticketChanges";
import { requesters } from "../fixtures/people";
import { agentActor, findProcess, issuesOf, ticketOf, toIso } from "./processStore";

export function resolutionText(issues: StoredIssue[]): string {
  return issues
    .map((issue) => `${issue.number}. ${issue.title}: ${issue.resolution || "Đã xử lý."}`)
    .join("\n");
}

/** Moves the ticket along the lifecycle until it reaches `status`. */
export function moveTicket(
  db: Database,
  ticket: TicketRecord,
  status: TicketStatus,
  context: ChangeContext,
): void {
  if (ticket.status === status) return;
  if (ticket.status === "new") changeStatus(db, ticket, "open", context);
  const isDirect = ticket.status === "open" && status !== "resolved";
  if (!isDirect && ticket.status !== "in_progress") {
    changeStatus(db, ticket, "in_progress", context);
  }
  changeStatus(db, ticket, status, context);
}

/** Writes the answer and resolves the ticket. Only reached when every issue is verified. */
export function finishTicket(
  db: Database,
  process: StoredProcess,
  agent: AgentRecord | null,
  now: number,
): void {
  const ticket = ticketOf(db, process);
  process.phase = "closed";
  if (!ticket || isFinished(ticket.status)) return;
  const at = toIso(now);
  const actor = agent ? agentActor(agent) : SYSTEM_ACTOR;
  const issues = issuesOf(db, ticket.id);
  const requester = requesters.find((person) => person.id === ticket.requesterId);
  ticket.resolution = resolutionText(issues);
  db.comments.push({
    id: nextId(db, "BL"),
    ticketId: ticket.id,
    author: actor,
    visibility: "public",
    content: `Chào ${requester?.name ?? "anh/chị"},\n\n${ticket.resolution}\n\nNếu còn gặp lỗi, anh/chị phản hồi vào ticket này để đội IT mở lại.`,
    createdAt: at,
  });
  const startedAt = Date.parse(process.startedAt ?? at);
  db.worklogs.push({
    id: nextId(db, "WL"),
    ticketId: ticket.id,
    technicianName: actor.name,
    minutes: Math.max(1, Math.round((now - startedAt) / 60_000)),
    note: `Tự động xử lý ${issues.length} vấn đề`,
    createdAt: at,
  });
  const hasOpenTasks = db.tasks.some((task) => task.ticketId === ticket.id && !task.done);
  if (hasOpenTasks) {
    const title = `${ticket.id} chờ xác nhận`;
    const message = "Mọi vấn đề đã xong nhưng ticket còn công việc con chưa hoàn tất.";
    notify(db, { kind: "ticket", title, message, ticketId: ticket.id }, at);
    return;
  }
  moveTicket(db, ticket, "resolved", { actor, at, reason: "Mọi vấn đề đã được xác minh" });
  notify(
    db,
    {
      kind: "agent",
      title: `AI đã tự giải quyết ${ticket.id}`,
      message: `Đã xử lý và xác minh ${issues.length} vấn đề: ${issues.map((issue) => issue.title).join(", ")}.`,
      ticketId: ticket.id,
      recipientId: ticket.technicianId,
      isUrgent: false,
    },
    at,
  );
  startListeners(db, ticket, { kind: "status_changed", status: "resolved" }, { now });
}

const WAITING_TICKET: Partial<Record<StoredProcess["status"], TicketStatus>> = {
  waiting_input: "pending",
  waiting_approval: "waiting_approval",
};

/**
 * Keeps the business status in step while no person leads the ticket. A waiting status pauses the
 * SLA, so the ticket only waits when no technician holds a part of it.
 */
export function syncTicketStatus(db: Database, process: StoredProcess, at: string): void {
  const ticket = ticketOf(db, process);
  const isUntouchable =
    !ticket ||
    isFinished(ticket.status) ||
    ticket.status === "waiting_third_party" ||
    process.acceptedAt !== null ||
    ["queued", "analyzing", "paused", "cancelled"].includes(process.status);
  if (isUntouchable) return;
  const hasPeopleWorking = issuesOf(db, ticket.id).some((issue) => isWithPeople(issue.status));
  const waitingStatus = hasPeopleWorking ? undefined : WAITING_TICKET[process.status];
  const status = waitingStatus ?? "in_progress";
  moveTicket(db, ticket, status, { actor: SYSTEM_ACTOR, at });
}

/** Closes resolved tickets once the configured waiting time has passed. */
export function closeResolvedTickets(db: Database, now: number): boolean {
  const { autoCloseHours } = db.automation;
  if (autoCloseHours === null) return false;
  const due = db.tickets.filter(
    (ticket) =>
      ticket.status === "resolved" &&
      findProcess(db, ticket.id) &&
      now - Date.parse(ticket.resolvedAt ?? "") >= autoCloseHours * 3_600_000,
  );
  for (const ticket of due) {
    const reason = `Tự đóng sau ${autoCloseHours} giờ`;
    changeStatus(db, ticket, "closed", { actor: SYSTEM_ACTOR, at: toIso(now), reason });
    startListeners(db, ticket, { kind: "status_changed", status: "closed" }, { now });
  }
  return due.length > 0;
}
