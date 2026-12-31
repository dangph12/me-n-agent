import { inspectInput } from "@/automation/inputGuard";
import { TOOLS } from "@/lib/agentCatalog";
import { ACTIONS } from "@/lib/automationRules";
import type { AgentRecord, RunOutput, RunStep } from "@/types/agent";
import type { ActionId, JobPurpose } from "@/types/automation";
import type { TicketRecord } from "@/types/ticket";

import type { Database, RunPlan, StoredIssue } from "../database";
import { STEP_TEMPLATES, type StepTemplate } from "../engine/agentRuns";
import { nameOf } from "../engine/ticketChanges";
import { categoryKnowledge } from "../fixtures/catalog";
import { hashText } from "../random";
import { dependencies } from "./dependencies";
import { ticketText } from "./issueFactory";

/** One second of a simulated tool takes this long on screen, so a 30 s timeout stays watchable. */
const TOOL_SECOND_MS = 100;
const BASE_STEP_MS = 550;
const STEP_SPREAD_MS = 450;
const NO_LICENSE_LEFT = "Kho bản quyền đã hết license trống.";

export interface PlanInput {
  purpose: JobPurpose;
  agent: AgentRecord;
  ticket: TicketRecord;
  issue: StoredIssue | null;
}

export function diagnose(db: Database, issue: StoredIssue, ticket: TicketRecord) {
  const similar = db.tickets.filter(
    (item) =>
      issue.similarTickets.some((ref) => ref.id === item.id) &&
      (item.status === "resolved" || item.status === "closed"),
  );
  return dependencies.brain.diagnose({
    kind: issue.kind,
    text: issue.description,
    facts: {
      ...ticket,
      ...withoutBlanks(dependencies.brain.extract({ ...ticket, title: issue.description })),
    },
    hasKnowledge: issue.articles.length > 0,
    extraEvidence: issue.hasDeepSearch ? similar.length : 0,
  });
}

function withoutBlanks<Fields extends object>(fields: Fields): Partial<Fields> {
  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => Boolean(value)),
  ) as Partial<Fields>;
}

function stepsFor({ purpose, agent, ticket }: PlanInput, action: ActionId | null) {
  if (purpose === "action" && action) {
    const isIdentity = ACTIONS[action].tool === "manage_identity";
    const steps: StepTemplate[] = [
      isIdentity
        ? ["Xác minh danh tính người yêu cầu", null]
        : ["Kiểm tra quyền và dữ liệu đầu vào", null],
      [ACTIONS[action].label, ACTIONS[action].tool],
    ];
    return steps;
  }
  const steps = STEP_TEMPLATES[agent.type];
  if (purpose !== "intake" || ticket.attachments.length === 0) return steps;
  const ocr: StepTemplate = [`Nhận dạng chữ trong ${ticket.attachments.length} tệp đính kèm`, null];
  return [steps[0], ocr, ...steps.slice(1)];
}

function describeResult(db: Database, input: PlanInput): RunOutput {
  const { purpose, ticket, issue } = input;
  if (purpose === "intake") {
    const { vin, dealerCode, errorCode } = dependencies.brain.extract(ticket);
    const found = [vin, dealerCode, errorCode].filter(Boolean).length;
    return {
      summary: found > 0 ? `Trích xuất được ${found} mã dữ liệu.` : "Không có mã cần trích xuất.",
      findings: [
        { label: "Số VIN", value: vin || "Không có" },
        { label: "Mã đại lý", value: dealerCode || "Không có" },
        { label: "Mã lỗi", value: errorCode || "Không có" },
      ],
    };
  }
  if (purpose === "classification") {
    const { category, confidence, proposal } = dependencies.brain.classify(ticket);
    return {
      summary: `${category.name}, mục ${proposal.subcategory}, ưu tiên ${proposal.priority}.`,
      findings: [{ label: "Độ tin cậy", value: `${confidence}%` }],
    };
  }
  if (purpose === "decomposition") {
    const drafts = dependencies.brain.decompose(inspectInput(ticketText(ticket)).text);
    return {
      summary:
        drafts.length > 0
          ? `Tách thành ${drafts.length} vấn đề.`
          : "Nội dung chưa đủ rõ để xác định vấn đề.",
      findings: drafts.map((draft, index) => ({
        label: `Vấn đề ${index + 1}`,
        value: `${draft.title} (${nameOf(categoryKnowledge, draft.categoryId)})`,
      })),
    };
  }
  if (!issue) return { summary: "Tổng hợp kết quả các vấn đề đã xử lý.", findings: [] };
  if (purpose === "analysis") {
    const diagnosis = diagnose(db, issue, ticket);
    const action = diagnosis.action ? ACTIONS[diagnosis.action].label : "Cần kỹ thuật viên";
    return {
      summary: diagnosis.summary,
      findings: [
        { label: "Độ tin cậy", value: `${diagnosis.confidence}%` },
        { label: "Hành động đề xuất", value: action },
      ],
    };
  }
  const SUMMARIES: Partial<Record<JobPurpose, string>> = {
    knowledge: `Đã tra cứu bài hướng dẫn và ticket tương tự cho "${issue.title}".`,
    action: `Đã thực hiện hành động cho "${issue.title}".`,
    verification: `Đã đọc lại dữ liệu của "${issue.title}".`,
    routing: `Đã chấm điểm kỹ thuật viên cho "${issue.title}".`,
  };
  return { summary: SUMMARIES[purpose] ?? "", findings: [] };
}

interface Failure {
  message: string;
  isRetryable: boolean;
}

/** Outcome of the call this run makes, checked before it starts so the steps can show it. */
function findFailure(db: Database, input: PlanInput, action: ActionId | null): Failure | null {
  const { purpose, agent, issue } = input;
  const { faults } = db.automation;
  if (purpose === "analysis" && faults.agentError) {
    return { message: "Model trả về lỗi 503, tạm thời không phản hồi.", isRetryable: true };
  }
  if (purpose !== "action" || !action || !issue) return null;
  const latency = dependencies.tools.latency(db, { action, subject: issue.subject });
  if (faults.toolTimeout || latency > agent.config.timeoutSeconds) {
    return {
      message: `${TOOLS[ACTIONS[action].tool].label} không phản hồi sau ${agent.config.timeoutSeconds} giây.`,
      isRetryable: true,
    };
  }
  if (action === "assign_license" && db.licensesLeft <= 0) {
    return { message: NO_LICENSE_LEFT, isRetryable: false };
  }
  return null;
}

export function planJob(db: Database, input: PlanInput): RunPlan {
  const { agent, ticket, issue, purpose } = input;
  const { speed } = db.automation;
  const action = issue ? diagnose(db, issue, ticket).action : null;
  const failure = findFailure(db, input, action);
  const output = failure ? null : describeResult(db, input);
  const templates = stepsFor(input, action);
  const lastIndex = templates.length - 1;

  const steps = templates.map(([name, tool], index): RunStep => {
    if (tool && !agent.config.allowedTools.includes(tool)) {
      const detail = `Bỏ qua: chưa cấp quyền công cụ ${TOOLS[tool].label}`;
      return { name, tool, status: "skipped", durationMs: 0, detail };
    }
    const thinking = BASE_STEP_MS + (hashText(`${ticket.id}${issue?.id}${name}`) % STEP_SPREAD_MS);
    const isToolCall = purpose === "action" && index === lastIndex && action && issue;
    const seconds = isToolCall
      ? Math.min(
          dependencies.tools.latency(db, { action, subject: issue.subject }),
          agent.config.timeoutSeconds,
        )
      : 0;
    const durationMs = Math.round((thinking + seconds * TOOL_SECOND_MS) / speed);
    if (failure && index === lastIndex) {
      return { name, tool, status: "failed", durationMs, detail: failure.message };
    }
    const detail = index === lastIndex ? (output?.summary ?? "") : "Hoàn thành";
    return { name, tool, status: "success", durationMs, detail };
  });

  return {
    steps,
    output,
    proposal: null,
    confidence: null,
    error: failure?.message ?? null,
    isRetryable: failure?.isRetryable,
  };
}
