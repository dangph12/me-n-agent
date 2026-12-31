import { DEFAULT_AUTOMATION_SETTINGS } from "@/lib/automationRules";
import { getSlaState, isFinished, SLA_HOURS } from "@/lib/ticketRules";
import type { AgentRecord, AgentType, RunScenario, RunStatus } from "@/types/agent";
import type { Actor } from "@/types/common";
import type { TicketPriority, TicketRecord, TicketStatus } from "@/types/ticket";

import { advanceAutomation, startProcess } from "./automation/orchestrator";
import { type Database, nextId, type StoredRun } from "./database";
import { planRun } from "./engine/agentRuns";
import { buildAnalysis, findTechnician } from "./engine/analysis";
import { addHistory, SYSTEM_ACTOR } from "./engine/ticketChanges";
import { agentSeeds } from "./fixtures/agents";
import { articleSeeds, categoryKnowledge } from "./fixtures/catalog";
import { DEFAULT_TECHNICIAN_ID, requesters, technicians } from "./fixtures/people";
import { ticketScenarios } from "./fixtures/ticketScenarios";
import { workflowSeeds } from "./fixtures/workflows";
import { between, createRandom, pick, type Random } from "./random";

const TICKET_COUNT = 100;
const NOTIFICATION_COUNT = 30;
const PROCESSED_TICKET_COUNT = 5;
const LICENSE_COUNT = 8;
const ANALYTICS_RUN_COUNT = 30;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const CREATOR = "Quản trị viên IT";

/** One entry per ticket slot, repeated over the whole set, to keep a realistic spread. */
const STATUS_CYCLE: TicketStatus[] = [
  "in_progress",
  "closed",
  "new",
  "resolved",
  "in_progress",
  "pending",
  "closed",
  "open",
  "in_progress",
  "waiting_approval",
  "closed",
  "open",
  "resolved",
  "waiting_third_party",
  "closed",
  "in_progress",
  "new",
  "resolved",
  "pending",
  "cancelled",
];

const VIN_CHARACTERS = "ABCDEFGHJKLMNPRSTUVWXYZ0123456789";

function toIso(time: number): string {
  return new Date(time).toISOString();
}

function createVin(random: Random): string {
  const serial = Array.from({ length: 14 }, () => pick(random, VIN_CHARACTERS.split(""))).join("");
  return `RLD${serial}`;
}

function pickCreatedAt(
  random: Random,
  status: TicketStatus,
  priority: TicketPriority,
  now: number,
) {
  if (isFinished(status)) {
    // Late tickets take a little longer than their SLA, so the youngest one starts before that.
    const minimumAge = SLA_HOURS[priority] * 1.3;
    return now - between(random, minimumAge, minimumAge + 16 * 24) * HOUR_MS;
  }
  // Share of the SLA already used: on track, close to the limit, or past it.
  const usedShare = pick(random, [0.15, 0.3, 0.45, 0.6, 0.82, 0.9, 1.3, 1.8]);
  return now - SLA_HOURS[priority] * HOUR_MS * usedShare;
}

function createTicket(db: Database, random: Random, index: number, now: number): TicketRecord {
  const scenario = ticketScenarios[index % ticketScenarios.length];
  const requester = requesters[(index * 7) % requesters.length];
  const status = STATUS_CYCLE[index % STATUS_CYCLE.length];
  const category = categoryKnowledge.find((item) => item.id === scenario.categoryId);
  const groupId = category?.defaultGroupId ?? "GR-APP";
  const isUnassigned = status === "new" || (status === "open" && index % 3 === 0);
  const technician = isUnassigned ? null : findTechnician(db, groupId, scenario.priority);

  const createdAt = pickCreatedAt(random, status, scenario.priority, now);
  const slaMs = SLA_HOURS[scenario.priority] * HOUR_MS;
  const vin = scenario.mentions?.includes("vin") ? createVin(random) : "";
  const dealerCode = scenario.mentions?.includes("dealer") ? requester.dealerCode : "";
  const resolvedAt = isFinished(status) ? createdAt + slaMs * (0.2 + random() * 0.95) : null;
  const isPaused = ["pending", "waiting_approval", "waiting_third_party"].includes(status);

  const ticket: TicketRecord = {
    id: nextId(db, "TK"),
    title: scenario.title,
    description: [
      scenario.description,
      vin && `Số VIN: ${vin}.`,
      dealerCode && `Mã đại lý: ${dealerCode}.`,
    ]
      .filter(Boolean)
      .join(" "),
    type: scenario.type,
    status,
    priority: scenario.priority,
    requesterId: requester.id,
    businessUnitId: requester.businessUnitId,
    categoryId: scenario.categoryId,
    subcategory: scenario.subcategory,
    groupId: status === "new" ? null : groupId,
    technicianId: technician?.id ?? null,
    agentId: null,
    vin,
    dealerCode,
    errorCode: scenario.errorCode ?? "",
    tags: scenario.tags,
    attachments:
      index % 4 === 0
        ? [{ name: "anh-chup-man-hinh.png", size: between(random, 90, 900) * 1024 }]
        : [],
    followerIds: index % 5 === 0 ? [pick(random, requesters).id] : [],
    relatedIds: [],
    mergedIntoId: null,
    resolution:
      status === "resolved" || status === "closed" ? (category?.solution.join("\n") ?? "") : "",
    createdAt: toIso(createdAt),
    updatedAt: toIso(resolvedAt ?? Math.min(now, createdAt + slaMs * 0.12)),
    slaDueAt: toIso(createdAt + slaMs),
    slaPausedAt: isPaused ? toIso(Math.min(now, createdAt + slaMs * 0.12)) : null,
    slaWarned: false,
    resolvedAt: resolvedAt ? toIso(resolvedAt) : null,
    manualFields: [],
  };
  ticket.slaWarned = getSlaState(ticket, now) !== "on_track";
  return ticket;
}

function addTicketActivity(db: Database, random: Random, ticket: TicketRecord, index: number) {
  const requester = requesters.find((person) => person.id === ticket.requesterId);
  const technician = technicians.find((person) => person.id === ticket.technicianId);
  const createdAt = Date.parse(ticket.createdAt);
  const latest = Date.parse(ticket.updatedAt);
  const at = (share: number) => toIso(createdAt + (latest - createdAt) * share);
  const requesterActor: Actor = {
    type: "human",
    id: ticket.requesterId,
    name: requester?.name ?? ticket.requesterId,
  };

  addHistory(
    db,
    ticket.id,
    { actor: requesterActor, action: "Tạo ticket", detail: ticket.title },
    ticket.createdAt,
  );
  if (!technician) return;

  const actor: Actor = { type: "human", id: technician.id, name: technician.name };
  const detail = `Giao cho ${technician.name}`;
  addHistory(db, ticket.id, { actor: SYSTEM_ACTOR, action: "Phân công", detail }, at(0.2));
  db.comments.push(
    {
      id: nextId(db, "BL"),
      ticketId: ticket.id,
      author: actor,
      visibility: "public",
      content:
        "Đội IT đã nhận được ticket và đang kiểm tra. Anh/chị vui lòng giữ nguyên màn hình lỗi.",
      createdAt: at(0.3),
    },
    {
      id: nextId(db, "BL"),
      ticketId: ticket.id,
      author: requesterActor,
      visibility: "public",
      content: "Cảm ơn đội IT, tôi vẫn đang gặp tình trạng này và sẽ chờ phản hồi.",
      createdAt: at(0.45),
    },
  );
  if (index % 2 === 0) {
    db.comments.push({
      id: nextId(db, "BL"),
      ticketId: ticket.id,
      author: actor,
      visibility: "internal",
      content: "Đã đối chiếu với các ticket cùng danh mục, chưa thấy ảnh hưởng diện rộng.",
      createdAt: at(0.6),
    });
  }
  const category = categoryKnowledge.find((item) => item.id === ticket.categoryId);
  if (index % 3 === 0) {
    category?.solution.forEach((title, position) => {
      const done = isFinished(ticket.status) || position === 0;
      db.tasks.push({
        id: nextId(db, "CV"),
        ticketId: ticket.id,
        title,
        done,
        createdAt: at(0.35),
      });
    });
  }
  db.worklogs.push({
    id: nextId(db, "WL"),
    ticketId: ticket.id,
    technicianName: technician.name,
    minutes: between(random, 2, 12) * 5,
    note: category?.solution[0] ?? "Kiểm tra ban đầu",
    createdAt: at(0.7),
  });
  if (!ticket.resolvedAt) return;
  const closing = { actor, action: "Đổi trạng thái", detail: "Hoàn tất xử lý ticket" };
  addHistory(db, ticket.id, closing, ticket.resolvedAt);
}

interface SeedRunOptions {
  agent: AgentRecord;
  ticket: TicketRecord | null;
  scenario: RunScenario;
  isWaiting?: boolean;
  startedAt: number;
}

function addRun(db: Database, options: SeedRunOptions): StoredRun {
  const { agent, ticket, scenario, startedAt } = options;
  const plan = planRun(db, agent, ticket, scenario, startedAt);
  const durationMs = plan.steps.reduce((total, step) => total + step.durationMs, 400);
  const finishedStatus: RunStatus = options.isWaiting ? "waiting_approval" : "success";
  const isOpen = ticket !== null && !isFinished(ticket.status);
  const canStayPending = options.isWaiting || (isOpen && agent.executionMode === "copilot");
  const run: StoredRun = {
    id: nextId(db, "RUN"),
    agentId: agent.id,
    agentName: agent.name,
    ticketId: ticket?.id ?? null,
    workflowRunId: null,
    processId: null,
    issueId: null,
    purpose: null,
    trigger: agent.config.trigger,
    isTest: false,
    status: plan.error ? "failed" : finishedStatus,
    input: ticket ? `${ticket.title}\n${ticket.description}` : "Toàn bộ dữ liệu ticket",
    guard: { masked: [], isSuspicious: false },
    output: plan.output,
    proposal: plan.proposal,
    proposalState: plan.proposal && (canStayPending ? "pending" : "applied"),
    startedAt: toIso(startedAt),
    finishedAt: toIso(startedAt + durationMs),
    durationMs,
    confidence: plan.confidence,
    error: plan.error,
    previousErrors: [],
    retryCount: plan.error ? agent.config.retryCount : 0,
    steps: plan.steps,
    plan: null,
  };
  db.runs.push(run);
  return run;
}

function agentTypesFor(ticket: TicketRecord, index: number): AgentType[] {
  const types: AgentType[] = ["intake", "classification"];
  if (index % 2 === 0) types.push("copilot");
  if (index % 3 === 0) types.push("knowledge");
  if (index % 3 === 1 && ticket.technicianId) types.push("routing");
  if (ticket.type === "service_request" && index % 2 === 1) types.push("change");
  if (ticket.status === "closed") types.push("knowledge_generation");
  return types;
}

function addTicketRuns(db: Database, random: Random, ticket: TicketRecord, index: number): void {
  if (ticket.status === "new" || ticket.status === "cancelled") return;
  const runStart = Date.parse(ticket.createdAt) + 20_000;
  agentTypesFor(ticket, index).forEach((type, position) => {
    const agent = db.agents.find((item) => item.type === type);
    if (!agent) return;
    const scenario =
      random() < 0.07 ? pick(random, ["model_timeout", "tool_error"] as const) : "success";
    const isLate = type === "knowledge_generation" && ticket.resolvedAt;
    const startedAt = isLate
      ? Date.parse(ticket.resolvedAt ?? "") + 60_000
      : runStart + position * 5_000;
    const run = addRun(db, { agent, ticket, scenario, startedAt });
    if (run.status !== "success") return;
    ticket.agentId ??= agent.id;
    if (type === "copilot") {
      const analyzedAt = run.finishedAt ?? run.startedAt;
      db.analyses[ticket.id] = { ...buildAnalysis(db, ticket), runId: run.id, analyzedAt };
    }
    addHistory(
      db,
      ticket.id,
      {
        actor: { type: "agent", id: agent.id, name: agent.name },
        action: "Hoàn thành lượt chạy",
        detail: run.output?.summary ?? "",
      },
      run.finishedAt ?? run.startedAt,
    );
  });
}

function addWaitingRuns(db: Database, now: number): void {
  const router = db.agents.find((agent) => agent.type === "routing");
  const unassigned = db.tickets.filter(
    (ticket) => ticket.status === "open" && !ticket.technicianId,
  );
  if (!router) return;
  unassigned.slice(0, 4).forEach((ticket, index) => {
    const startedAt = now - (index + 1) * 9 * 60_000;
    addRun(db, { agent: router, ticket, scenario: "success", isWaiting: true, startedAt });
  });
}

function addAnalyticsRuns(db: Database, now: number): void {
  const analyst = db.agents.find((agent) => agent.type === "analytics");
  if (!analyst) return;
  for (let day = ANALYTICS_RUN_COUNT; day > 0; day -= 1) {
    const scenario = day % 11 === 0 ? "model_timeout" : "success";
    addRun(db, { agent: analyst, ticket: null, scenario, startedAt: now - day * DAY_MS });
  }
}

function addNotifications(db: Database): void {
  const newest = db.tickets.toSorted((left, right) =>
    right.updatedAt.localeCompare(left.updatedAt),
  );
  const waiting = db.runs.filter((run) => run.status === "waiting_approval");
  const fromRuns = waiting.map((run) => ({
    id: nextId(db, "TB"),
    kind: "approval" as const,
    title: `${run.agentName} chờ phê duyệt`,
    message: run.output?.summary ?? "",
    createdAt: run.finishedAt ?? run.startedAt,
    read: false,
    ticketId: run.ticketId,
    runId: run.id,
    workflowId: null,
    recipientId: null,
    isUrgent: false,
  }));
  const fromTickets = newest
    .slice(0, NOTIFICATION_COUNT - fromRuns.length)
    .map((ticket, index) => ({
      id: nextId(db, "TB"),
      kind: "ticket" as const,
      title: `${ticket.id} vừa cập nhật`,
      message: ticket.title,
      createdAt: ticket.updatedAt,
      read: index > 3,
      ticketId: ticket.id,
      runId: null,
      workflowId: null,
      recipientId: null,
      isUrgent: false,
    }));
  db.notifications.push(...fromRuns, ...fromTickets);
}

/** Lets the agents work through a few new tickets, so their results are there from the start. */
function addProcessedTickets(db: Database, now: number): void {
  const fresh = db.tickets.filter((ticket) => ticket.status === "new");
  for (const ticket of fresh.slice(0, PROCESSED_TICKET_COUNT)) {
    startProcess(db, ticket, "ticket_created", Date.parse(ticket.createdAt));
    advanceAutomation(db, now);
  }
}

export function createSeedDatabase(schemaVersion: number, now: number): Database {
  const random = createRandom(20_260);
  const configuredAt = toIso(now - 40 * DAY_MS);
  const db: Database = {
    schemaVersion,
    sequences: {},
    scenario: "normal",
    tickets: [],
    comments: [],
    history: [],
    tasks: [],
    worklogs: [],
    analyses: {},
    agents: agentSeeds.map((definition, index) => ({
      ...definition,
      id: `AG-${String(index + 1).padStart(2, "0")}`,
      status: "active",
      version: 1,
      createdBy: CREATOR,
      createdAt: configuredAt,
      updatedAt: configuredAt,
    })),
    agentVersions: [],
    runs: [],
    workflows: workflowSeeds.map(({ name, description, graph }, index) => ({
      id: `WF-${String(index + 1).padStart(2, "0")}`,
      name,
      description,
      status: "published",
      draft: graph,
      versions: [{ version: 1, publishedAt: configuredAt, publishedBy: CREATOR, graph }],
      updatedAt: configuredAt,
    })),
    workflowRuns: [],
    articles: articleSeeds.map((article) => ({
      ...article,
      status: "published",
      updatedAt: configuredAt,
      sourceTicketId: null,
    })),
    notifications: [],
    technicians: structuredClone(technicians),
    currentTechnicianId: DEFAULT_TECHNICIAN_ID,
    automation: structuredClone(DEFAULT_AUTOMATION_SETTINGS),
    processes: [],
    issues: [],
    jobs: [],
    events: [],
    toolHealth: [],
    feedback: [],
    systems: {},
    licensesLeft: LICENSE_COUNT,
    scenarioUndo: { technicians: [], agentIds: [] },
  };

  db.agentVersions = db.agents.map((agent, index) => ({
    id: `PB-${index + 1}`,
    agentId: agent.id,
    version: 1,
    note: "Phiên bản đầu tiên",
    createdAt: configuredAt,
    createdBy: CREATOR,
    definition: structuredClone(agentSeeds[index]),
  }));

  for (let index = 0; index < TICKET_COUNT; index += 1) {
    db.tickets.push(createTicket(db, random, index, now));
  }
  db.tickets.forEach((ticket, index) => {
    addTicketActivity(db, random, ticket, index);
    addTicketRuns(db, random, ticket, index);
  });
  addWaitingRuns(db, now);
  addAnalyticsRuns(db, now);
  addNotifications(db);
  addProcessedTickets(db, now);
  return db;
}
