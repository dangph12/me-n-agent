import { decide } from "@/automation/decision";
import { inspectInput } from "@/automation/inputGuard";
import { queueScore } from "@/automation/queue";
import { canRetry, retryDelay } from "@/automation/retryPolicy";
import { isIssueDone, isWithPeople } from "@/automation/states";
import { ACTIONS, isAiLive } from "@/lib/automationRules";
import { TICKET_PRIORITIES } from "@/lib/ticketRules";
import type { AgentRecord } from "@/types/agent";
import type { AutomationTrigger, EscalationReason, JobPurpose } from "@/types/automation";
import type { Actor } from "@/types/common";
import type { TicketProposal, TicketRecord } from "@/types/ticket";

import {
  type Database,
  type Job,
  nextId,
  type StoredIssue,
  type StoredProcess,
  type StoredRun,
} from "../database";
import { QUEUE_MS, revealSteps } from "../engine/agentRuns";
import { findArticles, findSimilarTickets } from "../engine/analysis";
import { addHistory, changeFields, changeStatus, SYSTEM_ACTOR } from "../engine/ticketChanges";
import { findCoreAgent, isReady, pickSpecialist } from "./agentChoice";
import { approvalExpiry, holdWithoutApproval, requestApproval } from "./approvals";
import { dependencies } from "./dependencies";
import { alertGroup, assignIssue, markEscalated, sendHandoffs } from "./handoff";
import {
  actionFor,
  createGeneralIssue,
  createIssues,
  guardOf,
  reportFaults,
  ticketText,
} from "./issueFactory";
import { diagnose, planJob } from "./jobPlan";
import {
  agentActor,
  findProcess,
  hasWork,
  issuesOf,
  liveRuns,
  logEvent,
  refreshStatus,
  setIssueStatus,
  ticketOf,
  toIso,
} from "./processStore";
import { finishTicket, syncTicketStatus } from "./ticketOutcome";
import { describeOutage, recordToolCall } from "./toolHealth";

const MAX_QUESTIONS = 2;

export const SUSPICIOUS_TEXT = {
  reason: "suspicious_input",
  detail: "Agent không thực hiện yêu cầu nào trong nội dung này. Hãy đọc kỹ trước khi xử lý.",
} as const;

// ---------- Jobs and capacity ----------

function enqueue(
  db: Database,
  process: StoredProcess,
  purpose: JobPurpose,
  issue: StoredIssue | null,
  now: number,
): void {
  const issueId = issue?.id ?? null;
  const isSame = (work: { issueId: string | null; purpose: JobPurpose | null }) =>
    work.issueId === issueId && work.purpose === purpose;
  const isPlanned =
    db.jobs.some((job) => job.processId === process.id && isSame(job)) ||
    liveRuns(db, process.id).some(isSame);
  if (isPlanned) return;

  // Choosing a technician is the way out of a loop, so it is never held back.
  if (issue && purpose !== "routing" && issue.runBudget <= 0) {
    escalate(db, process, issue, { reason: "loop_guard", detail: "Cần người xem lại." }, now);
    return;
  }
  const agent =
    purpose === "analysis" || purpose === "action"
      ? db.agents.find((item) => item.id === issue?.agentId && isReady(item))
      : findCoreAgent(db, purpose);
  if (!agent) {
    continueWithoutAgent(db, process, purpose, issue, now);
    return;
  }
  db.jobs.push({
    processId: process.id,
    ticketId: process.ticketId,
    issueId,
    purpose,
    agentId: agent.id,
  });
}

/** Support steps are skipped when their agent is off; steps that protect the result are not. */
function continueWithoutAgent(
  db: Database,
  process: StoredProcess,
  purpose: JobPurpose,
  issue: StoredIssue | null,
  now: number,
): void {
  const detail = "Agent phụ trách bước này không sẵn sàng.";
  if (purpose === "intake") return moveToPhase(db, process, "classification", now);
  if (purpose === "classification") return moveToPhase(db, process, "decomposition", now);
  if (purpose === "decomposition") {
    return handOverWholeTicket(db, process, { reason: "agent_paused", detail }, now);
  }
  if (purpose === "resolution") return finishTicket(db, process, null, now);
  if (!issue) return;
  if (purpose === "knowledge") return enqueue(db, process, "analysis", issue, now);
  if (purpose === "routing") return assignIssue(db, issue, toIso(now));
  if (purpose === "verification") {
    const note = "Verification Agent đang tạm dừng, cần người xác minh kết quả.";
    return escalate(db, process, issue, { reason: "agent_paused", detail: note }, now);
  }
  startSpecialist(db, process, issue, now);
}

function moveToPhase(
  db: Database,
  process: StoredProcess,
  phase: "intake" | "classification" | "decomposition",
  now: number,
): void {
  process.phase = phase;
  refreshStatus(db, process, toIso(now));
  enqueue(db, process, phase, null, now);
}

function scoreOf(db: Database, process: StoredProcess, now: number): number {
  const ticket = ticketOf(db, process);
  return ticket ? queueScore({ ...ticket, queuedAt: process.queuedAt }, now) : 0;
}

export function rankQueue(db: Database, now: number): StoredProcess[] {
  return db.processes
    .filter((process) => process.phase === "queued" && !process.isPaused)
    .toSorted((left, right) => scoreOf(db, right, now) - scoreOf(db, left, now));
}

function admitTickets(db: Database, now: number): void {
  const active = db.processes.filter(
    (process) => process.phase !== "queued" && isAiLive(process.status),
  ).length;
  const free = Math.max(0, db.automation.maxConcurrentTickets - active);
  for (const process of rankQueue(db, now).slice(0, free)) {
    const ticket = ticketOf(db, process);
    const at = toIso(now);
    process.startedAt = at;
    if (ticket?.status === "new") {
      changeStatus(db, ticket, "open", { actor: SYSTEM_ACTOR, at, reason: "Agent bắt đầu xử lý" });
    }
    moveToPhase(db, process, "intake", now);
  }
}

function startRunFor(db: Database, job: Job, agent: AgentRecord, now: number): void {
  const process = db.processes.find((item) => item.id === job.processId);
  const ticket = db.tickets.find((item) => item.id === job.ticketId);
  const issue = db.issues.find((item) => item.id === job.issueId) ?? null;
  if (!process || !ticket) return;
  if (issue) {
    issue.runBudget -= 1;
    const isActing = job.purpose === "action" || job.purpose === "verification";
    if (isActing) setIssueStatus(issue, "processing", toIso(now));
  }
  const { text: input, guard } = inspectInput(
    issue ? `${issue.title}\n${issue.description}` : ticketText(ticket),
  );
  const run: StoredRun = {
    id: nextId(db, "RUN"),
    agentId: agent.id,
    agentName: agent.name,
    ticketId: ticket.id,
    workflowRunId: null,
    processId: process.id,
    issueId: job.issueId,
    purpose: job.purpose,
    trigger: process.trigger,
    isTest: false,
    status: "queued",
    input,
    guard,
    output: null,
    proposal: null,
    proposalState: null,
    startedAt: toIso(now),
    finishedAt: null,
    durationMs: null,
    confidence: null,
    error: null,
    previousErrors: [],
    retryCount: 0,
    steps: [],
    plan: planJob(db, { purpose: job.purpose, agent, ticket, issue }),
  };
  ticket.agentId = agent.id;
  revealSteps(run, now);
  db.runs.push(run);
}

/** Stops an action that must not run: its tool is switched off, or its approval is missing or old. */
function holdAction(
  db: Database,
  { process, issue }: { process: StoredProcess; issue: StoredIssue },
  { agent, now }: { agent: AgentRecord; now: number },
): boolean {
  const action = actionFor(issue.kind);
  if (!action) return false;
  const outage = describeOutage(db, issue, now);
  if (outage) {
    escalate(db, process, issue, { reason: "tool_unavailable", detail: outage }, now);
    return true;
  }
  return holdWithoutApproval(db, issue, { action, agent, now }) !== null;
}

/** Returns true when work was planned again and may be ready to start. */
function startJobs(db: Database, now: number): boolean {
  let hasReplanned = false;
  const byScore = db.jobs
    .map((job) => {
      const process = db.processes.find((item) => item.id === job.processId);
      return { job, process, score: process ? scoreOf(db, process, now) : 0 };
    })
    .toSorted((left, right) => right.score - left.score);
  for (const { job, process } of byScore) {
    const live = liveRuns(db);
    if (live.length >= db.automation.maxConcurrentRuns) return false;
    if (!process || process.isPaused) continue;
    const agent = db.agents.find((item) => item.id === job.agentId);
    const issue = db.issues.find((item) => item.id === job.issueId) ?? null;
    if (!isReady(agent)) {
      // The agent was switched off while the job waited, so the work is planned again.
      db.jobs = db.jobs.filter((item) => item !== job);
      continueWithoutAgent(db, process, job.purpose, issue, now);
      settle(db, process, now);
      hasReplanned = true;
      continue;
    }
    const busy = live.filter((run) => run.agentId === agent.id).length;
    if (busy >= agent.config.maxConcurrentRuns) continue;
    db.jobs = db.jobs.filter((item) => item !== job);
    if (job.purpose === "action" && issue && holdAction(db, { process, issue }, { agent, now })) {
      settle(db, process, now);
      hasReplanned = true;
      continue;
    }
    startRunFor(db, job, agent, now);
  }
  return hasReplanned;
}

/** Starts as much waiting work as the limits allow. A paused queue starts nothing new. */
export function fillCapacity(db: Database, now: number): void {
  if (db.automation.isPaused) return;
  admitTickets(db, now);
  while (startJobs(db, now));
}

// ---------- Starting a process ----------

/** Urgent tickets are spotted before they queue, so nobody waits for the agents to hear of them. */
function raiseUrgent(db: Database, ticket: TicketRecord, at: string): void {
  const { confidence, proposal } = dependencies.brain.classify(ticket);
  const threshold = findCoreAgent(db, "classification")?.config.confidenceThreshold ?? 100;
  const isUrgent = proposal.priority === "P1" && confidence >= threshold;
  if (!isUrgent || ticket.manualFields.includes("priority")) return;
  const reason = "Nội dung có dấu hiệu khẩn cấp";
  changeFields(db, ticket, { priority: "P1" }, { actor: SYSTEM_ACTOR, at, reason });
}

/**
 * Puts the ticket in the queue. A ticket has one process for life, so the same event arriving
 * twice, or a page refresh, never starts the work again.
 */
export function startProcess(
  db: Database,
  ticket: TicketRecord,
  trigger: AutomationTrigger,
  now: number,
): StoredProcess {
  const at = toIso(now);
  const source = trigger === "manual" ? "human" : "system";
  const existing = findProcess(db, ticket.id);
  if (existing && existing.phase !== "cancelled") {
    const outcome = "Đã có lượt xử lý, không chạy trùng";
    logEvent(db, { kind: trigger, ticketId: ticket.id, source, outcome }, at);
    return existing;
  }
  reportFaults(db, ticket, ticketText(ticket), at);
  const process: StoredProcess = {
    id: existing?.id ?? nextId(db, "PR"),
    ticketId: ticket.id,
    trigger,
    status: existing?.status ?? "not_started",
    phase: "queued",
    isAssisting: false,
    isPaused: false,
    confidence: null,
    hasFailed: false,
    isGroupAlerted: false,
    acceptedAt: null,
    queuedAt: at,
    startedAt: null,
    finishedAt: null,
  };
  db.processes = [...db.processes.filter((item) => item.ticketId !== ticket.id), process];
  refreshStatus(db, process, at);
  logEvent(db, { kind: trigger, ticketId: ticket.id, source, outcome: "Đưa vào hàng đợi" }, at);
  raiseUrgent(db, ticket, at);
  if (ticket.priority === "P1") alertGroup(db, process, "critical", now);
  fillCapacity(db, now);
  return process;
}

function handOverWholeTicket(
  db: Database,
  process: StoredProcess,
  cause: { reason: EscalationReason; detail: string },
  now: number,
): void {
  const ticket = ticketOf(db, process);
  if (!ticket) return;
  process.hasFailed = true;
  process.phase = "issues";
  const issue = createGeneralIssue(db, process, ticket);
  escalate(db, process, issue, cause, now);
}

export function escalate(
  db: Database,
  process: StoredProcess,
  issue: StoredIssue,
  cause: { reason: EscalationReason; detail: string },
  now: number,
): void {
  markEscalated(db, issue, cause, toIso(now));
  enqueue(db, process, "routing", issue, now);
}

/** Starts the work on an issue with the right specialist, or hands it over when there is none. */
export function startSpecialist(
  db: Database,
  process: StoredProcess,
  issue: StoredIssue,
  now: number,
): void {
  if (issue.kind === "unknown") {
    setIssueStatus(issue, "analyzing", toIso(now));
    applyDiagnosis(db, process, issue, null, now);
    return;
  }
  const choice = pickSpecialist(db, issue);
  if (!choice.agent) {
    const detail =
      choice.reason === "agent_paused"
        ? "Không có Agent dự phòng sẵn sàng."
        : "Chưa có Agent nào nhận loại vấn đề này.";
    escalate(db, process, issue, { reason: choice.reason, detail }, now);
    return;
  }
  issue.agentId = choice.agent.id;
  issue.triedAgentIds.push(choice.agent.id);
  setIssueStatus(issue, "analyzing", toIso(now));
  enqueue(db, process, issue.articles.length > 0 ? "analysis" : "knowledge", issue, now);
}

function dispatchIssues(db: Database, process: StoredProcess, now: number): void {
  const issues = issuesOf(db, process.ticketId);
  for (const issue of issues.filter((item) => ["pending", "blocked"].includes(item.status))) {
    const waitsFor = issues.filter(
      (other) => issue.dependsOn.includes(other.id) && !isIssueDone(other.status),
    );
    const stuck = waitsFor.find((other) => isWithPeople(other.status));
    if (stuck) {
      const detail = `Phải chờ "${stuck.title}" do kỹ thuật viên xử lý.`;
      escalate(db, process, issue, { reason: "blocked", detail }, now);
    } else if (waitsFor.length > 0) {
      setIssueStatus(issue, "blocked", toIso(now));
    } else {
      startSpecialist(db, process, issue, now);
    }
  }
}

// ---------- Decisions ----------

function askRequester(db: Database, issue: StoredIssue, missing: string[], now: number): void {
  const at = toIso(now);
  const agent = db.agents.find((item) => item.id === issue.agentId);
  issue.missingData = missing;
  issue.questionCount += 1;
  setIssueStatus(issue, "waiting_input", at);
  db.comments.push({
    id: nextId(db, "BL"),
    ticketId: issue.ticketId,
    author: agent ? agentActor(agent) : SYSTEM_ACTOR,
    visibility: "public",
    content: [
      `Để xử lý "${issue.title}", nhờ anh/chị bổ sung:`,
      ...missing.map((item) => `- ${item}`),
    ].join("\n"),
    createdAt: at,
  });
}

/** Turns a diagnosis into the next step. `agent` is null for a problem nobody could name. */
function applyDiagnosis(
  db: Database,
  process: StoredProcess,
  issue: StoredIssue,
  agent: AgentRecord | null,
  now: number,
): void {
  const ticket = ticketOf(db, process);
  if (!ticket) return;
  const { isSuspicious } = guardOf(db, ticket);
  const diagnosis = diagnose(db, issue, ticket);
  issue.confidence = diagnosis.confidence;
  issue.nextAction = diagnosis.nextAction;
  if (issue.isActionDone) return enqueue(db, process, "verification", issue, now);

  const { action } = diagnosis;
  const definition = action ? ACTIONS[action] : null;
  const config = agent?.config;
  const decision = decide({
    confidence: diagnosis.confidence,
    autoThreshold: config?.confidenceThreshold ?? 100,
    reviewThreshold: config?.reviewThreshold ?? 70,
    // Once a technician leads the ticket, or its text tries to steer agents, they only propose.
    executionMode:
      process.isAssisting || isSuspicious ? "copilot" : (agent?.executionMode ?? "copilot"),
    missingData: diagnosis.missingData,
    hasAction: action !== null,
    isActionPermitted: Boolean(
      action &&
      definition &&
      config?.allowedActions.includes(action) &&
      config.allowedTools.includes(definition.tool),
    ),
    approvalRequired: Boolean(config?.approvalRequired || definition?.needsApproval),
    risk: definition?.risk ?? "low",
  });

  if (decision.kind === "ask") {
    if (issue.questionCount < MAX_QUESTIONS) {
      return askRequester(db, issue, diagnosis.missingData, now);
    }
    const detail = "Đã hỏi lại hai lần nhưng vẫn thiếu thông tin.";
    return escalate(db, process, issue, { reason: "low_confidence", detail }, now);
  }
  if (decision.kind === "escalate") {
    const detail = [
      diagnosis.summary,
      definition ? `Hành động cần làm: ${definition.label}.` : "",
    ].join(" ");
    return escalate(db, process, issue, { reason: decision.reason, detail }, now);
  }
  if (!action || !definition) return;
  const outage = describeOutage(db, issue, now);
  if (outage) {
    const detail = `${outage} Hành động cần làm: ${definition.label}.`;
    return escalate(db, process, issue, { reason: "tool_unavailable", detail }, now);
  }
  if (config?.verificationRequired && !findCoreAgent(db, "verification")) {
    const detail = "Verification Agent đang tạm dừng nên Agent không tự thực hiện hành động.";
    return escalate(db, process, issue, { reason: "agent_paused", detail }, now);
  }
  if (decision.kind === "review" && !issue.hasDeepSearch) {
    issue.hasDeepSearch = true;
    return enqueue(db, process, "knowledge", issue, now);
  }
  if (decision.kind === "execute") return enqueue(db, process, "action", issue, now);
  const isPolicy = decision.kind === "approve";
  let reason = `Độ tin cậy ${issue.confidence}% chưa đủ để Agent tự thực hiện.`;
  if (isSuspicious) reason = "Nội dung ticket đáng ngờ nên Agent không tự thực hiện.";
  if (isPolicy) reason = "Chính sách yêu cầu phê duyệt trước khi thực hiện.";
  requestApproval(db, issue, { kind: isPolicy ? "action" : "review", reason, action }, now);
}

export function decideApproval(
  db: Database,
  process: StoredProcess,
  issue: StoredIssue,
  decision: { isApproved: boolean; reason: string; decidedBy: string },
  now: number,
): void {
  if (!issue.approval) return;
  const at = toIso(now);
  const { isApproved, reason, decidedBy } = decision;
  Object.assign(issue.approval, {
    status: isApproved ? "approved" : "rejected",
    decidedAt: at,
    decidedBy,
    expiresAt: isApproved ? approvalExpiry(now) : null,
    reason: reason || issue.approval.reason,
  });
  const outcome = isApproved ? "Đã duyệt, Agent chạy tiếp" : "Từ chối, chuyển kỹ thuật viên";
  logEvent(
    db,
    { kind: "approval_completed", ticketId: issue.ticketId, source: "human", outcome },
    at,
  );
  if (isApproved) {
    setIssueStatus(issue, "processing", at);
    enqueue(db, process, "action", issue, now);
  } else {
    escalate(db, process, issue, { reason: "approval_rejected", detail: reason }, now);
  }
  settle(db, process, now);
  fillCapacity(db, now);
}

// ---------- Results ----------

type FinishHandler = (context: {
  db: Database;
  run: StoredRun;
  process: StoredProcess;
  ticket: TicketRecord;
  agent: AgentRecord;
  now: number;
}) => void;

/** Writes only what a person has not set by hand. */
function writeFields(
  db: Database,
  ticket: TicketRecord,
  fields: TicketProposal,
  { agent, now }: { agent: AgentRecord; now: number },
): void {
  const writable = Object.entries(fields).filter(
    ([field, value]) => value && !ticket.manualFields.includes(field as keyof TicketProposal),
  );
  changeFields(db, ticket, Object.fromEntries(writable) as TicketProposal, {
    actor: agentActor(agent),
    at: toIso(now),
  });
}

/** The classifier sees the text as a whole, so one urgent problem among several can be missed. */
export function raiseToUrgentIssue(
  db: Database,
  process: StoredProcess,
  ticket: TicketRecord,
  { issues, actor, now }: { issues: StoredIssue[]; actor: Actor; now: number },
): void {
  const highest = TICKET_PRIORITIES.find((priority) =>
    issues.some((issue) => issue.priority === priority),
  );
  if (!highest || ticket.manualFields.includes("priority")) return;
  if (TICKET_PRIORITIES.indexOf(highest) >= TICKET_PRIORITIES.indexOf(ticket.priority)) return;
  const reason = "Theo vấn đề gấp nhất trong ticket";
  changeFields(db, ticket, { priority: highest }, { actor, at: toIso(now), reason });
  if (highest === "P1") alertGroup(db, process, "critical", now);
}

/** What in the ticket's own text sends it to a person before any agent acts on it. */
function reasonForPerson(
  db: Database,
  ticket: TicketRecord,
): { reason: EscalationReason; detail: string } | null {
  if (guardOf(db, ticket).isSuspicious) return SUSPICIOUS_TEXT;
  if (!dependencies.brain.wantsHuman(ticketText(ticket))) return null;
  return { reason: "requester_asked", detail: "Ticket đề nghị gặp trực tiếp." };
}

const TICKET_HANDLERS: Partial<Record<JobPurpose, FinishHandler>> = {
  intake: ({ db, process, ticket, agent, now }) => {
    writeFields(db, ticket, dependencies.brain.extract(ticket), { agent, now });
    moveToPhase(db, process, "classification", now);
  },
  classification: ({ db, run, process, ticket, agent, now }) => {
    const { confidence, proposal } = dependencies.brain.classify(ticket);
    run.confidence = confidence;
    process.confidence = confidence;
    if (confidence >= agent.config.confidenceThreshold) {
      writeFields(db, ticket, proposal, { agent, now });
    }
    if (ticket.priority === "P1") alertGroup(db, process, "critical", now);
    moveToPhase(db, process, "decomposition", now);
  },
  decomposition: ({ db, run, process, ticket, agent, now }) => {
    process.phase = "issues";
    const created = createIssues(db, process, ticket, ticketText(ticket));
    const issues = created.length > 0 ? created : [createGeneralIssue(db, process, ticket)];
    raiseToUrgentIssue(db, process, ticket, { issues: created, actor: agentActor(agent), now });
    run.confidence = created.length > 0 ? 92 : 35;
    const detail = issues.map((issue) => `${issue.number}. ${issue.title}`).join("\n");
    addHistory(
      db,
      ticket.id,
      { actor: agentActor(agent), action: `Tách thành ${issues.length} vấn đề`, detail },
      toIso(now),
    );
    const cause = reasonForPerson(db, ticket);
    if (!cause) return;
    for (const issue of issues) escalate(db, process, issue, cause, now);
  },
  resolution: ({ db, process, agent, now }) => finishTicket(db, process, agent, now),
};

/** The plan of a run assumes the change goes through; this rewrites its end when it did not. */
function cancelAction(run: StoredRun, reason: string): void {
  Object.assign(run, { status: "cancelled", error: reason, output: null });
  run.steps = run.steps.map((step, index) =>
    index < run.steps.length - 1 ? step : { ...step, status: "skipped", detail: reason },
  );
}

type IssueHandler = (context: Parameters<FinishHandler>[0] & { issue: StoredIssue }) => void;

const ISSUE_HANDLERS: Partial<Record<JobPurpose, IssueHandler>> = {
  knowledge: ({ db, run, process, ticket, issue, agent, now }) => {
    const { allowedTools } = agent.config;
    if (allowedTools.includes("search_knowledge")) {
      issue.articles = findArticles(db, issue.categoryId, issue.title).map(({ id, title }) => ({
        id,
        title,
      }));
    }
    if (allowedTools.includes("search_ticket")) {
      const query = { ...ticket, title: issue.title };
      issue.similarTickets = findSimilarTickets(db, query, issue.categoryId).map(
        ({ id, title }) => ({ id, title }),
      );
    }
    run.output = {
      summary: `Tìm thấy ${issue.articles.length} bài hướng dẫn và ${issue.similarTickets.length} ticket tương tự.`,
      findings: [...issue.articles, ...issue.similarTickets].map(({ id, title }) => ({
        label: id,
        value: title,
      })),
    };
    enqueue(db, process, "analysis", issue, now);
  },
  analysis: ({ db, run, process, issue, agent, now }) => {
    applyDiagnosis(db, process, issue, agent, now);
    run.confidence = issue.confidence;
  },
  action: ({ db, run, process, ticket, issue, agent, now }) => {
    const { action } = diagnose(db, issue, ticket);
    if (!action) return;
    // Retries can outlast the approval that was still valid when the run started.
    const problem = holdWithoutApproval(db, issue, { action, agent, now });
    if (problem) return cancelAction(run, problem);
    const at = toIso(now);
    const call = { action, subject: issue.subject };
    const { tools } = dependencies;
    // In the silent failure demo the tool reports success but nothing changes underneath.
    const detail = db.automation.faults.silentFailure
      ? "Công cụ báo đã thực hiện xong"
      : tools.execute(db, call, at);
    recordToolCall(db, issue, { isSuccess: true, now });
    if (action === "assign_license") db.licensesLeft -= 1;
    issue.isActionDone = true;
    issue.actions.push({
      id: nextId(db, "HD"),
      action,
      tool: ACTIONS[action].tool,
      agentName: agent.name,
      runId: run.id,
      isSuccess: true,
      detail,
      createdAt: at,
    });
    run.output = { summary: `${ACTIONS[action].label}. ${detail}.`, findings: [] };
    const entry = { actor: agentActor(agent), action: ACTIONS[action].label, detail };
    addHistory(db, ticket.id, entry, at);
    if (agent.config.verificationRequired) {
      return enqueue(db, process, "verification", issue, now);
    }
    const note = `Agent đã thực hiện "${ACTIONS[action].label}", cấu hình yêu cầu người xác minh.`;
    escalate(db, process, issue, { reason: "needs_check", detail: note }, now);
  },
  verification: ({ db, run, process, ticket, issue, agent, now }) => {
    const { action, resolution } = diagnose(db, issue, ticket);
    if (!action) return;
    const at = toIso(now);
    const { isHealthy, detail } = dependencies.tools.read(db, { action, subject: issue.subject });
    issue.verification = { isPassed: isHealthy, detail, createdAt: at };
    run.output = {
      summary: isHealthy ? "Kết quả đạt yêu cầu." : "Dữ liệu chưa thay đổi như báo cáo.",
      findings: [{ label: "Dữ liệu đọc lại", value: detail }],
    };
    const heading = isHealthy ? "Xác minh đạt" : "Xác minh không đạt";
    const entry = {
      actor: agentActor(agent),
      action: heading,
      detail: `${issue.title}\n${detail}`,
    };
    addHistory(db, ticket.id, entry, at);
    if (isHealthy) {
      issue.resolution = resolution;
      setIssueStatus(issue, "resolved", at);
      return;
    }
    setIssueStatus(issue, "verification_failed", at);
    const cause = { reason: "verification_failed" as const, detail: `Đọc lại thấy: ${detail}.` };
    escalate(db, process, issue, cause, now);
  },
  routing: ({ db, run, issue, now }) => {
    assignIssue(db, issue, toIso(now));
    const { match } = issue;
    run.confidence = match?.best?.score ?? null;
    run.output = {
      summary: match?.best
        ? `Chọn ${match.best.name} cho "${issue.title}".`
        : `Để "${issue.title}" trong hàng đợi nhóm.`,
      findings: [
        { label: "Lý do", value: match?.explanation ?? "" },
        ...(match?.excluded ?? []).map(({ name, reason }) => ({ label: name, value: reason })),
      ],
    };
  },
};

/** Looks at what is left after any change and starts the next step, or hands over the rest. */
export function settle(db: Database, process: StoredProcess, now: number): void {
  const at = toIso(now);
  if (process.phase === "issues") {
    dispatchIssues(db, process, now);
    const issues = issuesOf(db, process.ticketId);
    const isIdle = !hasWork(db, process);
    const isDone = issues.every((issue) => isIssueDone(issue.status));
    const isAutomatic = issues.every((issue) => issue.status === "resolved");
    if (isIdle && isDone && isAutomatic && !process.acceptedAt) {
      process.phase = "resolution";
      enqueue(db, process, "resolution", null, now);
    } else if (isIdle && !isDone) {
      sendHandoffs(db, process, now);
    }
  }
  refreshStatus(db, process, at);
  syncTicketStatus(db, process, at);
}

// ---------- Failures ----------

function handleFailure(
  db: Database,
  run: StoredRun,
  { process, agent, now }: { process: StoredProcess; agent: AgentRecord; now: number },
): void {
  const at = toIso(now);
  const issue = db.issues.find((item) => item.id === run.issueId);
  const error = run.error ?? "Lỗi chưa xác định.";
  run.status = "failed";
  const outcome = `${run.agentName}: ${error}`;
  logEvent(
    db,
    { kind: "agent_execution_failed", ticketId: process.ticketId, source: "agent", outcome },
    at,
  );
  addHistory(
    db,
    process.ticketId,
    {
      actor: agentActor(agent),
      action: "Chạy lỗi",
      detail: `${error}\nĐã thử lại ${run.retryCount} lần`,
    },
    at,
  );
  if (!issue || !run.purpose) {
    if (run.purpose) continueWithoutAgent(db, process, run.purpose, null, now);
    return;
  }
  const action = actionFor(issue.kind);
  const fallback = db.agents.find((item) => item.id === agent.config.fallbackAgentId);
  const canTakeOver =
    isReady(fallback) &&
    !issue.triedAgentIds.includes(fallback.id) &&
    (run.purpose === "analysis" || (action && fallback.config.allowedActions.includes(action)));
  if (canTakeOver && run.purpose !== "verification") {
    issue.agentId = fallback.id;
    issue.triedAgentIds.push(fallback.id);
    setIssueStatus(issue, "analyzing", at);
    enqueue(db, process, "analysis", issue, now);
    return;
  }
  const detail = `${error} Đã thử lại ${run.retryCount} lần.`;
  const outage = run.purpose === "action" ? describeOutage(db, issue, now) : null;
  if (outage && run.retryCount < agent.config.retryCount) {
    const cause = { reason: "tool_unavailable" as const, detail: `${detail} ${outage}` };
    return escalate(db, process, issue, cause, now);
  }
  escalate(db, process, issue, { reason: "execution_failed", detail }, now);
}

function endsAt(run: StoredRun): number {
  const total = (run.plan?.steps ?? []).reduce((sum, step) => sum + step.durationMs, QUEUE_MS);
  return Date.parse(run.startedAt) + total;
}

function retry(db: Database, run: StoredRun, agent: AgentRecord, now: number): boolean {
  const { plan } = run;
  const kind = plan?.isRetryable ? "transient" : "business";
  if (!plan?.error || !canRetry(kind, run.retryCount, agent.config.retryCount)) return false;
  const ticket = db.tickets.find((item) => item.id === run.ticketId);
  const issue = db.issues.find((item) => item.id === run.issueId) ?? null;
  if (!ticket || !run.purpose) return false;
  if (run.purpose === "action" && issue && describeOutage(db, issue, now)) return false;
  run.previousErrors.push(plan.error);
  run.startedAt = toIso(now + retryDelay(run.retryCount) / db.automation.speed);
  run.retryCount += 1;
  run.plan = planJob(db, { purpose: run.purpose, agent, ticket, issue });
  revealSteps(run, now);
  return true;
}

function finishRun(db: Database, run: StoredRun, now: number): void {
  const process = db.processes.find((item) => item.id === run.processId);
  const agent = db.agents.find((item) => item.id === run.agentId);
  const ticket = db.tickets.find((item) => item.id === run.ticketId);
  const issue = db.issues.find((item) => item.id === run.issueId);
  const { plan } = run;
  if (run.purpose === "action" && issue && plan?.isRetryable) {
    recordToolCall(db, issue, { isSuccess: false, now });
  }
  if (agent && retry(db, run, agent, now)) return;
  run.plan = null;
  run.finishedAt = toIso(now);
  run.durationMs = now - Date.parse(run.startedAt);
  if (!plan || !process || !agent || !ticket || !run.purpose) {
    run.status = "cancelled";
    return;
  }
  run.steps = plan.steps;
  run.output = plan.output;
  run.error = plan.error;
  if (plan.error) {
    handleFailure(db, run, { process, agent, now });
  } else {
    run.status = "success";
    const context = { db, run, process, ticket, agent, now };
    if (issue) ISSUE_HANDLERS[run.purpose]?.({ ...context, issue });
    else TICKET_HANDLERS[run.purpose]?.(context);
  }
  settle(db, process, now);
}

/**
 * Plays the simulation up to `now`, one finished run at a time and in the order they end. Each
 * result starts its follow-up at the moment it finished, so time away from the page is caught up.
 */
export function advanceAutomation(db: Database, now: number): boolean {
  const runCount = db.runs.length;
  // Picks up capacity freed since the last request, for example an agent switched back on.
  fillCapacity(db, now);
  let hasMoved = db.runs.length > runCount;
  for (;;) {
    const [next] = liveRuns(db).toSorted((left, right) => endsAt(left) - endsAt(right));
    if (!next || endsAt(next) > now) break;
    const finishedAt = endsAt(next);
    finishRun(db, next, finishedAt);
    fillCapacity(db, finishedAt);
    hasMoved = true;
  }
  for (const run of liveRuns(db)) revealSteps(run, now);
  return hasMoved;
}

export function cancelLiveRun(run: StoredRun, now: number): void {
  run.status = "cancelled";
  run.plan = null;
  run.finishedAt = toIso(now);
  run.durationMs = Math.max(0, now - Date.parse(run.startedAt));
  run.error = "Đã dừng theo yêu cầu của kỹ thuật viên.";
  run.steps = run.steps.map((step) =>
    step.status === "success" ? step : { ...step, status: "skipped", detail: "Đã dừng" },
  );
}

/** Ends running and waiting work on a ticket. Results that already exist are kept. */
export function stopWork(db: Database, process: StoredProcess, now: number): void {
  for (const run of liveRuns(db, process.id)) cancelLiveRun(run, now);
  db.jobs = db.jobs.filter((job) => job.processId !== process.id);
}
