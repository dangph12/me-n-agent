import type {
  SlaState,
  TicketFilters,
  TicketMetricKey,
  TicketPriority,
  TicketRecord,
  TicketStatus,
  TicketType,
} from "@/types/ticket";

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  new: "Mới",
  open: "Đã tiếp nhận",
  in_progress: "Đang xử lý",
  pending: "Chờ phản hồi",
  waiting_approval: "Chờ phê duyệt",
  waiting_third_party: "Chờ bên thứ ba",
  resolved: "Đã xử lý",
  closed: "Đã đóng",
  cancelled: "Đã hủy",
};

export const TICKET_STATUSES = Object.keys(TICKET_STATUS_LABELS) as TicketStatus[];

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  P1: "Khẩn cấp",
  P2: "Cao",
  P3: "Trung bình",
  P4: "Thấp",
};

export const TICKET_PRIORITIES = Object.keys(TICKET_PRIORITY_LABELS) as TicketPriority[];

export const TICKET_TYPE_LABELS: Record<TicketType, string> = {
  incident: "Sự cố",
  service_request: "Yêu cầu dịch vụ",
};

export const SLA_STATE_LABELS: Record<SlaState, string> = {
  on_track: "Trong hạn",
  warning: "Sắp quá hạn",
  breached: "Quá hạn",
  paused: "Tạm dừng",
  met: "Đạt SLA",
  missed: "Trễ SLA",
};

/** Moves allowed by the ticket lifecycle. Merging also closes a ticket but bypasses this table. */
export const TICKET_TRANSITIONS: Record<TicketStatus, TicketStatus[]> = {
  new: ["open", "in_progress", "cancelled"],
  open: ["in_progress", "pending", "waiting_approval", "waiting_third_party", "cancelled"],
  in_progress: ["pending", "waiting_approval", "waiting_third_party", "resolved", "cancelled"],
  pending: ["in_progress", "resolved", "cancelled"],
  waiting_approval: ["in_progress", "cancelled"],
  waiting_third_party: ["in_progress", "resolved", "cancelled"],
  resolved: ["closed", "in_progress"],
  closed: ["in_progress"],
  cancelled: ["in_progress"],
};

export function canTransition(from: TicketStatus, to: TicketStatus): boolean {
  return TICKET_TRANSITIONS[from].includes(to);
}

/** Statuses offered for a ticket. A merged ticket stays closed for good. */
export function getNextStatuses(
  ticket: Pick<TicketRecord, "status" | "mergedIntoId">,
): TicketStatus[] {
  return ticket.mergedIntoId ? [] : TICKET_TRANSITIONS[ticket.status];
}

const FINISHED_STATUSES: ReadonlySet<TicketStatus> = new Set(["resolved", "closed", "cancelled"]);

export function isFinished(status: TicketStatus): boolean {
  return FINISHED_STATUSES.has(status);
}

export const PAUSED_STATUSES: ReadonlySet<TicketStatus> = new Set([
  "pending",
  "waiting_approval",
  "waiting_third_party",
]);

const HOUR_MS = 3_600_000;

/** shortcut: SLA counts calendar hours, switch to working calendars once the backend owns them. */
export const SLA_HOURS: Record<TicketPriority, number> = { P1: 4, P2: 8, P3: 24, P4: 72 };

const SLA_WARNING_RATIO = 0.25;

export function slaDueFrom(createdAt: string, priority: TicketPriority): string {
  return new Date(Date.parse(createdAt) + SLA_HOURS[priority] * HOUR_MS).toISOString();
}

type SlaFields = Pick<
  TicketRecord,
  "status" | "priority" | "slaDueAt" | "slaPausedAt" | "resolvedAt"
>;

export function getSlaState(ticket: SlaFields, now: number): SlaState {
  const dueAt = Date.parse(ticket.slaDueAt);
  if (isFinished(ticket.status)) {
    const finishedAt = ticket.resolvedAt ? Date.parse(ticket.resolvedAt) : now;
    return finishedAt <= dueAt ? "met" : "missed";
  }
  if (ticket.slaPausedAt) return "paused";
  if (now > dueAt) return "breached";
  const warningWindow = SLA_HOURS[ticket.priority] * HOUR_MS * SLA_WARNING_RATIO;
  return dueAt - now <= warningWindow ? "warning" : "on_track";
}

/**
 * Filters behind each overview number. The API counts with them and the list applies them on click,
 * so a number always matches the rows it opens.
 */
export const TICKET_METRIC_FILTERS: Record<TicketMetricKey, TicketFilters> = {
  total: {},
  new: { status: ["new"] },
  in_progress: { status: ["in_progress"] },
  pending: { status: ["pending"] },
  waiting_approval: { status: ["waiting_approval"] },
  sla_warning: { sla: "warning" },
  sla_breached: { sla: "breached" },
  resolved: { status: ["resolved"] },
  agent_handled: { handledByAgent: true },
};

export const TICKET_METRIC_LABELS: Record<TicketMetricKey, string> = {
  total: "Tổng số",
  new: "Mới",
  in_progress: "Đang xử lý",
  pending: "Chờ phản hồi",
  waiting_approval: "Chờ phê duyệt",
  sla_warning: "Sắp quá hạn SLA",
  sla_breached: "Quá hạn SLA",
  resolved: "Đã xử lý",
  agent_handled: "Agent đã xử lý",
};
