import type { ActionId, AutomationTrigger, IssueKind, JobPurpose } from "./automation";
import type { TicketProposal } from "./ticket";

export type AgentType =
  | "intake"
  | "classification"
  | "knowledge"
  | "routing"
  | "copilot"
  | "change"
  | "knowledge_generation"
  | "analytics"
  | "decomposition"
  | "identity"
  | "microsoft365"
  | "newdms"
  | "sap"
  | "infrastructure"
  | "application"
  | "resolution"
  | "verification";

export type AgentStatus = "draft" | "active" | "paused" | "error" | "archived";

export type ExecutionMode = "copilot" | "autonomous" | "human_in_the_loop";

export type AgentTrigger =
  | "ticket_created"
  | "ticket_updated"
  | "ticket_closed"
  | "schedule"
  | "manual";

export type FallbackAction = "assign_human" | "leave_suggestion" | "stop";

export type ToolId =
  | "search_ticket"
  | "update_ticket"
  | "assign_ticket"
  | "merge_ticket"
  | "search_knowledge"
  | "lookup_newdms"
  | "lookup_sap"
  | "check_schedule"
  | "create_jira"
  | "create_change"
  | "send_email"
  | "send_teams"
  | "request_approval"
  | "manage_identity"
  | "manage_m365"
  | "manage_newdms"
  | "manage_sap"
  | "manage_network"
  | "read_system";

export interface AgentConfig {
  systemInstructions: string;
  provider: string;
  model: string;
  temperature: number;
  maxTokens: number;
  confidenceThreshold: number;
  retryCount: number;
  timeoutSeconds: number;
  trigger: AgentTrigger;
  inputSchema: string;
  outputSchema: string;
  allowedTools: ToolId[];
  approvalRequired: boolean;
  fallbackAction: FallbackAction;
  /** Lets the orchestrator call this agent without a person starting it. */
  autoRun: boolean;
  /** Below this confidence the agent stops; between it and `confidenceThreshold` a person reviews. */
  reviewThreshold: number;
  maxConcurrentRuns: number;
  /** Empty means every category. */
  supportedCategoryIds: string[];
  supportedKinds: IssueKind[];
  allowedActions: ActionId[];
  fallbackAgentId: string | null;
  escalationGroupId: string | null;
  verificationRequired: boolean;
}

/** Everything that is versioned and editable on an agent. */
export interface AgentDefinition {
  name: string;
  description: string;
  type: AgentType;
  responsibilities: string[];
  executionMode: ExecutionMode;
  config: AgentConfig;
}

export interface AgentRecord extends AgentDefinition {
  id: string;
  status: AgentStatus;
  version: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentStats {
  totalRuns: number;
  ticketsHandled: number;
  /** Null when no run has finished yet, so the UI does not show a misleading 0%. */
  successRate: number | null;
  averageDurationMs: number | null;
  failedRuns: number;
  waitingRuns: number;
  lastRunAt: string | null;
}

export interface Agent extends AgentRecord {
  stats: AgentStats;
}

export interface AgentVersion {
  id: string;
  agentId: string;
  version: number;
  note: string;
  createdAt: string;
  createdBy: string;
  definition: AgentDefinition;
}

export type RunStatus =
  | "queued"
  | "running"
  | "success"
  | "failed"
  | "waiting_approval"
  | "cancelled";

export type StepStatus = "queued" | "running" | "success" | "failed" | "waiting" | "skipped";

export interface RunStep {
  name: string;
  tool: ToolId | null;
  status: StepStatus;
  durationMs: number;
  detail: string;
}

export interface RunOutput {
  summary: string;
  findings: { label: string; value: string }[];
}

/** Outcome picked before a simulated run starts. */
export type RunScenario = "success" | "low_confidence" | "model_timeout" | "tool_error";

export type ProposalState = "pending" | "applied" | "rejected";

/** What the guard found in the text before an agent could read it. */
export interface InputGuard {
  /** Kinds of personal data that were hidden. */
  masked: string[];
  /** The text tries to give the agent instructions. */
  isSuspicious: boolean;
}

export interface HumanFeedback {
  id: string;
  agentId: string;
  ticketId: string;
  /** What was corrected, as people read it: "Danh mục", "Ưu tiên", "Hành động". */
  field: string;
  predicted: string;
  corrected: string;
  actorName: string;
  createdAt: string;
}

export interface AgentRun {
  id: string;
  agentId: string;
  agentName: string;
  ticketId: string | null;
  workflowRunId: string | null;
  /** Set when the orchestrator started the run. */
  processId: string | null;
  issueId: string | null;
  purpose: JobPurpose | null;
  trigger: AgentTrigger | AutomationTrigger;
  isTest: boolean;
  status: RunStatus;
  /** Personal data is already hidden here. */
  input: string;
  guard: InputGuard;
  output: RunOutput | null;
  proposal: TicketProposal | null;
  proposalState: ProposalState | null;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
  confidence: number | null;
  error: string | null;
  previousErrors: string[];
  retryCount: number;
  steps: RunStep[];
}

export interface AgentOverview {
  total: number;
  active: number;
  paused: number;
  draft: number;
  totalRuns: number;
  successRate: number | null;
  ticketsHandled: number;
  averageDurationMs: number | null;
  failedRuns: number;
  waitingRuns: number;
}

export type AgentSortKey = "name" | "updatedAt" | "totalRuns" | "successRate";

export interface AgentListParams {
  q?: string;
  status?: AgentStatus;
  executionMode?: ExecutionMode;
  type?: AgentType;
  sort?: AgentSortKey;
  order?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export interface RunListParams {
  agentId?: string;
  ticketId?: string;
  status?: RunStatus;
  page?: number;
  pageSize?: number;
}
