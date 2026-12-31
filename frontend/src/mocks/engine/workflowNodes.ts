import { isFinished } from "@/lib/ticketRules";
import { NODE_DEFINITIONS } from "@/lib/workflowRules";
import type { TicketRecord } from "@/types/ticket";
import type { NodeKind, WorkflowNodeData } from "@/types/workflow";

import { dependencies } from "../automation/dependencies";
import { type Database, nextId, type StoredWorkflowRun } from "../database";
import { findOrThrow, MockApiError } from "../errors";
import { groups } from "../fixtures/people";
import { assertCanRun, planRun, startRun } from "./agentRuns";
import {
  findArticles,
  findSimilarTickets,
  findTechnician,
  routeTicket,
  withoutSecrets,
} from "./analysis";
import {
  addHistory,
  assignTechnician,
  changeStatus,
  nameOf,
  notify,
  SYSTEM_ACTOR,
} from "./ticketChanges";

interface NodeContext {
  db: Database;
  run: StoredWorkflowRun;
  node: WorkflowNodeData;
  ticket: TicketRecord | null;
  at: string;
}

interface NodeResult {
  detail: string;
  branch?: string;
  /** How many people have to approve before the workflow can go on. */
  requiredApprovals?: number;
  /** Agent run the node hands over to; the node finishes together with it. */
  agentRunId?: string;
}

type NodeExecutor = (context: NodeContext) => NodeResult;

function requireTicket(ticket: TicketRecord | null): TicketRecord {
  if (!ticket) throw new MockApiError(422, "TICKET_REQUIRED", "Bước này cần một ticket.");
  return ticket;
}

const startNode: NodeExecutor = ({ ticket }) => ({
  detail: ticket ? `Nhận ${ticket.id}: ${ticket.title}` : "Đã kích hoạt",
});

/** Steps whose outside system is not simulated beyond a line in the log. */
function logOnly(describe: (context: NodeContext) => string): NodeExecutor {
  return (context) => ({ detail: describe(context) });
}

export function askForApproval(
  db: Database,
  run: StoredWorkflowRun,
  label: string,
  { level, levels, at }: { level: number; levels: number; at: string },
): void {
  notify(
    db,
    {
      kind: "approval",
      title: `Workflow chờ phê duyệt: ${label}${levels > 1 ? ` (cấp ${level}/${levels})` : ""}`,
      message: run.workflowName,
      ticketId: run.ticketId,
      workflowId: run.workflowId,
    },
    at,
  );
}

function waitForApproval(levels: number): NodeExecutor {
  return ({ db, run, node, at }) => {
    if (run.isTest) return { detail: "Chạy thử: xem như đã phê duyệt" };
    askForApproval(db, run, node.label, { level: 1, levels, at });
    return { detail: "Đang chờ phê duyệt", requiredApprovals: levels };
  };
}

const announce: NodeExecutor = ({ db, run, node, ticket, at }) => {
  const channel = NODE_DEFINITIONS[node.kind].label;
  if (run.isTest) return { detail: `Chạy thử: sẽ gửi "${node.config.message}"` };
  notify(
    db,
    {
      kind: "workflow",
      title: `${channel}: ${node.config.message}`,
      message: ticket ? `${ticket.id} ${ticket.title}` : run.workflowName,
      ticketId: run.ticketId,
      workflowId: run.workflowId,
    },
    at,
  );
  return { detail: `Đã ghi nhận thông báo: ${node.config.message}` };
};

/** Same rule `findTechnician` applies to new assignees: busy people still keep their tickets. */
function findOnDuty(db: Database, technicianId: string | null) {
  return db.technicians.find(
    ({ id, onShift, availability }) =>
      id === technicianId && onShift && availability !== "on_leave" && availability !== "offline",
  );
}

const CONDITION_CHECKS: Record<string, (ticket: TicketRecord, db: Database) => boolean> = {
  ticket_unfinished: (ticket) => !isFinished(ticket.status),
  has_technician: (ticket) => ticket.technicianId !== null,
  technician_available: (ticket, db) => findOnDuty(db, ticket.technicianId) !== undefined,
  is_incident: (ticket) => ticket.type === "incident",
};

function describeBranch(isTrue: boolean): NodeResult {
  return { detail: isTrue ? "Kết quả: Đúng" : "Kết quả: Sai", branch: isTrue ? "yes" : "no" };
}

const assignTicket: NodeExecutor = ({ db, run, ticket: maybeTicket, at }) => {
  const ticket = requireTicket(maybeTicket);
  const current = findOnDuty(db, ticket.technicianId);
  if (current) return { detail: `Giữ nguyên ${current.name}, đang trong ca` };
  // Looked up through the steps: a rerun keeps steps whose agent runs belong to the failed run.
  const waitingRun = db.runs.find(
    (item) =>
      item.proposalState === "pending" && run.nodes.some((step) => step.agentRunId === item.id),
  );
  if (waitingRun) return { detail: `Để kỹ thuật viên xác nhận đề xuất ${waitingRun.id}` };
  const groupId = ticket.groupId ?? routeTicket(db, ticket).groupId;
  const technician = findTechnician(db, groupId, ticket.priority, ticket.technicianId);
  if (!technician) return { detail: `Nhóm ${nameOf(groups, groupId)} không còn người nhận` };
  if (run.isTest) return { detail: `Chạy thử: sẽ gán cho ${technician.name}` };
  assignTechnician(db, ticket, technician.id, {
    actor: SYSTEM_ACTOR,
    at,
    reason: run.workflowName,
  });
  return { detail: `Đã gán cho ${technician.name}` };
};

const createTask: NodeExecutor = ({ db, run, node, ticket: maybeTicket, at }) => {
  const ticket = requireTicket(maybeTicket);
  if (run.isTest) return { detail: `Chạy thử: sẽ tạo "${node.config.title}"` };
  db.tasks.push({
    id: nextId(db, "CV"),
    ticketId: ticket.id,
    title: node.config.title,
    done: false,
    createdAt: at,
  });
  return { detail: `Đã tạo công việc "${node.config.title}"` };
};

const closeTicket: NodeExecutor = ({ db, run, ticket: maybeTicket, at }) => {
  const ticket = requireTicket(maybeTicket);
  if (ticket.status !== "resolved") {
    return { detail: "Bỏ qua: chỉ đóng ticket đã xử lý" };
  }
  if (run.isTest) return { detail: "Chạy thử: sẽ đóng ticket" };
  changeStatus(db, ticket, "closed", { actor: SYSTEM_ACTOR, at, reason: run.workflowName });
  return { detail: "Đã đóng ticket" };
};

const publishArticle: NodeExecutor = ({ db, run, ticket, at }) => {
  const article = db.articles.find((item) => item.sourceTicketId === ticket?.id);
  if (!article) return { detail: "Không có bài nháp để xuất bản" };
  if (run.isTest) return { detail: `Chạy thử: sẽ xuất bản ${article.id}` };
  article.status = "published";
  article.updatedAt = at;
  return { detail: `Đã xuất bản ${article.id}: ${article.title}` };
};

const recordNote =
  (note: string): NodeExecutor =>
  ({ db, run, node, ticket: maybeTicket, at }) => {
    const ticket = requireTicket(maybeTicket);
    if (run.isTest) return { detail: `Chạy thử: ${note.toLowerCase()}` };
    addHistory(
      db,
      ticket.id,
      { actor: SYSTEM_ACTOR, action: node.label, detail: `${note} (${run.workflowName})` },
      at,
    );
    return { detail: note };
  };

/** Starts a real agent run, or previews its result during a test. */
const runAgent: NodeExecutor = ({ db, run, node, ticket, at }) => {
  const agent = findOrThrow(db.agents, node.config.agentId, "agent");
  assertCanRun(agent);
  const now = Date.parse(at);
  if (run.isTest) {
    const plan = planRun(db, agent, ticket, "success", now);
    run.confidence = plan.confidence;
    return { detail: `Chạy thử: ${plan.output?.summary ?? ""}` };
  }
  const { id } = startRun(db, {
    agent,
    ticket,
    trigger: agent.config.trigger,
    workflowRunId: run.id,
    at: now,
  });
  return { detail: `Đang chạy ${id}`, agentRunId: id };
};

const NODE_EXECUTORS: Record<NodeKind, NodeExecutor> = {
  ticket_created: startNode,
  ticket_updated: startNode,
  status_changed: startNode,
  email_received: startNode,
  webhook_received: startNode,
  sla_warning: startNode,
  scheduled: startNode,
  manual: startNode,
  run_agent: runAgent,
  ocr: logOnly(({ ticket }) => `Đã đọc ${ticket?.attachments.length ?? 0} tệp đính kèm`),
  data_extraction: logOnly(({ ticket }) => {
    const values = Object.values(dependencies.brain.extract(requireTicket(ticket))).filter(Boolean);
    return values.length > 0 ? `Nhận diện: ${values.join(", ")}` : "Không có mã cần trích xuất";
  }),
  classification: ({ run, ticket }) => {
    const { category, confidence } = dependencies.brain.classify(requireTicket(ticket));
    run.confidence = confidence;
    return { detail: `${category.name}, độ tin cậy ${confidence}%` };
  },
  summarization: logOnly(({ ticket }) => {
    const { resolution, title } = withoutSecrets(requireTicket(ticket));
    return resolution || `Tóm tắt: ${title}`;
  }),
  knowledge_search: logOnly(({ db, ticket }) => {
    const source = requireTicket(ticket);
    const articles = findArticles(
      db,
      dependencies.brain.classify(source).category.id,
      source.title,
    );
    return `Tìm thấy ${articles.length} bài hướng dẫn`;
  }),
  response_generation: logOnly(({ db, ticket }) => {
    const source = requireTicket(ticket);
    const { category } = dependencies.brain.classify(source);
    const similar = findSimilarTickets(db, source, category.id);
    return `${category.solution[0]} (tham khảo ${similar.length} ticket tương tự)`;
  }),
  confidence_scoring: ({ run, ticket }) => {
    run.confidence = dependencies.brain.classify(requireTicket(ticket)).confidence;
    return { detail: `Độ tin cậy ${run.confidence}%` };
  },
  if_else: ({ run, node }) => {
    const confidence = run.confidence ?? 0;
    const threshold = Number(node.config.threshold);
    const isEnough = confidence >= threshold;
    return {
      detail: `Độ tin cậy ${confidence}% ${isEnough ? "đạt" : "dưới"} ngưỡng ${threshold}%`,
      branch: isEnough ? "yes" : "no",
    };
  },
  switch: ({ ticket }) => {
    const { type } = requireTicket(ticket);
    return { detail: type === "incident" ? "Rẽ nhánh sự cố" : "Rẽ nhánh yêu cầu", branch: type };
  },
  delay: logOnly(({ node }) => `Đã chờ ${node.config.seconds} giây`),
  retry: logOnly(({ node }) => `Bước kế tiếp được thử lại tối đa ${node.config.times} lần nếu lỗi`),
  loop: logOnly(({ node }) => `Bước kế tiếp sẽ chạy ${node.config.times} lần`),
  condition: ({ db, node, ticket }) => {
    const check = CONDITION_CHECKS[node.config.check];
    if (!check) throw new MockApiError(422, "UNKNOWN_CONDITION", "Điều kiện chưa được chọn.");
    return describeBranch(check(requireTicket(ticket), db));
  },
  manager_approval: waitForApproval(1),
  pl_approval: waitForApproval(1),
  cab_approval: waitForApproval(1),
  multi_level_approval: waitForApproval(2),
  create_ticket: recordNote("Đã ghi nhận yêu cầu tạo ticket liên quan"),
  update_ticket: recordNote("Đã cập nhật ticket"),
  assign_ticket: assignTicket,
  merge_ticket: recordNote("Đã đánh dấu cần kiểm tra ticket trùng"),
  create_task: createTask,
  create_jira: recordNote("Đã ghi nhận Jira Issue giả lập"),
  create_change: recordNote("Đã ghi nhận yêu cầu thay đổi giả lập"),
  close_ticket: closeTicket,
  publish_article: publishArticle,
  send_email: announce,
  send_teams: announce,
  send_in_app: announce,
  send_sms: announce,
};

/** Does the work of one node. Throws `MockApiError` when the node fails. */
export function executeNode(context: NodeContext): NodeResult {
  return NODE_EXECUTORS[context.node.kind](context);
}
