import { isWithPeople } from "@/automation/states";
import type { SettingsPatch } from "@/lib/automationApi";
import { AVAILABILITY_LABELS } from "@/lib/automationRules";
import { getSlaState, isFinished } from "@/lib/ticketRules";
import type { AutomationSettings, MyWork } from "@/types/automation";
import type { Technician } from "@/types/common";
import type { TicketFields, TicketRecord } from "@/types/ticket";

import {
  acceptHandoff,
  acceptIssue,
  addIssueNote,
  completeIssue,
  confirmTicket,
  decideIssue,
  replyAsRequester,
  rerunIssue,
  rerunOpenIssues,
  setProcessPaused,
  startManually,
  takeOver,
  transferIssue,
} from "../automation/commands";
import { demoScenarios, undoScenario } from "../automation/demoScenarios";
import { dependencies } from "../automation/dependencies";
import { changeAvailability } from "../automation/handoff";
import { fillCapacity } from "../automation/orchestrator";
import { issuesOf } from "../automation/processStore";
import {
  isMine,
  toActivity,
  toAiSummary,
  toAutomationMetrics,
  toIssue,
  toTicketAutomation,
} from "../automation/views";
import type { Database, StoredIssue } from "../database";
import { technicianLoads } from "../engine/analysis";
import { findOrThrow, MockApiError } from "../errors";
import { requesters } from "../fixtures/people";
import { ticketScenarios } from "../fixtures/ticketScenarios";
import { type MockRequest, type MockRoute, readBody, requireText } from "../router";
import { toTicket } from "../serializers";
import { insertTicket } from "./tickets";

type TicketCommand = (db: Database, ticket: TicketRecord, now: number) => void;

function ticketCommand(name: string, run: TicketCommand): MockRoute {
  return {
    method: "POST",
    path: `/tickets/:id/automation/${name}`,
    handler: ({ db, params, now }) => {
      const ticket = findOrThrow(db.tickets, params.id, "ticket");
      run(db, ticket, now);
      return toTicketAutomation(db, ticket);
    },
  };
}

function issueCommand(name: string, run: (request: MockRequest) => StoredIssue): MockRoute {
  return {
    method: "POST",
    path: `/issues/:id/${name}`,
    handler: (request) => toIssue(request.db, run(request)),
  };
}

function readText(request: MockRequest, field: string, message: string): string {
  return requireText(readBody<Record<string, string>>(request.body)[field], field, message);
}

const LIMITS = {
  speed: [0.25, 10],
  maxConcurrentTickets: [1, 20],
  maxConcurrentRuns: [1, 20],
} as const;

function updateSettings({ db, body, now }: MockRequest): AutomationSettings {
  const patch: SettingsPatch = readBody<SettingsPatch>(body);
  const next: AutomationSettings = {
    ...db.automation,
    ...patch,
    weights: { ...db.automation.weights, ...patch.weights },
    faults: { ...db.automation.faults, ...patch.faults },
  };
  for (const [key, [min, max]] of Object.entries(LIMITS)) {
    const value = next[key as keyof typeof LIMITS];
    if (!(value >= min && value <= max)) {
      const message = `Giá trị phải từ ${min} đến ${max}.`;
      throw new MockApiError(422, "VALIDATION_ERROR", message, { [key]: message });
    }
  }
  const weights = Object.values(next.weights);
  if (weights.some((weight) => !(weight >= 0)) || weights.every((weight) => weight === 0)) {
    const message = "Trọng số không được âm và phải có ít nhất một số lớn hơn 0.";
    throw new MockApiError(422, "VALIDATION_ERROR", message, { weights: message });
  }
  if (next.autoCloseHours !== null && !(next.autoCloseHours > 0)) {
    const message = "Số giờ tự đóng phải lớn hơn 0.";
    throw new MockApiError(422, "VALIDATION_ERROR", message, { autoCloseHours: message });
  }
  db.automation = next;
  fillCapacity(db, now);
  return next;
}

/** A ticket as the requester would send it: only their words, with a first guess at the category. */
function createAsRequester(
  { db, now }: MockRequest,
  source: Pick<TicketFields, "title" | "description" | "requesterId">,
): string {
  const requester = findOrThrow(requesters, source.requesterId, "người yêu cầu");
  const { proposal } = dependencies.brain.classify(source);
  const fields = {
    ...source,
    type: proposal.type,
    categoryId: proposal.categoryId,
    subcategory: proposal.subcategory,
    businessUnitId: requester.businessUnitId,
  };
  const actor = { type: "human" as const, id: requester.id, name: requester.name };
  return insertTicket(db, fields, { actor, now }).id;
}

const MAX_BULK = 20;

function createMany(request: MockRequest): { ticketIds: string[] } {
  const count = Number(readBody<{ count: number }>(request.body).count);
  if (!(Number.isInteger(count) && count >= 1 && count <= MAX_BULK)) {
    const message = `Số ticket phải từ 1 đến ${MAX_BULK}.`;
    throw new MockApiError(422, "VALIDATION_ERROR", message, { count: message });
  }
  const offset = request.db.tickets.length;
  const ticketIds = Array.from({ length: count }, (_, index) => {
    const { title, description } = ticketScenarios[(offset + index) % ticketScenarios.length];
    const requester = requesters[(offset + index * 3) % requesters.length];
    return createAsRequester(request, { title, description, requesterId: requester.id });
  });
  return { ticketIds };
}

function runScenario(request: MockRequest): { ticketId: string } {
  const { db, params } = request;
  const scenario = findOrThrow(demoScenarios, params.id, "kịch bản");
  undoScenario(db);
  scenario.prepare?.(db);
  const { title, description, requesterId } = scenario;
  return { ticketId: createAsRequester(request, { title, description, requesterId }) };
}

const MAX_DONE = 10;

function getMyWork({ db, now }: MockRequest): MyWork {
  const me = db.currentTechnicianId;
  const myGroupId = db.technicians.find((person) => person.id === me)?.groupId;
  // Work nobody was eligible for waits with the group, so every member can pick it up.
  const isInMyQueue = (ticket: TicketRecord) =>
    issuesOf(db, ticket.id).some(
      (issue) => issue.status === "escalated" && !issue.technicianId && issue.groupId === myGroupId,
    );
  const mine = db.tickets.filter((ticket) => isMine(db, ticket) || isInMyQueue(ticket));
  const open = mine.filter((ticket) => !isFinished(ticket.status));
  const isWaiting = (ticket: TicketRecord) => {
    const issues = issuesOf(db, ticket.id);
    const hasNewIssue =
      isInMyQueue(ticket) ||
      issues.some((issue) => issue.status === "escalated" && issue.technicianId === me);
    if (issues.length > 0) return hasNewIssue && toAiSummary(db, ticket.id).handoff !== "none";
    return ticket.status === "open" || ticket.status === "new";
  };
  const show = (tickets: TicketRecord[]) => tickets.map((ticket) => toTicket(db, ticket, now));
  const byDueDate = open.toSorted((left, right) => left.slaDueAt.localeCompare(right.slaDueAt));
  return {
    waiting: show(byDueDate.filter(isWaiting)),
    inProgress: show(byDueDate.filter((ticket) => !isWaiting(ticket))),
    issues: db.issues
      .filter((issue) => issue.technicianId === me && isWithPeople(issue.status))
      .map((issue) => toIssue(db, issue)),
    dueSoon: show(
      byDueDate.filter((ticket) => ["warning", "breached"].includes(getSlaState(ticket, now))),
    ),
    done: show(
      mine
        .filter((ticket) => isFinished(ticket.status))
        .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt))
        .slice(0, MAX_DONE),
    ),
  };
}

export const automationRoutes: MockRoute[] = [
  {
    method: "GET",
    path: "/tickets/:id/automation",
    handler: ({ db, params }) =>
      toTicketAutomation(db, findOrThrow(db.tickets, params.id, "ticket")),
  },
  ticketCommand("start", startManually),
  ticketCommand("pause", (db, ticket, now) => setProcessPaused(db, ticket, true, now)),
  ticketCommand("resume", (db, ticket, now) => setProcessPaused(db, ticket, false, now)),
  ticketCommand("takeover", takeOver),
  ticketCommand("accept", acceptHandoff),
  ticketCommand("rerun", rerunOpenIssues),
  ticketCommand("confirm", confirmTicket),

  issueCommand("accept", ({ db, params, now }) => acceptIssue(db, params.id, now)),
  issueCommand("rerun", ({ db, params, now }) => rerunIssue(db, params.id, now)),
  issueCommand("note", (request) => {
    const content = readText(request, "content", "Nhập nội dung ghi chú.");
    return addIssueNote(request.db, request.params.id, content, request.now);
  }),
  issueCommand("complete", (request) => {
    const resolution = readText(request, "resolution", "Nhập cách xử lý trước khi hoàn tất.");
    return completeIssue(request.db, request.params.id, resolution, request.now);
  }),
  issueCommand("transfer", (request) => {
    const technicianId = readText(request, "technicianId", "Chọn người nhận.");
    const reason = readText(request, "reason", "Nhập lý do chuyển.");
    return transferIssue(request.db, request.params.id, { technicianId, reason }, request.now);
  }),
  issueCommand("approve", ({ db, params, now }) =>
    decideIssue(db, params.id, { isApproved: true, reason: "" }, now),
  ),
  issueCommand("reject", (request) => {
    const reason = readText(request, "reason", "Nhập lý do từ chối.");
    return decideIssue(request.db, request.params.id, { isApproved: false, reason }, request.now);
  }),
  issueCommand("reply", (request) => {
    const content = readText(request, "content", "Nhập thông tin bổ sung.");
    return replyAsRequester(request.db, request.params.id, content, request.now);
  }),

  {
    method: "GET",
    path: "/automation/activity",
    handler: ({ db, now }) => toActivity(db, now),
  },
  {
    method: "GET",
    path: "/automation/metrics",
    handler: ({ db }) => toAutomationMetrics(db),
  },
  { method: "PATCH", path: "/automation/settings", handler: updateSettings },
  {
    method: "GET",
    path: "/automation/scenarios",
    handler: () => demoScenarios.map(({ id, name, expected }) => ({ id, name, expected })),
  },
  { method: "POST", path: "/automation/scenarios/:id", handler: runScenario },
  { method: "POST", path: "/automation/bulk", handler: createMany },
  { method: "GET", path: "/my-work", handler: getMyWork },
  {
    method: "POST",
    path: "/me",
    handler: (request) => {
      const { db } = request;
      const id = readText(request, "technicianId", "Chọn kỹ thuật viên.");
      const person = findOrThrow(technicianLoads(db), id, "kỹ thuật viên");
      db.currentTechnicianId = person.id;
      return person;
    },
  },
  {
    method: "PATCH",
    path: "/technicians/:id",
    handler: ({ db, params, body, now }) => {
      const { availability, isDoNotDisturb } = readBody<Technician>(body);
      const person = findOrThrow(db.technicians, params.id, "kỹ thuật viên");
      const isKnown = availability === undefined || availability in AVAILABILITY_LABELS;
      if (!isKnown || (availability ?? isDoNotDisturb) === undefined) {
        throw new MockApiError(422, "VALIDATION_ERROR", "Trạng thái không hợp lệ.");
      }
      if (isDoNotDisturb !== undefined) person.isDoNotDisturb = isDoNotDisturb === true;
      if (availability) changeAvailability(db, person, availability, now);
      return findOrThrow(technicianLoads(db), params.id, "kỹ thuật viên");
    },
  },
];
