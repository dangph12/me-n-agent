import { inspectInput } from "@/automation/inputGuard";
import { isWithPeople } from "@/automation/states";
import { normalizeText } from "@/lib/format";
import { getSlaState, slaDueFrom, TICKET_METRIC_FILTERS } from "@/lib/ticketRules";
import type { RunScenario } from "@/types/agent";
import type { Actor } from "@/types/common";
import type {
  AiFilter,
  BulkAction,
  BulkResult,
  SlaState,
  TicketComment,
  TicketFields,
  TicketFilters,
  TicketMetricKey,
  TicketMetrics,
  TicketPriority,
  TicketProposal,
  TicketRecord,
  TicketSortKey,
  TicketStatus,
  TicketType,
} from "@/types/ticket";

import { acceptHandoff, takeOver } from "../automation/commands";
import { dependencies } from "../automation/dependencies";
import { emitTicketEvent } from "../automation/events";
import { stopWork } from "../automation/orchestrator";
import { findProcess, hasWork, issuesOf, refreshStatus } from "../automation/processStore";
import { isMine, matchesAiFilter } from "../automation/views";
import { type Database, nextId } from "../database";
import { assertCanRun, startRun } from "../engine/agentRuns";
import { routeTicket } from "../engine/analysis";
import { recordCorrections } from "../engine/feedback";
import {
  addHistory,
  assignTechnician,
  changeFields,
  changeStatus,
  currentActor,
} from "../engine/ticketChanges";
import { findOrThrow, MockApiError } from "../errors";
import { requesters } from "../fixtures/people";
import { type MockRequest, type MockRoute, paginate, readBody, requireText } from "../router";
import { toRun, toTicket, toTicketDetail, toWorkflowRun } from "../serializers";

function readFilters(query: URLSearchParams): TicketFilters {
  const text = (key: string) => query.get(key) ?? undefined;
  const list = (key: string) => query.get(key)?.split(",").filter(Boolean);
  return {
    q: text("q"),
    type: text("type") as TicketType | undefined,
    status: list("status") as TicketStatus[] | undefined,
    priority: list("priority") as TicketPriority[] | undefined,
    businessUnitId: text("businessUnitId"),
    categoryId: text("categoryId"),
    groupId: text("groupId"),
    technicianId: text("technicianId"),
    agentId: text("agentId"),
    sla: text("sla") as SlaState | undefined,
    unassigned: query.get("unassigned") === "true",
    handledByAgent: query.get("handledByAgent") === "true",
    ai: text("ai") as AiFilter | undefined,
    mine: query.get("mine") === "true",
    from: text("from"),
    to: text("to"),
  };
}

type FilterCheck = (ticket: TicketRecord, context: { db: Database; now: number }) => boolean;

function createChecks(filters: TicketFilters): FilterCheck[] {
  const { q, type, status, priority, sla, ai, from, to } = filters;
  const checks: FilterCheck[] = [];
  if (q) {
    const needle = normalizeText(q);
    checks.push((ticket) => {
      const requester = requesters.find((person) => person.id === ticket.requesterId);
      return normalizeText(`${ticket.id} ${ticket.title} ${requester?.name}`).includes(needle);
    });
  }
  if (type) checks.push((ticket) => ticket.type === type);
  if (status?.length) checks.push((ticket) => status.includes(ticket.status));
  if (priority?.length) checks.push((ticket) => priority.includes(ticket.priority));
  if (sla) checks.push((ticket, { now }) => getSlaState(ticket, now) === sla);
  if (filters.unassigned) checks.push((ticket) => !ticket.technicianId);
  if (filters.handledByAgent) {
    checks.push((ticket, { db, now }) => toTicket(db, ticket, now).handledByAgent);
  }
  if (ai) checks.push((ticket, { db }) => matchesAiFilter(db, ticket.id, ai));
  if (filters.mine) checks.push((ticket, { db }) => isMine(db, ticket));
  if (from) checks.push((ticket) => Date.parse(ticket.createdAt) >= Date.parse(from));
  if (to) checks.push((ticket) => Date.parse(ticket.createdAt) <= Date.parse(to));
  for (const key of [
    "businessUnitId",
    "categoryId",
    "groupId",
    "technicianId",
    "agentId",
  ] as const) {
    if (filters[key]) checks.push((ticket) => ticket[key] === filters[key]);
  }
  return checks;
}

export function filterTickets(db: Database, filters: TicketFilters, now: number): TicketRecord[] {
  const checks = createChecks(filters);
  return db.tickets.filter((ticket) => checks.every((check) => check(ticket, { db, now })));
}

function sortTickets(tickets: TicketRecord[], query: URLSearchParams): TicketRecord[] {
  const key = (query.get("sort") ?? "createdAt") as TicketSortKey;
  const direction = query.get("order") === "asc" ? 1 : -1;
  return tickets.toSorted(
    (left, right) =>
      String(left[key]).localeCompare(String(right[key]), "vi", { numeric: true }) * direction,
  );
}

export function countMetrics(db: Database, tickets: TicketRecord[], now: number): TicketMetrics {
  const entries = Object.entries(TICKET_METRIC_FILTERS).map(([key, filters]) => {
    const checks = createChecks(filters);
    const count = tickets.filter((ticket) => checks.every((check) => check(ticket, { db, now })));
    return [key as TicketMetricKey, count.length];
  });
  return Object.fromEntries(entries) as TicketMetrics;
}

function getTicket({ db, params }: MockRequest): TicketRecord {
  return findOrThrow(db.tickets, params.id, "ticket");
}

const REQUIRED_FIELDS: Partial<Record<keyof TicketFields, string>> = {
  title: "Nhập tiêu đề ticket.",
  description: "Nhập mô tả ticket.",
  requesterId: "Chọn người yêu cầu.",
  businessUnitId: "Chọn P&L.",
  categoryId: "Chọn danh mục.",
};

/** Stores a ticket with safe defaults, records who sent it and lets the automation know. */
export function insertTicket(
  db: Database,
  fields: Partial<TicketFields> & Pick<TicketFields, "title" | "description" | "requesterId">,
  { actor, now }: { actor: Actor; now: number },
): TicketRecord {
  const at = new Date(now).toISOString();
  const priority = fields.priority ?? "P3";
  const ticket: TicketRecord = {
    title: fields.title,
    description: fields.description,
    type: fields.type ?? "incident",
    requesterId: fields.requesterId,
    businessUnitId: fields.businessUnitId ?? "",
    categoryId: fields.categoryId ?? "",
    subcategory: fields.subcategory ?? "",
    priority,
    groupId: fields.groupId ?? null,
    technicianId: fields.technicianId ?? null,
    vin: fields.vin ?? "",
    dealerCode: fields.dealerCode ?? "",
    errorCode: fields.errorCode ?? "",
    tags: fields.tags ?? [],
    attachments: fields.attachments ?? [],
    id: nextId(db, "TK"),
    status: fields.technicianId ? "open" : "new",
    agentId: null,
    followerIds: [],
    relatedIds: [],
    mergedIntoId: null,
    resolution: "",
    createdAt: at,
    updatedAt: at,
    slaDueAt: slaDueFrom(at, priority),
    slaPausedAt: null,
    slaWarned: false,
    resolvedAt: null,
    manualFields: fields.technicianId ? ["technicianId"] : [],
  };
  db.tickets.push(ticket);
  addHistory(db, ticket.id, { actor, action: "Tạo ticket", detail: ticket.title }, at);
  emitTicketEvent(db, ticket, { kind: "ticket_created" }, now);
  return ticket;
}

function createTicket(request: MockRequest) {
  const { db, now } = request;
  const body = readBody<TicketFields>(request.body);
  for (const [field, message] of Object.entries(REQUIRED_FIELDS)) {
    requireText(body[field as keyof TicketFields], field, message);
  }
  const { title = "", description = "", requesterId = "" } = body;
  findOrThrow(requesters, requesterId, "người yêu cầu");
  const fields = { ...body, title, description, requesterId };
  const ticket = insertTicket(db, fields, { actor: currentActor(db), now });
  return toTicketDetail(db, ticket, now);
}

const EDITABLE_FIELDS = [
  "title",
  "description",
  "type",
  "requesterId",
  "businessUnitId",
  "categoryId",
  "subcategory",
  "priority",
  "groupId",
  "technicianId",
  "vin",
  "dealerCode",
  "errorCode",
  "tags",
  "attachments",
] as const satisfies (keyof TicketFields)[];

const PROPOSAL_FIELDS: ReadonlySet<string> = new Set([
  "type",
  "businessUnitId",
  "categoryId",
  "subcategory",
  "priority",
  "groupId",
  "technicianId",
  "vin",
  "dealerCode",
  "errorCode",
]);

type TicketPatch = Partial<TicketFields> &
  Partial<Pick<TicketRecord, "followerIds" | "agentId" | "resolution">> & { reason?: string };

function updateTicket(request: MockRequest) {
  const { db, now, at } = request;
  const ticket = getTicket(request);
  const body: TicketPatch = readBody<TicketPatch>(request.body);
  if (body.title !== undefined) requireText(body.title, "title", "Nhập tiêu đề ticket.");
  const patch = Object.fromEntries(
    EDITABLE_FIELDS.filter((field) => body[field] !== undefined).map((field) => [
      field,
      body[field],
    ]),
  ) as Partial<TicketFields>;
  const context = { actor: currentActor(db), at, reason: body.reason };
  const changed = changeFields(db, ticket, patch, context);
  if (changed.length > 0) {
    recordCorrections(db, ticket.id, { actorName: context.actor.name, at });
  }
  const locked = changed.filter((field) => PROPOSAL_FIELDS.has(field)) as (keyof TicketProposal)[];
  ticket.manualFields = [...new Set([...ticket.manualFields, ...locked])];

  if (body.followerIds) ticket.followerIds = body.followerIds;
  if (body.resolution !== undefined && body.resolution !== ticket.resolution) {
    ticket.resolution = body.resolution;
    const entry = {
      actor: currentActor(db),
      action: "Cập nhật cách xử lý",
      detail: body.resolution,
    };
    addHistory(db, ticket.id, entry, at);
  }
  if (body.agentId !== undefined && body.agentId !== ticket.agentId) {
    const agent = body.agentId ? findOrThrow(db.agents, body.agentId, "agent") : null;
    ticket.agentId = agent?.id ?? null;
    const detail = agent ? `Agent phụ trách: ${agent.name}` : "Bỏ Agent phụ trách";
    addHistory(db, ticket.id, { actor: currentActor(db), action: "Gán Agent", detail }, at);
  }
  ticket.updatedAt = at;
  if (changed.length > 0)
    emitTicketEvent(db, ticket, { kind: "ticket_updated", fields: changed }, now);
  return toTicketDetail(db, ticket, now);
}

function moveStatus(
  request: MockRequest,
  ticket: TicketRecord,
  status: TicketStatus,
  options: { reason?: string; resolution?: string },
): void {
  const { db, now, at } = request;
  const previous = ticket.status;
  if (options.resolution?.trim()) ticket.resolution = options.resolution.trim();
  changeStatus(db, ticket, status, { actor: currentActor(db), at, reason: options.reason });
  emitTicketEvent(db, ticket, { kind: "status_changed", status, previous }, now);
}

function statusHandler(fixedStatus?: TicketStatus) {
  return (request: MockRequest) => {
    const ticket = getTicket(request);
    const body = readBody<{ status: TicketStatus; reason: string; resolution: string }>(
      request.body,
    );
    const status = fixedStatus ?? body.status;
    if (!status) throw new MockApiError(422, "VALIDATION_ERROR", "Chọn trạng thái mới.");
    moveStatus(request, ticket, status, body);
    return toTicketDetail(request.db, ticket, request.now);
  };
}

function mergeInto(request: MockRequest, ticket: TicketRecord, target: TicketRecord): void {
  const { db, now, at } = request;
  if (ticket.id === target.id) {
    throw new MockApiError(422, "SAME_TICKET", "Không thể gộp ticket vào chính nó.");
  }
  if (target.mergedIntoId) {
    throw new MockApiError(409, "TARGET_MERGED", `${target.id} đã được gộp vào ticket khác.`);
  }
  if (ticket.mergedIntoId) {
    throw new MockApiError(409, "ALREADY_MERGED", `${ticket.id} đã được gộp trước đó.`);
  }
  const process = findProcess(db, ticket.id);
  if (process) {
    stopWork(db, process, now);
    process.phase = "cancelled";
    refreshStatus(db, process, at);
  }
  ticket.mergedIntoId = target.id;
  ticket.status = "closed";
  ticket.resolvedAt ??= at;
  ticket.slaPausedAt = null;
  ticket.updatedAt = at;
  ticket.resolution ||= `Gộp vào ${target.id}.`;
  const actor = currentActor(db);
  const outgoing = `Gộp vào ${target.id}: ${target.title}`;
  addHistory(db, ticket.id, { actor, action: "Gộp ticket", detail: outgoing }, at);
  const incoming = `Nhận ${ticket.id}: ${ticket.title}`;
  addHistory(db, target.id, { actor, action: "Gộp ticket", detail: incoming }, at);
}

function assignByHand(
  request: MockRequest,
  ticket: TicketRecord,
  technicianId: string,
  reason: string | undefined,
): void {
  const { db, now, at } = request;
  const previousId = ticket.technicianId;
  assignTechnician(db, ticket, technicianId, { actor: currentActor(db), at, reason });
  const locked = ["technicianId", "groupId"] as const;
  ticket.manualFields = [...new Set([...ticket.manualFields, ...locked])];
  // Handed-over issues that nobody or only the previous owner had follow the new owner.
  for (const issue of issuesOf(db, ticket.id)) {
    const isFree = issue.technicianId === null || issue.technicianId === previousId;
    if (isWithPeople(issue.status) && isFree) issue.technicianId = technicianId;
  }
  emitTicketEvent(db, ticket, { kind: "assigned" }, now);
}

function claim(request: MockRequest) {
  const { db, now, at } = request;
  const ticket = getTicket(request);
  const process = findProcess(db, ticket.id);
  const issues = issuesOf(db, ticket.id);
  if (process && (process.phase === "queued" || hasWork(db, process))) {
    takeOver(db, ticket, now);
  } else if (issues.some((issue) => issue.status === "escalated")) {
    acceptHandoff(db, ticket, now);
  } else {
    const context = { actor: currentActor(db), at, reason: "Tự nhận xử lý" };
    assignTechnician(db, ticket, db.currentTechnicianId, context);
    if (ticket.status === "open") changeStatus(db, ticket, "in_progress", context);
    ticket.manualFields = [...new Set([...ticket.manualFields, "technicianId" as const])];
  }
  return toTicketDetail(db, ticket, now);
}

function applyBulkAction(request: MockRequest, ticket: TicketRecord, action: BulkAction): void {
  const { db, at } = request;
  const context = { actor: currentActor(db), at, reason: "Thao tác hàng loạt" };
  switch (action.action) {
    case "assign":
      assignByHand(request, ticket, action.technicianId, context.reason);
      return;
    case "status":
      moveStatus(request, ticket, action.status, {
        reason: context.reason,
        resolution: action.resolution,
      });
      return;
    case "priority":
      if (changeFields(db, ticket, { priority: action.priority }, context).length > 0) {
        recordCorrections(db, ticket.id, { actorName: context.actor.name, at });
        ticket.manualFields = [...new Set([...ticket.manualFields, "priority" as const])];
        const event = { kind: "ticket_updated" as const, fields: ["priority"] };
        emitTicketEvent(db, ticket, event, request.now);
      }
      return;
    case "merge":
      if (ticket.id === action.targetId) return;
      mergeInto(request, ticket, findOrThrow(db.tickets, action.targetId, "ticket"));
  }
}

function bulkUpdate(request: MockRequest): BulkResult {
  const body = readBody<{ ids: string[] }>(request.body);
  const action = request.body as BulkAction;
  const result: BulkResult = { updated: [], skipped: [] };
  for (const id of body.ids ?? []) {
    try {
      applyBulkAction(request, findOrThrow(request.db.tickets, id, "ticket"), action);
      result.updated.push(id);
    } catch (error) {
      if (!(error instanceof MockApiError)) throw error;
      result.skipped.push({ id, reason: error.message });
    }
  }
  return result;
}

function addComment(request: MockRequest): TicketComment {
  const { db, now, at } = request;
  const ticket = getTicket(request);
  const body = readBody<TicketComment>(request.body);
  const comment: TicketComment = {
    id: nextId(db, "BL"),
    ticketId: ticket.id,
    author: currentActor(db),
    visibility: body.visibility === "internal" ? "internal" : "public",
    content: requireText(body.content, "content", "Nhập nội dung trước khi gửi."),
    createdAt: at,
  };
  db.comments.push(comment);
  ticket.updatedAt = at;
  const action =
    comment.visibility === "internal" ? "Thêm ghi chú nội bộ" : "Phản hồi người yêu cầu";
  addHistory(db, ticket.id, { actor: currentActor(db), action, detail: comment.content }, at);
  const { author, content } = comment;
  emitTicketEvent(
    db,
    ticket,
    { kind: "comment_added", author, isFromRequester: false, content },
    now,
  );
  return comment;
}

function analyzeDraft({ db, body, now }: MockRequest) {
  const draft = readBody<TicketFields>(body);
  const title = requireText(draft.title, "title", "Nhập tiêu đề trước khi phân tích.");
  const description = requireText(
    draft.description,
    "description",
    "Nhập mô tả trước khi phân tích.",
  );
  const classifier = db.agents.find((agent) => agent.type === "classification");
  if (!classifier) throw new MockApiError(409, "NO_AGENT", "Chưa có Agent phân loại.");
  assertCanRun(classifier);
  const source = {
    title: inspectInput(title).text,
    description: inspectInput(description).text,
    requesterId: draft.requesterId ?? "",
  };
  const { confidence, proposal } = dependencies.brain.classify(source);
  const { groupId, technician } = routeTicket(db, {
    ...proposal,
    createdAt: new Date(now).toISOString(),
  } as TicketRecord);
  return {
    confidence,
    proposal: {
      ...proposal,
      ...dependencies.brain.extract(source),
      groupId,
      technicianId: technician?.id ?? null,
    },
  };
}

function runAgentOnTicket(request: MockRequest) {
  const { db, now } = request;
  const ticket = getTicket(request);
  const body = readBody<{ agentId: string; scenario: RunScenario }>(request.body);
  const agent = findOrThrow(db.agents, body.agentId ?? "", "agent");
  return toRun(startRun(db, { agent, ticket, scenario: body.scenario, at: now }));
}

function analyzeTicket(request: MockRequest) {
  const { db, now } = request;
  const agent = db.agents.find((item) => item.type === "copilot" && item.status !== "archived");
  if (!agent) throw new MockApiError(409, "NO_AGENT", "Chưa có Copilot Agent.");
  return toRun(startRun(db, { agent, ticket: getTicket(request), at: now }));
}

function duplicateTicket(request: MockRequest) {
  const { db, now, at } = request;
  const source = getTicket(request);
  const copy: TicketRecord = {
    ...structuredClone(source),
    id: nextId(db, "TK"),
    title: `${source.title} (bản sao)`,
    status: "new",
    technicianId: null,
    agentId: null,
    followerIds: [],
    relatedIds: [source.id],
    mergedIntoId: null,
    resolution: "",
    createdAt: at,
    updatedAt: at,
    slaDueAt: slaDueFrom(at, source.priority),
    slaPausedAt: null,
    slaWarned: false,
    resolvedAt: null,
    manualFields: [],
  };
  db.tickets.push(copy);
  const entry = { actor: currentActor(db), action: "Nhân bản ticket", detail: `Từ ${source.id}` };
  addHistory(db, copy.id, entry, at);
  emitTicketEvent(db, copy, { kind: "ticket_created" }, now);
  return toTicketDetail(db, copy, now);
}

/** Its history and events stay, so an audit can still tell what happened and who deleted it. */
function removeTicket(request: MockRequest) {
  const { db, at } = request;
  const { id, title } = getTicket(request);
  addHistory(db, id, { actor: currentActor(db), action: "Xóa ticket", detail: title }, at);
  db.tickets = db.tickets.filter((ticket) => ticket.id !== id);
  db.comments = db.comments.filter((item) => item.ticketId !== id);
  db.tasks = db.tasks.filter((item) => item.ticketId !== id);
  db.worklogs = db.worklogs.filter((item) => item.ticketId !== id);
  db.runs = db.runs.filter((item) => item.ticketId !== id);
  db.workflowRuns = db.workflowRuns.filter((item) => item.ticketId !== id);
  db.notifications = db.notifications.filter((item) => item.ticketId !== id);
  db.processes = db.processes.filter((item) => item.ticketId !== id);
  db.issues = db.issues.filter((item) => item.ticketId !== id);
  db.jobs = db.jobs.filter((item) => item.ticketId !== id);
  delete db.analyses[id];
  return { id };
}

function newestFirst<Item extends { createdAt: string }>(items: Item[]): Item[] {
  return items.toSorted((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export const ticketRoutes: MockRoute[] = [
  {
    method: "GET",
    path: "/tickets",
    handler: ({ db, query, now }) => {
      const matches = sortTickets(filterTickets(db, readFilters(query), now), query);
      const page = paginate(matches, query);
      return { ...page, items: page.items.map((ticket) => toTicket(db, ticket, now)) };
    },
  },
  {
    method: "GET",
    path: "/tickets/metrics",
    handler: ({ db, query, now }) =>
      countMetrics(db, filterTickets(db, readFilters(query), now), now),
  },
  { method: "POST", path: "/tickets", handler: createTicket },
  { method: "POST", path: "/tickets/bulk-update", handler: bulkUpdate },
  {
    method: "POST",
    path: "/tickets/analyze-draft",
    handler: analyzeDraft,
    thinkingMs: 1200,
  },
  {
    method: "GET",
    path: "/tickets/:id",
    handler: (request) => toTicketDetail(request.db, getTicket(request), request.now),
  },
  { method: "PATCH", path: "/tickets/:id", handler: updateTicket },
  { method: "DELETE", path: "/tickets/:id", handler: removeTicket },
  {
    method: "POST",
    path: "/tickets/:id/assign",
    handler: (request) => {
      const ticket = getTicket(request);
      const body = readBody<{ technicianId: string; reason: string }>(request.body);
      assignByHand(request, ticket, body.technicianId ?? "", body.reason);
      return toTicketDetail(request.db, ticket, request.now);
    },
  },
  { method: "POST", path: "/tickets/:id/claim", handler: claim },
  { method: "POST", path: "/tickets/:id/status", handler: statusHandler() },
  { method: "POST", path: "/tickets/:id/close", handler: statusHandler("closed") },
  { method: "POST", path: "/tickets/:id/reopen", handler: statusHandler("in_progress") },
  {
    method: "POST",
    path: "/tickets/:id/merge",
    handler: (request) => {
      const ticket = getTicket(request);
      const body = readBody<{ targetId: string }>(request.body);
      const target = findOrThrow(request.db.tickets, body.targetId ?? "", "ticket");
      mergeInto(request, ticket, target);
      return toTicketDetail(request.db, ticket, request.now);
    },
  },
  { method: "POST", path: "/tickets/:id/duplicate", handler: duplicateTicket },
  {
    method: "GET",
    path: "/tickets/:id/comments",
    handler: ({ db, params }) =>
      newestFirst(db.comments.filter((item) => item.ticketId === params.id)).toReversed(),
  },
  { method: "POST", path: "/tickets/:id/comments", handler: addComment },
  { method: "POST", path: "/tickets/:id/analyze", handler: analyzeTicket },
  { method: "POST", path: "/tickets/:id/run-agent", handler: runAgentOnTicket },
  {
    method: "GET",
    path: "/tickets/:id/history",
    handler: ({ db, params }) =>
      newestFirst(db.history.filter((item) => item.ticketId === params.id)),
  },
  {
    method: "GET",
    path: "/tickets/:id/tasks",
    handler: ({ db, params }) => db.tasks.filter((item) => item.ticketId === params.id),
  },
  {
    method: "POST",
    path: "/tickets/:id/tasks",
    handler: (request) => {
      const { db, at } = request;
      const ticket = getTicket(request);
      const body = readBody<{ titles: string[] }>(request.body);
      const titles = (body.titles ?? []).map((title) => title.trim()).filter(Boolean);
      if (titles.length === 0) {
        throw new MockApiError(422, "VALIDATION_ERROR", "Nhập tên công việc.");
      }
      const tasks = titles.map((title) => ({
        id: nextId(db, "CV"),
        ticketId: ticket.id,
        title,
        done: false,
        createdAt: at,
      }));
      db.tasks.push(...tasks);
      const entry = {
        actor: currentActor(db),
        action: "Thêm công việc con",
        detail: titles.join("\n"),
      };
      addHistory(db, ticket.id, entry, at);
      return tasks;
    },
  },
  {
    method: "PATCH",
    path: "/tickets/:id/tasks/:taskId",
    handler: ({ db, params, body }) => {
      const task = findOrThrow(db.tasks, params.taskId, "công việc");
      task.done = Boolean(readBody<{ done: boolean }>(body).done);
      return task;
    },
  },
  {
    method: "GET",
    path: "/tickets/:id/worklogs",
    handler: ({ db, params }) =>
      newestFirst(db.worklogs.filter((item) => item.ticketId === params.id)),
  },
  {
    method: "POST",
    path: "/tickets/:id/worklogs",
    handler: (request) => {
      const { db, at } = request;
      const ticket = getTicket(request);
      const body = readBody<{ minutes: number; note: string }>(request.body);
      const minutes = Number(body.minutes);
      if (!(minutes > 0)) {
        throw new MockApiError(422, "VALIDATION_ERROR", "Thời gian phải lớn hơn 0 phút.");
      }
      const worklog = {
        id: nextId(db, "WL"),
        ticketId: ticket.id,
        technicianName: currentActor(db).name,
        minutes,
        note: requireText(body.note, "note", "Nhập nội dung công việc."),
        createdAt: at,
      };
      db.worklogs.push(worklog);
      const detail = `${minutes} phút: ${worklog.note}`;
      addHistory(db, ticket.id, { actor: currentActor(db), action: "Ghi worklog", detail }, at);
      return worklog;
    },
  },
  {
    method: "GET",
    path: "/tickets/:id/agent-runs",
    handler: ({ db, params }) =>
      db.runs
        .filter((run) => run.ticketId === params.id && !run.isTest)
        .toSorted((left, right) => right.startedAt.localeCompare(left.startedAt))
        .map(toRun),
  },
  {
    method: "GET",
    path: "/tickets/:id/workflow-runs",
    handler: ({ db, params }) =>
      db.workflowRuns
        .filter((run) => run.ticketId === params.id && !run.isTest)
        .toReversed()
        .map(toWorkflowRun),
  },
];
