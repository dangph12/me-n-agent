import { NODE_DEFINITIONS } from "@/lib/workflowRules";
import type { Actor } from "@/types/common";
import type { TicketRecord } from "@/types/ticket";
import type {
  NodeRun,
  Workflow,
  WorkflowGraph,
  WorkflowNodeData,
  WorkflowRunStatus,
} from "@/types/workflow";

import { type Database, nextId, type StoredWorkflowRun } from "../database";
import { findOrThrow, MockApiError } from "../errors";
import { hashText } from "../random";
import { notify } from "./ticketChanges";
import { askForApproval, executeNode } from "./workflowNodes";

const MIN_NODE_MS = 300;
const FIRST_RETRY_DELAY_MS = 2000;

function nodeDuration(node: WorkflowNodeData): number {
  if (node.kind === "delay") return Number(node.config.seconds) * 1000;
  return MIN_NODE_MS + (hashText(node.id) % 400);
}

interface StartWorkflowOptions {
  workflow: Workflow;
  graph: WorkflowGraph;
  version: number;
  ticket: TicketRecord | null;
  isTest: boolean;
  at: number;
}

export function startWorkflowRun(db: Database, options: StartWorkflowOptions): StoredWorkflowRun {
  const { workflow, graph, version, ticket, isTest, at } = options;
  const trigger = graph.nodes.find((node) => NODE_DEFINITIONS[node.kind].category === "trigger");
  if (!trigger) throw new MockApiError(422, "NO_TRIGGER", "Workflow chưa có node kích hoạt.");
  const run: StoredWorkflowRun = {
    id: nextId(db, "WFR"),
    workflowId: workflow.id,
    workflowName: workflow.name,
    version,
    ticketId: ticket?.id ?? null,
    isTest,
    rerunOfId: null,
    status: "running",
    startedAt: new Date(at).toISOString(),
    finishedAt: null,
    nodes: [],
    graph: structuredClone(graph),
    pendingNodeIds: [trigger.id],
    confidence: null,
  };
  db.workflowRuns.push(run);
  startNextNode(db, run, at);
  return run;
}

/** Copies a failed run without its failed step, then goes on from that step. */
export function rerunWorkflowRun(
  db: Database,
  failedRun: StoredWorkflowRun,
  now: number,
): StoredWorkflowRun {
  const failedStep = failedRun.nodes.at(-1);
  if (failedRun.status !== "failed" || !failedStep) {
    throw new MockApiError(409, "NOT_FAILED", "Chỉ chạy lại được lượt chạy workflow bị lỗi.");
  }
  const existing = db.workflowRuns.find((item) => item.rerunOfId === failedRun.id);
  if (existing) {
    throw new MockApiError(409, "ALREADY_RERUN", `Lượt này đã được chạy lại ở ${existing.id}.`);
  }
  const copy = structuredClone(failedRun);
  const run: StoredWorkflowRun = {
    ...copy,
    id: nextId(db, "WFR"),
    rerunOfId: failedRun.id,
    status: "running",
    startedAt: new Date(now).toISOString(),
    finishedAt: null,
    nodes: copy.nodes.slice(0, -1),
    pendingNodeIds: [failedStep.nodeId, ...copy.pendingNodeIds],
  };
  db.workflowRuns.push(run);
  startNextNode(db, run, now);
  return run;
}

/** Steps that had not started stay in `pendingNodeIds`, so a rerun of a failed run reaches them. */
function endRun(db: Database, run: StoredWorkflowRun, status: WorkflowRunStatus, at: number): void {
  run.status = status;
  run.finishedAt = new Date(at).toISOString();
  if (status !== "failed" || run.isTest) return;
  notify(
    db,
    {
      kind: "workflow",
      title: `Workflow lỗi: ${run.workflowName}`,
      message: run.nodes.at(-1)?.detail ?? "",
      ticketId: run.ticketId,
      workflowId: run.workflowId,
    },
    run.finishedAt,
  );
}

function startNextNode(db: Database, run: StoredWorkflowRun, at: number): void {
  const nextNodeId = run.pendingNodeIds.shift();
  const node = run.graph.nodes.find((item) => item.id === nextNodeId);
  if (!node) {
    endRun(db, run, "success", at);
    return;
  }
  const nodeRun: NodeRun = {
    nodeId: node.id,
    label: node.label,
    status: "running",
    startedAt: new Date(at).toISOString(),
    durationMs: nodeDuration(node),
    detail: "",
    agentRunId: null,
    attempts: 1,
    approvedBy: [],
    requiredApprovals: 0,
  };
  run.nodes.push(nodeRun);
  // An agent has its own running time, so its run starts together with the step.
  if (node.kind === "run_agent" && !run.isTest) attemptStep(db, run, nodeRun, at);
}

/** How often the `retry` or `loop` node directly before a step lets it run again. */
function extraRuns(run: StoredWorkflowRun, nodeId: string, kind: "retry" | "loop"): number {
  const control = run.graph.nodes.find(
    (node) =>
      node.kind === kind &&
      run.nodes.some((step) => step.nodeId === node.id) &&
      run.graph.edges.some((edge) => edge.source === node.id && edge.target === nodeId),
  );
  if (!control) return 0;
  const times = Number(control.config.times);
  return kind === "retry" ? times : times - 1;
}

/** `attemptStep` does the work once `durationMs` is over, counted from the start of the step. */
function scheduleNextAttempt(run: StoredWorkflowRun, nodeRun: NodeRun, from: number): void {
  const node = findOrThrow(run.graph.nodes, nodeRun.nodeId, "node");
  run.status = "running";
  nodeRun.status = "running";
  nodeRun.attempts += 1;
  nodeRun.agentRunId = null;
  nodeRun.durationMs = from - Date.parse(nodeRun.startedAt) + nodeDuration(node);
}

function completeStep(
  db: Database,
  run: StoredWorkflowRun,
  nodeRun: NodeRun,
  { branch, at }: { branch?: string; at: number },
): void {
  if (nodeRun.attempts <= extraRuns(run, nodeRun.nodeId, "loop")) {
    scheduleNextAttempt(run, nodeRun, at);
    return;
  }
  nodeRun.status = "success";
  nodeRun.durationMs = at - Date.parse(nodeRun.startedAt);
  run.status = "running";
  const visited = new Set([...run.nodes.map((item) => item.nodeId), ...run.pendingNodeIds]);
  const nextIds = run.graph.edges
    .filter((edge) => edge.source === nodeRun.nodeId && !visited.has(edge.target))
    .filter((edge) => !branch || edge.sourceHandle === branch)
    .map((edge) => edge.target);
  run.pendingNodeIds.push(...new Set(nextIds));
  startNextNode(db, run, at);
}

/** Runs the step again after a growing delay while a `retry` node allows it, else ends the run. */
function failStep(
  db: Database,
  run: StoredWorkflowRun,
  nodeRun: NodeRun,
  { message, canRetry, at }: { message: string; canRetry: boolean; at: number },
): void {
  const { attempts, nodeId } = nodeRun;
  if (canRetry && attempts <= extraRuns(run, nodeId, "retry")) {
    const delayMs = FIRST_RETRY_DELAY_MS * 2 ** (attempts - 1);
    nodeRun.detail = `Lần ${attempts} lỗi: ${message} Thử lại sau ${delayMs / 1000} giây.`;
    scheduleNextAttempt(run, nodeRun, at + delayMs);
    return;
  }
  nodeRun.status = "failed";
  nodeRun.detail = message;
  nodeRun.durationMs = at - Date.parse(nodeRun.startedAt);
  endRun(db, run, "failed", at);
}

function attemptStep(db: Database, run: StoredWorkflowRun, nodeRun: NodeRun, now: number): void {
  const node = findOrThrow(run.graph.nodes, nodeRun.nodeId, "node");
  const ticket = db.tickets.find((item) => item.id === run.ticketId) ?? null;
  const at = new Date(now).toISOString();
  let result;
  try {
    result = executeNode({ db, run, node, ticket, at });
  } catch (error) {
    if (!(error instanceof MockApiError)) throw error;
    // A conflict with the current state can pass later; wrong input or a missing record cannot.
    failStep(db, run, nodeRun, { message: error.message, canRetry: error.status === 409, at: now });
    return;
  }
  nodeRun.detail = result.detail;
  if (result.agentRunId) {
    nodeRun.agentRunId = result.agentRunId;
    return;
  }
  if (result.requiredApprovals) {
    nodeRun.requiredApprovals = result.requiredApprovals;
    nodeRun.status = "waiting";
    run.status = "waiting_approval";
    return;
  }
  completeStep(db, run, nodeRun, { branch: result.branch, at: now });
}

/** Follows the agent run behind the node. Returns true when the workflow moved. */
function followAgentRun(db: Database, run: StoredWorkflowRun, nodeRun: NodeRun): boolean {
  const agentRun = db.runs.find((item) => item.id === nodeRun.agentRunId);
  if (!agentRun || agentRun.status === "queued" || agentRun.status === "running") return false;
  if (agentRun.status === "waiting_approval") {
    if (nodeRun.status === "waiting") return false;
    nodeRun.status = "waiting";
    nodeRun.detail = `${agentRun.id} chờ phê duyệt`;
    run.status = "waiting_approval";
    return true;
  }
  const at = Math.max(Date.parse(agentRun.finishedAt ?? ""), Date.parse(nodeRun.startedAt));
  if (agentRun.status === "success") {
    run.confidence = agentRun.confidence;
    nodeRun.detail = agentRun.output?.summary ?? "";
    completeStep(db, run, nodeRun, { at });
    return true;
  }
  if (agentRun.status === "failed") {
    failStep(db, run, nodeRun, { message: agentRun.error ?? "", canRetry: true, at });
    return true;
  }
  nodeRun.status = "failed";
  nodeRun.detail = agentRun.error ?? "Lượt chạy của Agent đã bị hủy";
  endRun(db, run, "cancelled", at);
  return true;
}

function runDueStep(db: Database, run: StoredWorkflowRun, nodeRun: NodeRun, now: number): boolean {
  const dueAt = Date.parse(nodeRun.startedAt) + nodeRun.durationMs;
  if (nodeRun.status !== "running" || now < dueAt) return false;
  attemptStep(db, run, nodeRun, dueAt);
  return true;
}

/** Moves every open workflow run forward to `now`. Returns true when at least one changed. */
export function advanceWorkflowRuns(db: Database, now: number): boolean {
  let hasChanged = false;
  for (const run of db.workflowRuns) {
    const nodeRun = run.nodes.at(-1);
    if (run.finishedAt || !nodeRun) continue;
    const didMove = nodeRun.agentRunId
      ? followAgentRun(db, run, nodeRun)
      : runDueStep(db, run, nodeRun, now);
    hasChanged ||= didMove;
  }
  return hasChanged;
}

export function decideWorkflowRun(
  db: Database,
  run: StoredWorkflowRun,
  decision: { approved: boolean; reason: string },
  { actor, now }: { actor: Actor; now: number },
): void {
  const nodeRun = run.nodes.at(-1);
  if (run.status !== "waiting_approval" || !nodeRun || nodeRun.agentRunId) {
    throw new MockApiError(409, "NOT_WAITING", "Workflow không chờ phê duyệt ở bước này.");
  }
  if (!decision.approved) {
    nodeRun.status = "failed";
    nodeRun.detail = `${actor.name} từ chối: ${decision.reason}`;
    endRun(db, run, "cancelled", now);
    return;
  }
  const { approvedBy, requiredApprovals: levels } = nodeRun;
  // shortcut: people are told apart by name, compare ids once two colleagues can share a name.
  if (approvedBy.includes(actor.name)) {
    throw new MockApiError(
      409,
      "SAME_APPROVER",
      "Bạn đã duyệt cấp trước. Cấp này cần một người khác duyệt.",
    );
  }
  approvedBy.push(actor.name);
  if (approvedBy.length < levels) {
    const level = approvedBy.length + 1;
    nodeRun.detail = `Đang chờ cấp ${level} phê duyệt`;
    askForApproval(db, run, nodeRun.label, { level, levels, at: new Date(now).toISOString() });
    return;
  }
  nodeRun.detail = `${actor.name} đã phê duyệt`;
  completeStep(db, run, nodeRun, { at: now });
}
