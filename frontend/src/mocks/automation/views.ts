import { findOpenBreaker } from "@/automation/circuitBreaker";
import { isIssueDone, isWithPeople } from "@/automation/states";
import { ESCALATION_LABELS, isAiLive } from "@/lib/automationRules";
import { isFinished } from "@/lib/ticketRules";
import type { StepStatus } from "@/types/agent";
import type {
  TicketAutomation,
  AutomationActivity,
  AutomationMetrics,
  Handoff,
  HandoffStatus,
  JobPurpose,
  LiveRun,
  ProcessStage,
  StageKey,
  TicketAiSummary,
  TicketIssue,
} from "@/types/automation";
import type { AiFilter, TicketRecord } from "@/types/ticket";

import type { Database, StoredIssue, StoredProcess, StoredRun } from "../database";
import { categoryKnowledge } from "../fixtures/catalog";
import { groups } from "../fixtures/people";
import { guardOf } from "./issueFactory";
import { rankQueue } from "./orchestrator";
import { findProcess, issuesOf, liveRuns, ticketOf } from "./processStore";

function toRef(items: { id: string; name: string }[], id: string | null) {
  const item = items.find((candidate) => candidate.id === id);
  return item ? { id: item.id, name: item.name } : null;
}

function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return Math.round(values.reduce((total, value) => total + value, 0) / values.length);
}

export function toIssue(db: Database, issue: StoredIssue): TicketIssue {
  const {
    processId: _processId,
    subject: _subject,
    questionCount: _questionCount,
    runBudget: _runBudget,
    hasDeepSearch: _hasDeepSearch,
    isHandoffSent: _isHandoffSent,
    ...visible
  } = issue;
  return {
    ...visible,
    category: toRef(categoryKnowledge, issue.categoryId) ?? categoryKnowledge[0],
    agent: toRef(db.agents, issue.agentId),
    group: toRef(groups, issue.groupId),
    technician: toRef(db.technicians, issue.technicianId),
  };
}

function handoffStatusOf(issues: StoredIssue[]): HandoffStatus {
  const handed = issues.filter(
    (issue) => issue.status === "completed" || (isWithPeople(issue.status) && issue.isHandoffSent),
  );
  if (handed.length === 0) return "none";
  const open = handed.filter((issue) => !isIssueDone(issue.status));
  if (open.length === 0) return "completed";
  const waiting = open.filter((issue) => issue.status === "escalated");
  if (waiting.some((issue) => issue.technicianId === null)) return "group_queue";
  return waiting.length > 0 ? "waiting" : "accepted";
}

function confidenceOf(process: StoredProcess, issues: StoredIssue[]): number | null {
  return mean(issues.flatMap((issue) => issue.confidence ?? [])) ?? process.confidence;
}

const NO_PROCESS: TicketAiSummary = {
  status: "not_started",
  issueCount: 0,
  doneCount: 0,
  currentAgent: null,
  confidence: null,
  handoff: "none",
};

export function toAiSummary(db: Database, ticketId: string): TicketAiSummary {
  const process = findProcess(db, ticketId);
  if (!process) return NO_PROCESS;
  const issues = issuesOf(db, ticketId);
  return {
    status: process.status,
    issueCount: issues.length,
    doneCount: issues.filter((issue) => isIssueDone(issue.status)).length,
    currentAgent: liveRuns(db, process.id).at(-1)?.agentName ?? null,
    confidence: confidenceOf(process, issues),
    handoff: handoffStatusOf(issues),
  };
}

const FAILURE_REASONS: ReadonlySet<string> = new Set(["execution_failed", "verification_failed"]);

type AiCheck = (summary: TicketAiSummary, issues: StoredIssue[]) => boolean;

const AI_CHECKS: Record<AiFilter, AiCheck> = {
  processing: ({ status }) => isAiLive(status),
  resolved: ({ status }, issues) =>
    status === "completed" && issues.every((issue) => issue.status === "resolved"),
  partial: ({ status }) => status === "partially_resolved",
  needs_human: ({ handoff }) => handoff === "group_queue" || handoff === "waiting",
  handed_off: ({ handoff }) => handoff !== "none",
  waiting_approval: (_summary, issues) =>
    issues.some((issue) => issue.status === "waiting_approval"),
  failed: ({ status }, issues) =>
    status === "failed" ||
    issues.some(
      (issue) => isWithPeople(issue.status) && FAILURE_REASONS.has(issue.escalation?.reason ?? ""),
    ),
};

export function matchesAiFilter(db: Database, ticketId: string, filter: AiFilter): boolean {
  return AI_CHECKS[filter](toAiSummary(db, ticketId), issuesOf(db, ticketId));
}

export function isMine(db: Database, ticket: TicketRecord): boolean {
  const me = db.currentTechnicianId;
  if (ticket.technicianId === me) return true;
  return issuesOf(db, ticket.id).some((issue) => issue.technicianId === me);
}

// ---------- Stages ----------

function stageStatus(runs: StoredRun[]): StepStatus | null {
  if (runs.length === 0) return null;
  if (runs.some((run) => run.plan !== null)) return "running";
  if (runs.every((run) => run.status === "failed")) return "failed";
  return runs.some((run) => run.status === "success") ? "success" : "skipped";
}

interface StageContext {
  process: StoredProcess;
  issues: StoredIssue[];
  runs: StoredRun[];
}

function runStage(
  key: StageKey,
  purposes: JobPurpose[],
  { process, runs }: StageContext,
): ProcessStage {
  const own = runs.filter((run) => run.purpose && purposes.includes(run.purpose));
  const last = own.findLast((run) => run.output !== null || run.error !== null);
  const isOver = !isAiLive(process.status) && process.status !== "paused";
  const status = stageStatus(own) ?? (isOver ? "skipped" : "queued");
  return { key, status, detail: last?.error ?? last?.output?.summary ?? "" };
}

function finishStage({ process, issues }: StageContext): ProcessStage {
  const done = issues.filter((issue) => isIssueDone(issue.status)).length;
  const detail = issues.length > 0 ? `${done}/${issues.length} vấn đề đã giải quyết` : "";
  const isWaiting = issues.some((issue) => issue.status.startsWith("waiting"));
  if (isAiLive(process.status)) return { key: "finish", status: "queued", detail };
  if (process.status === "paused") return { key: "finish", status: "waiting", detail };
  if (process.status === "cancelled") return { key: "finish", status: "skipped", detail };
  return { key: "finish", status: isWaiting ? "waiting" : "success", detail };
}

function toStages(context: StageContext): ProcessStage[] {
  const { process, issues } = context;
  const agentIds = new Set(issues.flatMap((issue) => issue.agentId ?? []));
  const action = runStage("action", ["action"], context);
  if (action.status !== "running" && issues.some((issue) => issue.status.startsWith("waiting"))) {
    action.status = "waiting";
    action.detail = "Chờ phê duyệt hoặc bổ sung thông tin";
  }
  const isQueued = process.phase === "queued";
  const hasDispatched = agentIds.size > 0;
  return [
    {
      key: "received",
      status: isQueued ? "waiting" : "success",
      detail: isQueued ? "Đang chờ tới lượt" : "Đã vào quy trình tự động",
    },
    runStage("intake", ["intake"], context),
    runStage("classification", ["classification"], context),
    runStage("decomposition", ["decomposition"], context),
    {
      key: "dispatch",
      status: hasDispatched ? "success" : isAiLive(process.status) ? "queued" : "skipped",
      detail: hasDispatched ? `${issues.length} vấn đề, ${agentIds.size} Agent chuyên môn` : "",
    },
    runStage("knowledge", ["knowledge", "analysis"], context),
    action,
    runStage("verification", ["verification"], context),
    runStage("resolution", ["resolution"], context),
    finishStage(context),
  ];
}

// ---------- Ticket page ----------

function toHandoff(db: Database, ticket: TicketRecord, issues: StoredIssue[]): Handoff {
  const handed = issues.filter((issue) => issue.escalation);
  const owned =
    handed.find((issue) => issue.technicianId === ticket.technicianId && issue.match) ??
    handed.find((issue) => issue.match);
  const agentIds = new Set(
    db.runs.filter((run) => run.ticketId === ticket.id && run.processId).map((run) => run.agentId),
  );
  const references = new Map(
    handed
      .flatMap((issue) => [...issue.articles, ...issue.similarTickets])
      .map((reference) => [reference.id, reference]),
  );
  return {
    status: handoffStatusOf(issues),
    createdAt: handed.map((issue) => issue.escalation?.createdAt ?? "").toSorted()[0] ?? null,
    owner: toRef(db.technicians, ticket.technicianId),
    group: toRef(groups, ticket.groupId),
    reasons: handed.flatMap((issue) =>
      issue.escalation
        ? `${issue.title}: ${ESCALATION_LABELS[issue.escalation.reason]}. ${issue.escalation.detail}`
        : [],
    ),
    match: owned?.match ?? null,
    doneIssues: issues
      .filter((issue) => isIssueDone(issue.status))
      .map((issue) => toIssue(db, issue)),
    openIssues: issues
      .filter((issue) => !isIssueDone(issue.status))
      .map((issue) => toIssue(db, issue)),
    agentNames: db.agents.filter((agent) => agentIds.has(agent.id)).map((agent) => agent.name),
    references: [...references.values()],
  };
}

export function toTicketAutomation(db: Database, ticket: TicketRecord): TicketAutomation | null {
  const process = findProcess(db, ticket.id);
  if (!process) return null;
  const issues = issuesOf(db, ticket.id);
  const runs = db.runs.filter((run) => run.processId === process.id);
  const { id, ticketId, trigger, status, isAssisting, isPaused } = process;
  const { queuedAt, startedAt, finishedAt } = process;
  const handoff = toHandoff(db, ticket, issues);
  return {
    process: {
      id,
      ticketId,
      trigger,
      status,
      isAssisting,
      isPaused,
      queuedAt,
      startedAt,
      finishedAt,
    },
    stages: toStages({ process, issues, runs }),
    issues: issues.map((issue) => toIssue(db, issue)),
    handoff,
    guard: guardOf(db, ticket),
    events: db.events.filter((event) => event.ticketId === ticket.id).toReversed(),
    agentCount: handoff.agentNames.length,
    confidence: confidenceOf(process, issues),
    canConfirm:
      issues.length > 0 &&
      issues.every((issue) => isIssueDone(issue.status)) &&
      !isAiLive(status) &&
      !isFinished(ticket.status),
  };
}

// ---------- Whole system ----------

function toLiveRun(db: Database, { plan, ...run }: StoredRun): LiveRun {
  const steps = plan?.steps ?? run.steps;
  const doneCount = run.steps.filter((step) => !["queued", "running"].includes(step.status)).length;
  const current = run.steps.find((step) => step.status === "running") ?? steps[0];
  return {
    ...run,
    issueTitle: db.issues.find((issue) => issue.id === run.issueId)?.title ?? null,
    currentStep: current?.name ?? "",
    progress: steps.length > 0 ? Math.round((doneCount / steps.length) * 100) : 0,
  };
}

export function toActivity(db: Database, now: number): AutomationActivity {
  return {
    settings: db.automation,
    queue: rankQueue(db, now).flatMap(({ ticketId, queuedAt, ...process }) => {
      const ticket = ticketOf(db, { ...process, ticketId, queuedAt });
      if (!ticket) return [];
      return { ticketId, title: ticket.title, priority: ticket.priority, queuedAt };
    }),
    runs: db.runs.filter((run) => run.plan !== null).map((run) => toLiveRun(db, run)),
    tools: db.toolHealth.map((health) => ({
      ...health,
      openUntil: findOpenBreaker(db.toolHealth, health.tool, now)?.openUntil ?? null,
    })),
  };
}

function hasFailedLast(db: Database, agentId: string): boolean {
  const last = db.runs.findLast(
    (run) => run.agentId === agentId && !run.isTest && run.plan === null,
  );
  return last?.status === "failed";
}

export function toAutomationMetrics(db: Database): AutomationMetrics {
  const active = db.agents.filter((agent) => agent.status === "active");
  const running = new Set(db.runs.filter((run) => run.plan !== null).map((run) => run.agentId));
  const settled = db.processes
    .filter((process) => !isAiLive(process.status))
    .filter(({ status }) => status !== "paused" && status !== "cancelled")
    .map((process) => ({ process, issues: issuesOf(db, process.ticketId) }))
    .filter(({ issues }) => issues.length > 0);
  const isAutomatic = (issue: StoredIssue) => issue.status === "resolved";
  const full = settled.filter(({ issues }) => issues.every(isAutomatic));
  return {
    runningAgents: running.size,
    idleAgents: active.filter((agent) => !running.has(agent.id)).length,
    failingAgents: db.agents.filter(
      (agent) =>
        agent.status === "error" || (agent.status === "active" && hasFailedLast(db, agent.id)),
    ).length,
    queuedTickets: db.processes.filter((process) => process.phase === "queued").length,
    fullyResolved: full.length,
    partiallyResolved: settled.filter(
      ({ issues }) => issues.some(isAutomatic) && !issues.every(isAutomatic),
    ).length,
    handedOff: settled.filter(({ issues }) => handoffStatusOf(issues) !== "none").length,
    automationRate: settled.length > 0 ? (full.length / settled.length) * 100 : null,
    averageProcessingMs: mean(
      full.flatMap(({ process: { startedAt, finishedAt } }) =>
        startedAt && finishedAt ? Date.parse(finishedAt) - Date.parse(startedAt) : [],
      ),
    ),
  };
}
