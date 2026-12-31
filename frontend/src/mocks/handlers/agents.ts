import { DEFAULT_AGENT_CONFIG, isRunLive } from "@/lib/agentCatalog";
import { normalizeText } from "@/lib/format";
import type {
  Agent,
  AgentDefinition,
  AgentOverview,
  AgentRecord,
  AgentSortKey,
  AgentStatus,
  RunScenario,
} from "@/types/agent";
import type { TicketProposal } from "@/types/ticket";

import { rerunIssue, stopRun } from "../automation/commands";
import { type Database, nextId, type StoredRun } from "../database";
import { applyProposal, decideRun, retryRun, startRun } from "../engine/agentRuns";
import { currentActor } from "../engine/ticketChanges";
import { findOrThrow, MockApiError } from "../errors";
import { type MockRequest, type MockRoute, paginate, readBody, requireText } from "../router";
import { summarizeRuns, toAgent, toRun, toTicket } from "../serializers";

function getAgent({ db, params }: MockRequest): AgentRecord {
  return findOrThrow(db.agents, params.id, "agent");
}

const SORT_VALUES: Record<AgentSortKey, (agent: Agent) => string | number> = {
  name: (agent) => agent.name,
  updatedAt: (agent) => agent.updatedAt,
  totalRuns: (agent) => agent.stats.totalRuns,
  successRate: (agent) => agent.stats.successRate ?? -1,
};

function listAgents({ db, query }: MockRequest) {
  const needle = normalizeText(query.get("q") ?? "");
  const sortKey = (query.get("sort") ?? "name") as AgentSortKey;
  const direction = query.get("order") === "desc" ? -1 : 1;
  const status = query.get("status");
  const matches = db.agents
    .filter((agent) => (status ? agent.status === status : agent.status !== "archived"))
    .filter((agent) => !query.get("type") || agent.type === query.get("type"))
    .filter(
      (agent) => !query.get("executionMode") || agent.executionMode === query.get("executionMode"),
    )
    .filter((agent) =>
      normalizeText(`${agent.id} ${agent.name} ${agent.description}`).includes(needle),
    )
    .map((agent) => toAgent(db, agent))
    .toSorted((left, right) => {
      const [first, second] = [SORT_VALUES[sortKey](left), SORT_VALUES[sortKey](right)];
      return String(first).localeCompare(String(second), "vi", { numeric: true }) * direction;
    });
  return paginate(matches, query);
}

export function summarizeAgents(db: Database): AgentOverview {
  const countByStatus = (status: AgentStatus) =>
    db.agents.filter((agent) => agent.status === status).length;
  const { lastRunAt: _lastRunAt, ...stats } = summarizeRuns(db.runs.filter((run) => !run.isTest));
  return {
    ...stats,
    total: db.agents.filter((agent) => agent.status !== "archived").length,
    active: countByStatus("active"),
    paused: countByStatus("paused"),
    draft: countByStatus("draft"),
  };
}

function assertJson(value: string, field: string, label: string): void {
  try {
    JSON.parse(value);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    const message = `${label} chưa phải JSON hợp lệ.`;
    throw new MockApiError(422, "VALIDATION_ERROR", message, { [field]: message });
  }
}

function pickDefinition(source: AgentDefinition): AgentDefinition {
  const { name, description, type, responsibilities, executionMode, config } = source;
  return structuredClone({ name, description, type, responsibilities, executionMode, config });
}

function readDefinition(body: Partial<AgentDefinition>, base: AgentDefinition): AgentDefinition {
  const definition = {
    ...pickDefinition(base),
    ...Object.fromEntries(
      Object.entries(body).filter(([key]) =>
        ["name", "description", "type", "responsibilities", "executionMode"].includes(key),
      ),
    ),
    config: { ...base.config, ...body.config },
  };
  requireText(definition.name, "name", "Nhập tên Agent.");
  requireText(definition.description, "description", "Nhập mô tả Agent.");
  assertJson(definition.config.inputSchema, "inputSchema", "Cấu trúc đầu vào");
  assertJson(definition.config.outputSchema, "outputSchema", "Cấu trúc đầu ra");
  const { confidenceThreshold, reviewThreshold, maxConcurrentRuns } = definition.config;
  if (!(confidenceThreshold >= 0 && confidenceThreshold <= 100)) {
    throw new MockApiError(422, "VALIDATION_ERROR", "Ngưỡng tin cậy phải từ 0 đến 100.");
  }
  if (!(reviewThreshold >= 0 && reviewThreshold <= confidenceThreshold)) {
    const message = "Ngưỡng cần người duyệt không được cao hơn ngưỡng tự thực hiện.";
    throw new MockApiError(422, "VALIDATION_ERROR", message, { reviewThreshold: message });
  }
  if (!(maxConcurrentRuns >= 1)) {
    const message = "Số lượt chạy đồng thời phải từ 1.";
    throw new MockApiError(422, "VALIDATION_ERROR", message, { maxConcurrentRuns: message });
  }
  return definition;
}

function saveVersion(db: Database, agent: AgentRecord, note: string, at: string): void {
  db.agentVersions.push({
    id: nextId(db, "PB"),
    agentId: agent.id,
    version: agent.version,
    note,
    createdAt: at,
    createdBy: currentActor(db).name,
    definition: pickDefinition(agent),
  });
}

function insertAgent(request: MockRequest, definition: AgentDefinition, note: string) {
  const { db, at } = request;
  const agent: AgentRecord = {
    ...definition,
    id: nextId(db, "AG"),
    status: "draft",
    version: 1,
    createdBy: currentActor(db).name,
    createdAt: at,
    updatedAt: at,
  };
  db.agents.push(agent);
  saveVersion(db, agent, note, at);
  return toAgent(db, agent);
}

function createAgent(request: MockRequest) {
  const definition = readDefinition(readBody<AgentDefinition>(request.body), {
    name: "",
    description: "",
    type: "classification",
    responsibilities: [],
    executionMode: "copilot",
    config: DEFAULT_AGENT_CONFIG,
  });
  return insertAgent(request, definition, "Tạo mới");
}

function applyDefinition(
  request: MockRequest,
  agent: AgentRecord,
  { definition, note }: { definition: AgentDefinition; note: string },
) {
  const { db, at } = request;
  Object.assign(agent, definition);
  agent.version += 1;
  agent.updatedAt = at;
  saveVersion(db, agent, note, at);
  return toAgent(db, agent);
}

function updateAgent(request: MockRequest) {
  const agent = getAgent(request);
  const body = readBody<AgentDefinition & { note: string }>(request.body);
  const definition = readDefinition(body, agent);
  if (JSON.stringify(definition) === JSON.stringify(pickDefinition(agent))) {
    return toAgent(request.db, agent);
  }
  const note = body.note?.trim() || "Cập nhật cấu hình";
  return applyDefinition(request, agent, { definition, note });
}

function restoreVersion(request: MockRequest) {
  const { db, params } = request;
  const agent = getAgent(request);
  const version = db.agentVersions.find(
    (item) => item.agentId === agent.id && item.version === Number(params.version),
  );
  if (!version) throw new MockApiError(404, "NOT_FOUND", "Không tìm thấy phiên bản này.");
  const note = `Khôi phục từ phiên bản ${version.version}`;
  return applyDefinition(request, agent, { definition: pickDefinition(version.definition), note });
}

function setStatus(status: AgentStatus) {
  return (request: MockRequest) => {
    const agent = getAgent(request);
    agent.status = status;
    agent.updatedAt = request.at;
    return toAgent(request.db, agent);
  };
}

function removeAgent(request: MockRequest) {
  const { db } = request;
  const agent = getAgent(request);
  const hasLiveRun = db.runs.some((run) => run.agentId === agent.id && isRunLive(run.status));
  if (hasLiveRun) {
    throw new MockApiError(409, "AGENT_BUSY", "Agent đang chạy. Chờ lượt chạy kết thúc rồi xóa.");
  }
  // Past runs carry the agent's name, so the execution history stays readable afterwards.
  db.agents = db.agents.filter((item) => item.id !== agent.id);
  db.agentVersions = db.agentVersions.filter((item) => item.agentId !== agent.id);
  for (const ticket of db.tickets) {
    if (ticket.agentId === agent.id) ticket.agentId = null;
  }
  return { id: agent.id };
}

function runAgent(isTest: boolean) {
  return (request: MockRequest) => {
    const { db, now } = request;
    const body = readBody<{ ticketId: string; scenario: RunScenario }>(request.body);
    const ticket = body.ticketId ? findOrThrow(db.tickets, body.ticketId, "ticket") : null;
    const agent = getAgent(request);
    return toRun(startRun(db, { agent, ticket, scenario: body.scenario, isTest, at: now }));
  };
}

function byNewestStart(left: StoredRun, right: StoredRun): number {
  return right.startedAt.localeCompare(left.startedAt);
}

function listRuns(db: Database, query: URLSearchParams) {
  const matches = db.runs
    .filter((run) => !query.get("agentId") || run.agentId === query.get("agentId"))
    .filter((run) => !query.get("ticketId") || run.ticketId === query.get("ticketId"))
    .filter((run) => !query.get("status") || run.status === query.get("status"))
    .toSorted(byNewestStart);
  const page = paginate(matches, query);
  return { ...page, items: page.items.map(toRun) };
}

function getRun({ db, params }: MockRequest): StoredRun {
  return findOrThrow(db.runs, params.id, "lượt chạy");
}

function runAction(action: (request: MockRequest, run: StoredRun) => void) {
  return (request: MockRequest) => {
    const run = getRun(request);
    action(request, run);
    return toRun(run);
  };
}

const applyRun = runAction(({ db, at, body }, run) => {
  if (!run.proposal || run.proposalState !== "pending" || run.status !== "success") {
    throw new MockApiError(409, "NOTHING_TO_APPLY", "Đề xuất này đã được xử lý.");
  }
  const { fields } = readBody<{ fields: (keyof TicketProposal)[] }>(body);
  const selected = Object.entries(run.proposal).filter(
    ([field]) => !fields || fields.includes(field as keyof TicketProposal),
  );
  applyProposal(db, run, currentActor(db), at, Object.fromEntries(selected) as TicketProposal);
});

const cancelRun = runAction(({ db, at, now }, run) => {
  if (run.processId) {
    stopRun(db, run, now);
    return;
  }
  if (!isRunLive(run.status)) {
    throw new MockApiError(409, "NOT_RUNNING", "Lượt chạy đã kết thúc.");
  }
  run.status = "cancelled";
  run.plan = null;
  run.finishedAt = at;
  run.error = "Người dùng đã dừng lượt chạy.";
  run.steps = run.steps.map((step) =>
    step.status === "success" ? step : { ...step, status: "skipped", detail: "Đã dừng" },
  );
});

function decide(approved: boolean) {
  return runAction(({ db, at, body }, run) => {
    const { reason } = readBody<{ reason: string }>(body);
    const checkedReason = approved
      ? ""
      : requireText(reason, "reason", "Nhập lý do từ chối để Agent và đồng nghiệp nắm được.");
    decideRun(db, run, { approved, reason: checkedReason }, currentActor(db), at);
  });
}

export const agentRoutes: MockRoute[] = [
  { method: "GET", path: "/agents", handler: listAgents },
  { method: "GET", path: "/agents/overview", handler: ({ db }) => summarizeAgents(db) },
  { method: "POST", path: "/agents", handler: createAgent },
  {
    method: "GET",
    path: "/agents/:id",
    handler: (request) => toAgent(request.db, getAgent(request)),
  },
  { method: "PATCH", path: "/agents/:id", handler: updateAgent },
  { method: "DELETE", path: "/agents/:id", handler: removeAgent },
  { method: "POST", path: "/agents/:id/activate", handler: setStatus("active") },
  { method: "POST", path: "/agents/:id/pause", handler: setStatus("paused") },
  { method: "POST", path: "/agents/:id/archive", handler: setStatus("archived") },
  {
    method: "POST",
    path: "/agents/:id/duplicate",
    handler: (request) => {
      const source = getAgent(request);
      const definition = { ...pickDefinition(source), name: `${source.name} (bản sao)` };
      return insertAgent(request, definition, `Nhân bản từ ${source.id}`);
    },
  },
  { method: "POST", path: "/agents/:id/test", handler: runAgent(true) },
  { method: "POST", path: "/agents/:id/run", handler: runAgent(false) },
  {
    method: "GET",
    path: "/agents/:id/runs",
    handler: ({ db, query, params }) => {
      const scoped = new URLSearchParams(query);
      scoped.set("agentId", params.id);
      return listRuns(db, scoped);
    },
  },
  {
    method: "GET",
    path: "/agents/:id/tickets",
    handler: ({ db, params, query, now }) => {
      const handledIds = new Set(
        db.runs
          .filter((run) => run.agentId === params.id && run.status === "success" && !run.isTest)
          .map((run) => run.ticketId),
      );
      const tickets = db.tickets
        .filter((ticket) => handledIds.has(ticket.id))
        .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt));
      const page = paginate(tickets, query);
      return { ...page, items: page.items.map((ticket) => toTicket(db, ticket, now)) };
    },
  },
  {
    method: "GET",
    path: "/agents/:id/versions",
    handler: ({ db, params }) =>
      db.agentVersions
        .filter((version) => version.agentId === params.id)
        .toSorted((left, right) => right.version - left.version),
  },
  {
    method: "GET",
    path: "/agents/:id/feedback",
    handler: (request) => {
      const { id } = getAgent(request);
      return request.db.feedback.filter((item) => item.agentId === id).toReversed();
    },
  },
  { method: "POST", path: "/agents/:id/versions/:version/restore", handler: restoreVersion },
  { method: "GET", path: "/runs", handler: ({ db, query }) => listRuns(db, query) },
  { method: "GET", path: "/runs/:id", handler: (request) => toRun(getRun(request)) },
  {
    method: "POST",
    path: "/runs/:id/retry",
    handler: runAction(({ db, now }, run) => {
      // A run of a ticket process retries the whole issue, so the steps after it run as well.
      if (run.issueId) rerunIssue(db, run.issueId, now);
      else retryRun(db, run, now);
    }),
  },
  { method: "POST", path: "/runs/:id/cancel", handler: cancelRun },
  { method: "POST", path: "/runs/:id/apply", handler: applyRun },
  { method: "POST", path: "/runs/:id/approve", handler: decide(true) },
  { method: "POST", path: "/runs/:id/reject", handler: decide(false) },
];
