import { inspectInput } from "@/automation/inputGuard";
import { isIssueDone } from "@/automation/states";
import { TOOLS } from "@/lib/agentCatalog";
import { ACTIONS } from "@/lib/automationRules";
import {
  getSlaState,
  isFinished,
  TICKET_PRIORITY_LABELS,
  TICKET_TYPE_LABELS,
} from "@/lib/ticketRules";
import type {
  AgentRecord,
  AgentTrigger,
  AgentType,
  RunOutput,
  RunScenario,
  RunStep,
  ToolId,
} from "@/types/agent";
import type { Actor } from "@/types/common";
import type { TicketProposal, TicketRecord } from "@/types/ticket";

import { dependencies } from "../automation/dependencies";
import { type Database, nextId, type RunPlan, type StoredRun } from "../database";
import { findOrThrow, MockApiError } from "../errors";
import { businessUnits, groups } from "../fixtures/people";
import { hashText } from "../random";
import {
  buildAnalysis,
  findArticles,
  findSimilarTickets,
  onlyChanges,
  routeTicket,
  withoutSecrets,
} from "./analysis";
import { recordFeedback, recordSkippedFields } from "./feedback";
import { addHistory, assignTechnician, changeFields, nameOf, notify } from "./ticketChanges";

export const QUEUE_MS = 400;
const LOW_CONFIDENCE = 42;
const MISSING_TOOL_PENALTY = 15;

interface AgentResult {
  output: RunOutput;
  proposal: TicketProposal | null;
  confidence: number;
}

export type StepTemplate = [name: string, tool: ToolId | null];

const SPECIALIST_STEPS: StepTemplate[] = [
  ["Đọc vấn đề và dữ liệu liên quan", null],
  ["Đọc trạng thái hệ thống", "read_system"],
  ["Chẩn đoán và tính độ tin cậy", null],
];

export const STEP_TEMPLATES: Record<AgentType, StepTemplate[]> = {
  intake: [
    ["Đọc tiêu đề, mô tả và tệp đính kèm", null],
    ["Trích xuất VIN, mã đại lý, mã lỗi", null],
    ["Đối chiếu dữ liệu xe", "lookup_newdms"],
    ["Chuẩn hóa dữ liệu ticket", "update_ticket"],
  ],
  classification: [
    ["Đọc nội dung ticket", null],
    ["So khớp với ticket cũ", "search_ticket"],
    ["Chọn loại, danh mục và mức ưu tiên", null],
    ["Ghi kết quả phân loại", "update_ticket"],
  ],
  knowledge: [
    ["Tìm ticket tương tự", "search_ticket"],
    ["Tìm bài hướng dẫn", "search_knowledge"],
    ["Tổng hợp giải pháp", null],
  ],
  routing: [
    ["Chọn nhóm xử lý theo danh mục", null],
    ["Kiểm tra ca trực và tải công việc", "check_schedule"],
    ["Chọn kỹ thuật viên phù hợp", "assign_ticket"],
  ],
  copilot: [
    ["Đọc ticket và hội thoại", null],
    ["Tìm ticket tương tự", "search_ticket"],
    ["Tìm bài hướng dẫn", "search_knowledge"],
    ["Soạn đề xuất và phản hồi", null],
  ],
  change: [
    ["Đọc yêu cầu thay đổi", null],
    ["Đánh giá rủi ro", "search_ticket"],
    ["Soạn phương án khôi phục", null],
    ["Chuẩn bị hồ sơ CAB", "create_change"],
  ],
  knowledge_generation: [
    ["Đọc cách xử lý của ticket", "search_ticket"],
    ["Ẩn thông tin cá nhân", null],
    ["Viết bài hướng dẫn nháp", null],
  ],
  analytics: [
    ["Tổng hợp dữ liệu ticket", "search_ticket"],
    ["Tính tỷ lệ đạt SLA", null],
    ["Tìm nhóm sự cố lặp lại", null],
  ],
  decomposition: [
    ["Đọc toàn bộ nội dung", null],
    ["Tách từng vấn đề", null],
    ["Xác định thứ tự phụ thuộc", null],
  ],
  identity: SPECIALIST_STEPS,
  microsoft365: SPECIALIST_STEPS,
  newdms: SPECIALIST_STEPS,
  sap: SPECIALIST_STEPS,
  infrastructure: SPECIALIST_STEPS,
  application: SPECIALIST_STEPS,
  resolution: [
    ["Gom kết quả các vấn đề", null],
    ["Soạn phản hồi cho người yêu cầu", null],
    ["Ghi cách xử lý", "update_ticket"],
  ],
  verification: [
    ["Đọc lại dữ liệu sau hành động", "read_system"],
    ["Đối chiếu với kết quả cần đạt", null],
  ],
};

/** The issues a ticket holds, or would hold if the decomposition agent read it now. */
function previewIssues(db: Database, ticket: TicketRecord) {
  const stored = db.issues.filter((issue) => issue.ticketId === ticket.id);
  if (stored.length > 0) return stored;
  return dependencies.brain.decompose(`${ticket.title}. ${ticket.description}`);
}

/** Outside the orchestrator a specialist only diagnoses; it never changes the simulated systems. */
function diagnoseOnly(db: Database, ticket: TicketRecord): AgentResult {
  const [issue] = previewIssues(db, ticket);
  const diagnosis = dependencies.brain.diagnose({
    kind: issue?.kind ?? "unknown",
    text: `${ticket.title}. ${ticket.description}`,
    facts: ticket,
    hasKnowledge: true,
    extraEvidence: 0,
  });
  return {
    output: {
      summary: diagnosis.summary,
      findings: [
        { label: "Vấn đề", value: issue?.title ?? "Chưa xác định" },
        {
          label: "Hành động đề xuất",
          value: diagnosis.action ? ACTIONS[diagnosis.action].label : "Cần kỹ thuật viên",
        },
        { label: "Bước tiếp theo", value: diagnosis.nextAction },
      ],
    },
    proposal: null,
    confidence: diagnosis.confidence,
  };
}

type TicketAgentType = Exclude<AgentType, "analytics">;

const TICKET_AGENTS: Record<TicketAgentType, (db: Database, ticket: TicketRecord) => AgentResult> =
  {
    intake: (_db, ticket) => {
      const extracted = dependencies.brain.extract(ticket);
      const found = Object.values(extracted).filter(Boolean).length;
      return {
        output: {
          summary:
            found > 0
              ? `Trích xuất được ${found} trường dữ liệu.`
              : "Nội dung không có mã cần trích xuất.",
          findings: [
            { label: "Số VIN", value: extracted.vin || "Không có" },
            { label: "Mã đại lý", value: extracted.dealerCode || "Không có" },
            { label: "Mã lỗi", value: extracted.errorCode || "Không có" },
          ],
        },
        proposal: onlyChanges(ticket, extracted),
        confidence: 88 + (hashText(ticket.id) % 10),
      };
    },
    classification: (_db, ticket) => {
      const { category, confidence, proposal } = dependencies.brain.classify(ticket);
      return {
        output: {
          summary: `Phân loại vào ${category.name}, mục ${proposal.subcategory}.`,
          findings: [
            { label: "Loại yêu cầu", value: TICKET_TYPE_LABELS[proposal.type] },
            { label: "P&L", value: nameOf(businessUnits, proposal.businessUnitId) },
            { label: "Danh mục", value: `${category.name} / ${proposal.subcategory}` },
            {
              label: "Mức ưu tiên",
              value: `${proposal.priority} ${TICKET_PRIORITY_LABELS[proposal.priority]}`,
            },
          ],
        },
        proposal: onlyChanges(ticket, proposal),
        confidence,
      };
    },
    knowledge: (db, ticket) => {
      const { category, confidence } = dependencies.brain.classify(ticket);
      const similar = findSimilarTickets(db, ticket, category.id);
      const articles = findArticles(db, category.id, ticket.title);
      return {
        output: {
          summary: `Tìm thấy ${similar.length} ticket tương tự và ${articles.length} bài hướng dẫn.`,
          findings: [
            ...similar.map((item) => ({ label: item.id, value: item.title })),
            ...articles.map((item) => ({ label: item.id, value: item.title })),
            { label: "Giải pháp", value: category.solution[0] },
          ],
        },
        proposal: null,
        confidence,
      };
    },
    routing: (db, ticket) => {
      const { groupId, technician } = routeTicket(db, ticket);
      return {
        output: {
          summary: technician
            ? `Đề xuất giao cho ${technician.name}.`
            : "Không còn kỹ thuật viên trong ca dưới trần tải, chỉ đề xuất nhóm.",
          findings: [
            { label: "Nhóm xử lý", value: nameOf(groups, groupId) },
            {
              label: "Kỹ thuật viên",
              value: technician ? `${technician.name} (${technician.level})` : "Chưa có",
            },
            {
              label: "Tải hiện tại",
              value: technician
                ? `${technician.openTickets}/${technician.maxOpenTickets} ticket`
                : "Đã đầy",
            },
          ],
        },
        proposal: onlyChanges(ticket, { groupId, technicianId: technician?.id }),
        confidence: technician ? 84 + (hashText(ticket.id) % 12) : 55,
      };
    },
    copilot: (db, ticket) => {
      const analysis = buildAnalysis(db, ticket);
      return {
        output: {
          summary: analysis.summary,
          findings: [
            { label: "Nguyên nhân có thể", value: analysis.causes[0] },
            { label: "Bước đầu tiên", value: analysis.solution[0] },
            { label: "Ticket tương tự", value: String(analysis.similarTickets.length) },
          ],
        },
        proposal: analysis.proposal,
        confidence: analysis.confidence,
      };
    },
    change: (_db, ticket) => {
      const isHighRisk = ticket.priority === "P1" || ticket.priority === "P2";
      return {
        output: {
          summary: `Rủi ro ${isHighRisk ? "cao" : "thấp"}, ${isHighRisk ? "nên triển khai ngoài giờ" : "có thể triển khai trong tuần"}.`,
          findings: [
            { label: "Mức rủi ro", value: isHighRisk ? "Cao" : "Thấp" },
            { label: "Khung giờ đề xuất", value: isHighRisk ? "Thứ Bảy, 21:00" : "Thứ Năm, 18:00" },
            {
              label: "Phương án khôi phục",
              value: "Khôi phục cấu hình đã sao lưu trước triển khai",
            },
          ],
        },
        proposal: null,
        confidence: 78 + (hashText(ticket.id) % 15),
      };
    },
    knowledge_generation: (_db, ticket) => ({
      output: {
        summary: `Đã soạn bài nháp từ cách xử lý của ${ticket.id}.`,
        findings: [
          { label: "Tên bài", value: `Cách xử lý: ${ticket.title}` },
          { label: "Nguồn", value: ticket.resolution || "Ticket chưa có cách xử lý" },
        ],
      },
      proposal: null,
      confidence: ticket.resolution ? 86 : 48,
    }),
    decomposition: (db, ticket) => {
      const issues = previewIssues(db, ticket);
      return {
        output: {
          summary: `Nhận ra ${issues.length} vấn đề trong ticket.`,
          findings: issues.map((issue, index) => ({
            label: `Vấn đề ${index + 1}`,
            value: issue.title,
          })),
        },
        proposal: null,
        confidence: issues.length > 0 ? 92 : 35,
      };
    },
    identity: diagnoseOnly,
    microsoft365: diagnoseOnly,
    newdms: diagnoseOnly,
    sap: diagnoseOnly,
    infrastructure: diagnoseOnly,
    application: diagnoseOnly,
    resolution: (db, ticket) => {
      const issues = db.issues.filter((issue) => issue.ticketId === ticket.id);
      const done = issues.filter((issue) => isIssueDone(issue.status));
      return {
        output: {
          summary: `Đã giải quyết ${done.length}/${issues.length} vấn đề.`,
          findings: done.map((issue) => ({
            label: issue.title,
            value: inspectInput(issue.resolution).text,
          })),
        },
        proposal: null,
        confidence: 90,
      };
    },
    verification: (db, ticket) => {
      const acted = db.issues.flatMap((issue) => {
        const last = issue.ticketId === ticket.id ? issue.actions.at(-1) : undefined;
        return last ? [{ action: last.action, subject: issue.subject, title: issue.title }] : [];
      });
      const checks = acted.map((call) => ({ ...call, ...dependencies.tools.read(db, call) }));
      return {
        output: {
          summary:
            checks.length > 0
              ? `${checks.filter((check) => check.isHealthy).length}/${checks.length} vấn đề đạt kết quả cần có.`
              : "Chưa có hành động nào để xác minh.",
          findings: checks.map((check) => ({ label: check.title, value: check.detail })),
        },
        proposal: null,
        confidence: 95,
      };
    },
  };

function analyzeOperations(db: Database, now: number): AgentResult {
  const finished = db.tickets.filter((ticket) => isFinished(ticket.status));
  const onTime = finished.filter((ticket) => getSlaState(ticket, now) === "met").length;
  const counts = new Map<string, number>();
  for (const { title } of db.tickets) counts.set(title, (counts.get(title) ?? 0) + 1);
  const [[title, repeatedCount]] = [...counts].toSorted((left, right) => right[1] - left[1]);
  const repeatedTitle = inspectInput(title).text;
  return {
    output: {
      summary: `Sự cố lặp lại nhiều nhất: ${repeatedTitle} (${repeatedCount} ticket).`,
      findings: [
        { label: "Tổng ticket", value: String(db.tickets.length) },
        {
          label: "Tỷ lệ đạt SLA",
          value: finished.length ? `${Math.round((onTime / finished.length) * 100)}%` : "Chưa có",
        },
        { label: "Sự cố lặp lại", value: `${repeatedTitle} (${repeatedCount})` },
      ],
    },
    proposal: null,
    confidence: 92,
  };
}

const FAILURE_MESSAGES: Partial<Record<RunScenario, string>> = {
  model_timeout: "Model không phản hồi trong thời gian cho phép.",
  tool_error: "Công cụ trả về lỗi 503. Dịch vụ phía sau tạm thời không khả dụng.",
};

export function planRun(
  db: Database,
  agent: AgentRecord,
  ticket: TicketRecord | null,
  scenario: RunScenario,
  now: number,
): RunPlan {
  if (!ticket && agent.type !== "analytics") {
    throw new MockApiError(422, "TICKET_REQUIRED", "Agent này cần một ticket để chạy.");
  }
  const result =
    agent.type === "analytics" || !ticket
      ? analyzeOperations(db, now)
      : TICKET_AGENTS[agent.type](db, withoutSecrets(ticket));
  const failure = FAILURE_MESSAGES[scenario];
  const templates = STEP_TEMPLATES[agent.type];
  const failedIndex = failure ? Math.max(1, templates.length - 2) : -1;

  const steps = templates.map(([name, tool], index): RunStep => {
    const durationMs = 350 + (hashText(`${ticket?.id}${name}`) % 350);
    const isBlocked = tool !== null && !agent.config.allowedTools.includes(tool);
    if (failure && index > failedIndex) {
      return {
        name,
        tool,
        status: "skipped",
        durationMs: 0,
        detail: "Không chạy vì bước trước lỗi",
      };
    }
    if (index === failedIndex) {
      return { name, tool, status: "failed", durationMs, detail: failure ?? "" };
    }
    if (isBlocked) {
      const detail = `Bỏ qua: chưa cấp quyền công cụ ${TOOLS[tool].label}`;
      return { name, tool, status: "skipped", durationMs: 0, detail };
    }
    return {
      name,
      tool,
      status: "success",
      durationMs,
      detail: index === templates.length - 1 ? result.output.summary : "Hoàn thành",
    };
  });

  if (failure) return { steps, output: null, proposal: null, confidence: null, error: failure };
  const blockedCount = steps.filter((step) => step.status === "skipped").length;
  const confidence = Math.max(20, result.confidence - blockedCount * MISSING_TOOL_PENALTY);
  return {
    steps,
    output: result.output,
    proposal: result.proposal && Object.keys(result.proposal).length > 0 ? result.proposal : null,
    confidence: scenario === "low_confidence" ? Math.min(confidence, LOW_CONFIDENCE) : confidence,
    error: null,
  };
}

export function assertCanRun(agent: AgentRecord): void {
  if (agent.status === "active") return;
  throw new MockApiError(
    409,
    "AGENT_NOT_ACTIVE",
    `${agent.name} không ở trạng thái hoạt động nên không nhận lượt chạy mới.`,
  );
}

interface StartRunOptions {
  agent: AgentRecord;
  ticket: TicketRecord | null;
  scenario?: RunScenario;
  trigger?: AgentTrigger;
  workflowRunId?: string | null;
  isTest?: boolean;
  at: number;
}

function readInput(ticket: TicketRecord | null): Pick<StoredRun, "input" | "guard"> {
  const { text: input, guard } = inspectInput(
    ticket ? `${ticket.title}\n${ticket.description}` : "Toàn bộ dữ liệu ticket",
  );
  return { input, guard };
}

export function startRun(db: Database, options: StartRunOptions): StoredRun {
  const { agent, ticket, at } = options;
  const isTest = options.isTest ?? false;
  // A test run only previews the result, so drafts and paused agents may be tested too.
  if (!isTest) assertCanRun(agent);
  const run: StoredRun = {
    id: nextId(db, "RUN"),
    agentId: agent.id,
    agentName: agent.name,
    ticketId: ticket?.id ?? null,
    workflowRunId: options.workflowRunId ?? null,
    processId: null,
    issueId: null,
    purpose: null,
    trigger: options.trigger ?? "manual",
    isTest,
    status: "queued",
    ...readInput(ticket),
    output: null,
    proposal: null,
    proposalState: null,
    startedAt: new Date(at).toISOString(),
    finishedAt: null,
    durationMs: null,
    confidence: null,
    error: null,
    previousErrors: [],
    retryCount: 0,
    steps: [],
    plan: planRun(db, agent, ticket, options.scenario ?? "success", at),
  };
  revealSteps(run, at);
  db.runs.push(run);
  return run;
}

/** Shows the steps that would have finished by `now`; returns when the whole plan ends. */
export function revealSteps(run: StoredRun, now: number): number {
  const plan = run.plan;
  let cursor = Date.parse(run.startedAt) + QUEUE_MS;
  run.status = now < cursor ? "queued" : "running";
  run.steps = (plan?.steps ?? []).map((step) => {
    const start = cursor;
    cursor += step.durationMs;
    if (now >= cursor && now > start) return step;
    const status = now >= start ? "running" : "queued";
    return { ...step, status, detail: "" };
  });
  return cursor;
}

function agentActor(run: StoredRun): Actor {
  return { type: "agent", id: run.agentId, name: run.agentName };
}

/** Writes a proposal to the ticket on behalf of whoever approved it. */
export function applyProposal(
  db: Database,
  run: StoredRun,
  actor: Actor,
  at: string,
  proposal: TicketProposal = run.proposal ?? {},
): void {
  if (!run.ticketId) return;
  const ticket = findOrThrow(db.tickets, run.ticketId, "ticket");
  if (isFinished(ticket.status)) {
    throw new MockApiError(
      409,
      "TICKET_FINISHED",
      "Ticket đã kết thúc, không thể áp dụng đề xuất.",
    );
  }
  run.proposalState = "applied";
  const { technicianId, groupId, ...fields } = proposal;
  const context = { actor, at, reason: `Theo đề xuất từ ${run.agentName} (${run.id})` };
  changeFields(db, ticket, fields, context);
  if (technicianId) assignTechnician(db, ticket, technicianId, context);
  else if (groupId) changeFields(db, ticket, { groupId }, context);
  if (actor.type === "human") recordSkippedFields(db, run, ticket, { actorName: actor.name, at });
}

function createArticleDraft(db: Database, ticket: TicketRecord, at: string): void {
  const hasDraft = db.articles.some((article) => article.sourceTicketId === ticket.id);
  if (hasDraft) return;
  db.articles.push({
    id: nextId(db, "KB"),
    title: `Cách xử lý: ${ticket.title}`,
    categoryId: ticket.categoryId,
    audience: "internal",
    status: "draft",
    // Only the title and resolution are copied: the description can carry names, VINs and dealer codes.
    content: `Áp dụng khi: ${ticket.title.toLowerCase()}.\n\nCách xử lý:\n${ticket.resolution}`,
    updatedAt: at,
    sourceTicketId: ticket.id,
  });
}

function recordTicketResult(db: Database, run: StoredRun, agent: AgentRecord, at: string): void {
  const ticket = db.tickets.find((item) => item.id === run.ticketId);
  if (!ticket) return;
  ticket.agentId ??= agent.id;
  if (agent.type === "copilot") {
    db.analyses[ticket.id] = {
      ...buildAnalysis(db, ticket),
      confidence: run.confidence ?? 0,
      runId: run.id,
      analyzedAt: at,
    };
  }
  if (agent.type === "knowledge_generation" && ticket.resolution) {
    createArticleDraft(db, withoutSecrets(ticket), at);
  }
  addHistory(
    db,
    ticket.id,
    { actor: agentActor(run), action: "Hoàn thành lượt chạy", detail: run.output?.summary ?? "" },
    at,
  );
}

function requiredTool(field: string): ToolId {
  return field === "groupId" || field === "technicianId" ? "assign_ticket" : "update_ticket";
}

/** Decides what an autonomous agent may write by itself; the rest stays a pending suggestion. */
function settleAutonomous(db: Database, run: StoredRun, agent: AgentRecord, at: string): void {
  const ticket = db.tickets.find((item) => item.id === run.ticketId);
  if (!ticket || !run.proposal) return;
  const { isSuspicious } = run.guard;
  const isConfident = (run.confidence ?? 0) >= agent.config.confidenceThreshold;
  if (!isSuspicious && !isConfident && agent.config.fallbackAction === "stop") {
    run.proposalState = "rejected";
    return;
  }
  const canWriteAll = Object.keys(run.proposal).every((field) =>
    agent.config.allowedTools.includes(requiredTool(field)),
  );
  if (!isSuspicious && isConfident && canWriteAll && !isFinished(ticket.status)) {
    const writable = Object.entries(run.proposal).filter(
      ([field]) => !ticket.manualFields.includes(field as keyof TicketProposal),
    );
    applyProposal(db, run, agentActor(run), at, Object.fromEntries(writable) as TicketProposal);
    return;
  }
  run.proposalState = "pending";
  if (!isSuspicious && agent.config.fallbackAction !== "assign_human") return;
  notify(
    db,
    {
      kind: "agent",
      title: `${agent.name} cần người kiểm tra`,
      message: isSuspicious
        ? `Nội dung ${ticket.id} có dấu hiệu điều khiển Agent nên đề xuất chưa được áp dụng.`
        : `Đề xuất cho ${ticket.id} chưa đủ điều kiện tự áp dụng.`,
      ticketId: ticket.id,
      runId: run.id,
    },
    at,
  );
}

function finishRun(db: Database, run: StoredRun, finishedAt: number): void {
  const plan = run.plan;
  if (!plan) return;
  const at = new Date(finishedAt).toISOString();
  run.steps = plan.steps;
  run.output = plan.output;
  run.proposal = plan.proposal;
  run.confidence = plan.confidence;
  run.error = plan.error;
  run.finishedAt = at;
  run.durationMs = finishedAt - Date.parse(run.startedAt);
  run.plan = null;

  const agent = findOrThrow(db.agents, run.agentId, "agent");
  if (run.error) {
    run.status = "failed";
    if (run.isTest) return;
    notify(
      db,
      {
        kind: "agent",
        title: `${agent.name} chạy lỗi`,
        message: run.error,
        ticketId: run.ticketId,
        runId: run.id,
      },
      at,
    );
    if (!run.ticketId) return;
    const detail = `${run.id}: ${run.error}`;
    addHistory(db, run.ticketId, { actor: agentActor(run), action: "Chạy lỗi", detail }, at);
    return;
  }
  if (run.isTest) {
    run.status = "success";
    return;
  }

  const needsApproval =
    agent.executionMode === "human_in_the_loop" || agent.config.approvalRequired;
  if (needsApproval) {
    run.status = "waiting_approval";
    run.proposalState = run.proposal ? "pending" : null;
    notify(
      db,
      {
        kind: "approval",
        title: `${agent.name} chờ phê duyệt`,
        message: run.output?.summary ?? "",
        ticketId: run.ticketId,
        runId: run.id,
      },
      at,
    );
    return;
  }

  run.status = "success";
  recordTicketResult(db, run, agent, at);
  if (agent.executionMode === "autonomous") settleAutonomous(db, run, agent, at);
  else run.proposalState = run.proposal ? "pending" : null;
}

export function decideRun(
  db: Database,
  run: StoredRun,
  decision: { approved: boolean; reason: string },
  actor: Actor,
  at: string,
): void {
  if (run.status !== "waiting_approval") {
    throw new MockApiError(409, "NOT_WAITING", "Lượt chạy này không còn chờ phê duyệt.");
  }
  const agent = findOrThrow(db.agents, run.agentId, "agent");
  if (decision.approved) {
    if (run.proposal) applyProposal(db, run, actor, at);
    run.status = "success";
    run.finishedAt = at;
    recordTicketResult(db, run, agent, at);
    return;
  }
  run.status = "cancelled";
  run.finishedAt = at;
  run.proposalState = run.proposal ? "rejected" : null;
  run.error = `Bị từ chối: ${decision.reason}`;
  if (!run.ticketId) return;
  const feedback = {
    agentId: run.agentId,
    ticketId: run.ticketId,
    field: "Toàn bộ đề xuất",
    predicted: run.output?.summary ?? "",
    corrected: `Từ chối: ${decision.reason}`,
    actorName: actor.name,
  };
  recordFeedback(db, feedback, at);
  const detail = `${run.agentName} (${run.id})\nLý do: ${decision.reason}`;
  addHistory(db, run.ticketId, { actor, action: "Từ chối đề xuất từ Agent", detail }, at);
}

/** Runs the same record again, so its earlier errors stay next to the final result. */
export function retryRun(db: Database, run: StoredRun, now: number): void {
  if (run.status !== "failed") {
    throw new MockApiError(409, "NOT_FAILED", "Chỉ chạy lại được lượt chạy bị lỗi.");
  }
  const agent = findOrThrow(db.agents, run.agentId, "agent");
  if (!run.isTest) assertCanRun(agent);
  const ticket = run.ticketId ? findOrThrow(db.tickets, run.ticketId, "ticket") : null;
  if (run.error) run.previousErrors.push(run.error);
  run.retryCount += 1;
  run.error = null;
  run.finishedAt = null;
  run.durationMs = null;
  run.startedAt = new Date(now).toISOString();
  // The ticket may have been edited since, so its text is checked again.
  Object.assign(run, readInput(ticket));
  run.plan = planRun(db, agent, ticket, "success", now);
  revealSteps(run, now);
}

/** Moves every live run forward to `now`. Returns true when at least one of them finished. */
export function advanceRuns(db: Database, now: number): boolean {
  let hasFinished = false;
  for (const run of db.runs) {
    // Runs of a ticket process move with the orchestrator, which decides what comes next.
    if (!run.plan || run.processId) continue;
    const endsAt = revealSteps(run, now);
    if (now < endsAt) continue;
    finishRun(db, run, endsAt);
    hasFinished = true;
  }
  return hasFinished;
}
