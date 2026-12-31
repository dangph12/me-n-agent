import { inspectInput } from "@/automation/inputGuard";
import { isIssueDone } from "@/automation/states";
import {
  canTransition,
  isFinished,
  PAUSED_STATUSES,
  slaDueFrom,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  TICKET_TYPE_LABELS,
} from "@/lib/ticketRules";
import type { Actor, AppNotification } from "@/types/common";
import type { TicketFields, TicketRecord, TicketStatus } from "@/types/ticket";

import { type Database, nextId } from "../database";
import { MockApiError } from "../errors";
import { categoryKnowledge } from "../fixtures/catalog";
import { businessUnits, groups, requesters, technicians } from "../fixtures/people";

/** The technician this browser works as. */
export function currentActor(db: Database): Actor {
  const id = db.currentTechnicianId;
  return { type: "human", id, name: nameOf(technicians, id) };
}

export const SYSTEM_ACTOR: Actor = { type: "system", id: "system", name: "Hệ thống" };

export function nameOf(items: { id: string; name: string }[], id: string | null): string {
  return items.find((item) => item.id === id)?.name ?? "Chưa có";
}

/** The history is also the audit log, which outlives the ticket, so personal data stays out of it. */
export function addHistory(
  db: Database,
  ticketId: string,
  { actor, action, detail }: { actor: Actor; action: string; detail: string },
  at: string,
): void {
  const id = nextId(db, "LS");
  const safeDetail = inspectInput(detail).text;
  db.history.push({ id, ticketId, actor, action, detail: safeDetail, createdAt: at });
}

/** Messages about a critical ticket are urgent unless the caller says otherwise. */
export function notify(
  db: Database,
  notification: Pick<AppNotification, "kind" | "title" | "message"> &
    Partial<
      Pick<AppNotification, "ticketId" | "runId" | "workflowId" | "recipientId" | "isUrgent">
    >,
  at: string,
): void {
  db.notifications.push({
    ticketId: null,
    runId: null,
    workflowId: null,
    recipientId: null,
    isUrgent: db.tickets.some(
      ({ id, priority }) => id === notification.ticketId && priority === "P1",
    ),
    ...notification,
    id: nextId(db, "TB"),
    createdAt: at,
    read: false,
  });
}

type FieldKey = keyof TicketFields;

export const FIELD_LABELS: Record<FieldKey, string> = {
  title: "Tiêu đề",
  description: "Mô tả",
  type: "Loại yêu cầu",
  requesterId: "Người yêu cầu",
  businessUnitId: "P&L",
  categoryId: "Danh mục",
  subcategory: "Danh mục con",
  priority: "Mức ưu tiên",
  groupId: "Nhóm xử lý",
  technicianId: "Kỹ thuật viên",
  vin: "Số VIN",
  dealerCode: "Mã đại lý",
  errorCode: "Mã lỗi",
  tags: "Thẻ",
  attachments: "Tệp đính kèm",
};

const VALUE_FORMATTERS: Partial<Record<FieldKey, (fields: TicketFields) => string>> = {
  type: (fields) => TICKET_TYPE_LABELS[fields.type],
  requesterId: (fields) => nameOf(requesters, fields.requesterId),
  businessUnitId: (fields) => nameOf(businessUnits, fields.businessUnitId),
  categoryId: (fields) => nameOf(categoryKnowledge, fields.categoryId),
  priority: (fields) => `${fields.priority} ${TICKET_PRIORITY_LABELS[fields.priority]}`,
  groupId: (fields) => nameOf(groups, fields.groupId),
  technicianId: (fields) => nameOf(technicians, fields.technicianId),
  tags: (fields) => fields.tags.join(", ") || "Trống",
  attachments: (fields) => `${fields.attachments.length} tệp`,
};

export function describeField(field: FieldKey, fields: TicketFields): string {
  const format = VALUE_FORMATTERS[field];
  if (format) return format(fields);
  const value = fields[field];
  return typeof value === "string" && value ? value : "Trống";
}

function isSame(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export interface ChangeContext {
  actor: Actor;
  at: string;
  reason?: string;
}

/** Writes the changed fields, recalculates the SLA when needed and records one history line. */
export function changeFields(
  db: Database,
  ticket: TicketRecord,
  patch: Partial<TicketFields>,
  { actor, at, reason }: ChangeContext,
): FieldKey[] {
  const changed = (Object.keys(patch) as FieldKey[]).filter(
    (field) => patch[field] !== undefined && !isSame(ticket[field], patch[field]),
  );
  if (changed.length === 0) return [];

  const before: TicketFields = { ...ticket };
  Object.assign(ticket, Object.fromEntries(changed.map((field) => [field, patch[field]])));
  if (changed.includes("priority") && !isFinished(ticket.status)) {
    ticket.slaDueAt = slaDueFrom(ticket.createdAt, ticket.priority);
    ticket.slaWarned = false;
  }
  ticket.updatedAt = at;

  const lines = changed.map((field) =>
    field === "description"
      ? "Đã sửa mô tả"
      : `${FIELD_LABELS[field]}: ${describeField(field, before)} → ${describeField(field, ticket)}`,
  );
  if (reason) lines.push(`Lý do: ${reason}`);
  addHistory(db, ticket.id, { actor, action: "Cập nhật ticket", detail: lines.join("\n") }, at);
  return changed;
}

function updateSlaClock(ticket: TicketRecord, status: TicketStatus, at: string): void {
  const shouldPause = PAUSED_STATUSES.has(status);
  if (shouldPause) {
    ticket.slaPausedAt ??= at;
    return;
  }
  if (!ticket.slaPausedAt) return;
  const pausedFor = Date.parse(at) - Date.parse(ticket.slaPausedAt);
  ticket.slaDueAt = new Date(Date.parse(ticket.slaDueAt) + pausedFor).toISOString();
  ticket.slaPausedAt = null;
}

export function changeStatus(
  db: Database,
  ticket: TicketRecord,
  status: TicketStatus,
  { actor, at, reason }: ChangeContext,
): void {
  if (ticket.status === status) return;
  if (ticket.mergedIntoId) {
    throw new MockApiError(
      409,
      "TICKET_MERGED",
      `Ticket đã gộp vào ${ticket.mergedIntoId}, hãy thao tác trên ticket gốc.`,
    );
  }
  if (!canTransition(ticket.status, status)) {
    throw new MockApiError(
      409,
      "INVALID_TRANSITION",
      `Không thể chuyển ticket từ "${TICKET_STATUS_LABELS[ticket.status]}" sang "${TICKET_STATUS_LABELS[status]}".`,
    );
  }
  if (status === "resolved" && !ticket.resolution.trim()) {
    throw new MockApiError(422, "RESOLUTION_REQUIRED", "Cần nhập cách xử lý trước khi hoàn tất.");
  }
  const openIssues = db.issues.filter(
    (issue) => issue.ticketId === ticket.id && !isIssueDone(issue.status),
  );
  if ((status === "resolved" || status === "closed") && openIssues.length > 0) {
    throw new MockApiError(
      409,
      "OPEN_ISSUES",
      `Còn ${openIssues.length} vấn đề chưa giải quyết. Hoàn tất từng vấn đề rồi thử lại.`,
    );
  }
  const openTasks = db.tasks.filter((task) => task.ticketId === ticket.id && !task.done);
  if (status === "resolved" && openTasks.length > 0) {
    throw new MockApiError(
      409,
      "OPEN_TASKS",
      `Còn ${openTasks.length} công việc con chưa xong. Hoàn thành chúng rồi thử lại.`,
    );
  }

  const previous = ticket.status;
  updateSlaClock(ticket, status, at);
  if (isFinished(status)) ticket.resolvedAt ??= at;
  else ticket.resolvedAt = null;
  ticket.status = status;
  ticket.updatedAt = at;
  addHistory(
    db,
    ticket.id,
    {
      actor,
      action: "Đổi trạng thái",
      detail: [
        `${TICKET_STATUS_LABELS[previous]} → ${TICKET_STATUS_LABELS[status]}`,
        reason ? `Lý do: ${reason}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    },
    at,
  );
}

export function assignTechnician(
  db: Database,
  ticket: TicketRecord,
  technicianId: string,
  context: ChangeContext & { isSilent?: boolean },
): void {
  const technician = db.technicians.find((person) => person.id === technicianId);
  if (!technician) {
    throw new MockApiError(422, "UNKNOWN_TECHNICIAN", "Kỹ thuật viên không tồn tại.");
  }
  const changed = changeFields(db, ticket, { technicianId, groupId: technician.groupId }, context);
  if (changed.length === 0) return;
  if (ticket.status === "new") changeStatus(db, ticket, "open", context);
  if (context.isSilent) return;
  notify(
    db,
    {
      kind: "ticket",
      title: `${ticket.id} được giao cho ${technician.name}`,
      message: ticket.title,
      ticketId: ticket.id,
    },
    context.at,
  );
}
