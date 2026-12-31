import type { AgentRun, InputGuard, StepStatus, ToolId } from "./agent";
import type { Actor, EntityRef } from "./common";
import type { KnowledgeRef, Ticket, TicketPriority } from "./ticket";

/** A problem the decomposition agent can recognise inside a ticket. */
export type IssueKind =
  | "account_locked"
  | "password_reset"
  | "otp_missing"
  | "teams_access"
  | "onedrive_sync"
  | "mailbox_quota"
  | "license_request"
  | "newdms_login"
  | "dms_sync"
  | "dms_lookup"
  | "dms_outage"
  | "sap_access"
  | "sap_transaction"
  | "vpn_failure"
  | "network_slow"
  | "device_fault"
  | "app_error"
  | "unknown";

/** A change an agent can make in the simulated systems. */
export type ActionId =
  | "unlock_account"
  | "reset_password"
  | "resync_otp"
  | "reset_teams_session"
  | "relink_onedrive"
  | "raise_mailbox_quota"
  | "assign_license"
  | "reset_dms_session"
  | "rerun_dms_sync"
  | "refresh_vehicle"
  | "grant_sap_role"
  | "renew_vpn_certificate"
  | "restart_access_point";

export type RiskLevel = "low" | "medium" | "high";

export type AiStatus =
  | "not_started"
  | "queued"
  | "analyzing"
  | "decomposing"
  | "executing"
  | "verifying"
  | "partially_resolved"
  | "waiting_approval"
  | "waiting_input"
  | "human_required"
  | "completed"
  | "failed"
  | "paused"
  | "cancelled";

export type IssueStatus =
  | "pending"
  | "analyzing"
  | "processing"
  | "blocked"
  | "waiting_approval"
  | "waiting_input"
  | "verification_failed"
  /** Solved by an agent and confirmed by the verification agent. */
  | "resolved"
  | "escalated"
  | "human_in_progress"
  /** Finished by a technician. */
  | "completed";

export type AutomationTrigger =
  | "ticket_created"
  | "ticket_updated"
  | "ticket_reopened"
  | "ticket_assigned"
  | "ticket_priority_changed"
  | "ticket_sla_warning"
  | "ticket_comment_added"
  | "agent_execution_failed"
  | "approval_completed"
  | "manual";

export type EscalationReason =
  | "low_confidence"
  | "needs_expert"
  | "not_permitted"
  | "no_agent"
  | "agent_paused"
  | "execution_failed"
  | "verification_failed"
  | "approval_rejected"
  | "requester_asked"
  | "reopened"
  | "stopped"
  | "needs_check"
  | "blocked"
  | "loop_guard"
  | "sla_risk"
  | "critical"
  | "suspicious_input"
  | "tool_unavailable";

export interface AutomationEvent {
  id: string;
  kind: AutomationTrigger;
  ticketId: string;
  /** Changes made by agents or the system are logged but never start the process again. */
  source: Actor["type"];
  outcome: string;
  createdAt: string;
}

/** What an agent run is for inside the ticket process. */
export type JobPurpose =
  | "intake"
  | "classification"
  | "decomposition"
  | "knowledge"
  | "analysis"
  | "action"
  | "verification"
  | "resolution"
  | "routing";

export type StageKey =
  | "received"
  | "intake"
  | "classification"
  | "decomposition"
  | "dispatch"
  | "knowledge"
  | "action"
  | "verification"
  | "resolution"
  | "finish";

export interface ProcessStage {
  key: StageKey;
  status: StepStatus;
  detail: string;
}

export interface IssueApproval {
  id: string;
  /** `action`: policy asks for it. `review`: the agent is not confident enough to act alone. */
  kind: "action" | "review";
  status: "pending" | "approved" | "rejected";
  requestedAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  /** An approval is valid for a short time only; null until it is given. */
  expiresAt: string | null;
  reason: string;
}

export interface IssueAction {
  id: string;
  action: ActionId;
  tool: ToolId;
  agentName: string;
  runId: string;
  isSuccess: boolean;
  detail: string;
  createdAt: string;
}

export interface MatchCandidate {
  id: string;
  name: string;
  score: number;
}

/** Why a technician was picked, kept so the choice can be explained later. */
export interface TechnicianMatch {
  best: MatchCandidate | null;
  explanation: string;
  others: MatchCandidate[];
  excluded: { name: string; reason: string }[];
}

export interface IssueNote {
  author: string;
  content: string;
  createdAt: string;
}

export interface IssueRecord {
  id: string;
  ticketId: string;
  number: number;
  kind: IssueKind;
  title: string;
  description: string;
  categoryId: string;
  subcategory: string;
  priority: TicketPriority;
  requiredSkills: string[];
  /** Issues that have to be done first. */
  dependsOn: string[];
  status: IssueStatus;
  confidence: number | null;
  agentId: string | null;
  groupId: string | null;
  technicianId: string | null;
  missingData: string[];
  approval: IssueApproval | null;
  actions: IssueAction[];
  /** The planned change went through, so it must not run again before it is verified. */
  isActionDone: boolean;
  verification: { isPassed: boolean; detail: string; createdAt: string } | null;
  articles: KnowledgeRef[];
  similarTickets: KnowledgeRef[];
  resolution: string;
  escalation: { reason: EscalationReason; detail: string; createdAt: string } | null;
  nextAction: string;
  match: TechnicianMatch | null;
  triedAgentIds: string[];
  notes: IssueNote[];
  startedAt: string | null;
  finishedAt: string | null;
}

export interface TicketIssue extends IssueRecord {
  category: EntityRef;
  agent: EntityRef | null;
  group: EntityRef | null;
  technician: EntityRef | null;
}

export type HandoffStatus = "none" | "group_queue" | "waiting" | "accepted" | "completed";

/** What the ticket list shows about the process. */
export interface TicketAiSummary {
  status: AiStatus;
  issueCount: number;
  doneCount: number;
  currentAgent: string | null;
  confidence: number | null;
  handoff: HandoffStatus;
}

export interface TicketProcess {
  id: string;
  ticketId: string;
  trigger: AutomationTrigger;
  status: AiStatus;
  /** A technician took over; agents only work when asked. */
  isAssisting: boolean;
  isPaused: boolean;
  queuedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface Handoff {
  status: HandoffStatus;
  createdAt: string | null;
  owner: EntityRef | null;
  group: EntityRef | null;
  reasons: string[];
  match: TechnicianMatch | null;
  doneIssues: TicketIssue[];
  openIssues: TicketIssue[];
  agentNames: string[];
  references: KnowledgeRef[];
}

/** Everything the ticket page needs to follow and control the process. */
export interface TicketAutomation {
  process: TicketProcess;
  stages: ProcessStage[];
  issues: TicketIssue[];
  handoff: Handoff;
  events: AutomationEvent[];
  agentCount: number;
  confidence: number | null;
  /** What was hidden or suspicious in the requester's own words. */
  guard: InputGuard;
  /** All issues are done, so the ticket may move to resolved. */
  canConfirm: boolean;
}

export interface MatchWeights {
  skill: number;
  workload: number;
  availability: number;
  experience: number;
  sla: number;
}

export interface DemoFaults {
  agentError: boolean;
  toolTimeout: boolean;
  /** The tool answers "done" but the data does not change. */
  silentFailure: boolean;
}

export interface AutomationSettings {
  isEnabled: boolean;
  isPaused: boolean;
  speed: number;
  maxConcurrentTickets: number;
  maxConcurrentRuns: number;
  weights: MatchWeights;
  /** Hours before a resolved ticket closes by itself; null waits for a person. */
  autoCloseHours: number | null;
  faults: DemoFaults;
}

export interface QueuedTicket {
  ticketId: string;
  title: string;
  priority: TicketPriority;
  queuedAt: string;
}

export interface LiveRun extends AgentRun {
  issueTitle: string | null;
  currentStep: string;
  progress: number;
}

/** Circuit breaker of one tool: after repeated errors no agent calls it until `openUntil`. */
export interface ToolHealth {
  tool: ToolId;
  failureCount: number;
  openUntil: string | null;
}

export interface AutomationActivity {
  settings: AutomationSettings;
  queue: QueuedTicket[];
  runs: LiveRun[];
  /** Only tools that failed recently. */
  tools: ToolHealth[];
}

export interface AutomationMetrics {
  runningAgents: number;
  idleAgents: number;
  failingAgents: number;
  queuedTickets: number;
  fullyResolved: number;
  partiallyResolved: number;
  handedOff: number;
  /** Share of settled tickets that needed no person, 0 to 100. */
  automationRate: number | null;
  averageProcessingMs: number | null;
}

export interface DemoScenarioInfo {
  id: string;
  name: string;
  expected: string;
}

export interface MyWork {
  waiting: Ticket[];
  inProgress: Ticket[];
  issues: TicketIssue[];
  dueSoon: Ticket[];
  done: Ticket[];
}
