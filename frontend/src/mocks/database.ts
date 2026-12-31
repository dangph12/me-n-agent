import type {
  AgentRecord,
  AgentRun,
  AgentVersion,
  HumanFeedback,
  RunOutput,
  RunStep,
} from "@/types/agent";
import type {
  AutomationEvent,
  AutomationSettings,
  IssueRecord,
  JobPurpose,
  TicketProcess,
  ToolHealth,
} from "@/types/automation";
import type {
  AppNotification,
  KnowledgeArticle,
  Technician,
  TechnicianAvailability,
} from "@/types/common";
import type { DemoScenario } from "@/types/statistics";
import type {
  TicketAnalysis,
  TicketComment,
  TicketHistoryEntry,
  TicketProposal,
  TicketRecord,
  TicketTask,
  Worklog,
} from "@/types/ticket";
import type { Workflow, WorkflowGraph, WorkflowRun } from "@/types/workflow";

export interface RunPlan {
  steps: RunStep[];
  output: RunOutput | null;
  proposal: TicketProposal | null;
  confidence: number | null;
  error: string | null;
  isRetryable?: boolean;
}

export interface StoredRun extends AgentRun {
  /** Precomputed result, revealed step by step as time passes. Never sent to the client. */
  plan: RunPlan | null;
}

export interface StoredWorkflowRun extends WorkflowRun {
  graph: WorkflowGraph;
  pendingNodeIds: string[];
  confidence: number | null;
}

export type ProcessPhase =
  | "queued"
  | "intake"
  | "classification"
  | "decomposition"
  | "issues"
  | "resolution"
  | "closed"
  | "cancelled";

export interface StoredProcess extends TicketProcess {
  phase: ProcessPhase;
  confidence: number | null;
  /** The process itself broke down, not only one issue. */
  hasFailed: boolean;
  /** The technical group already heard about this urgent ticket. */
  isGroupAlerted: boolean;
  acceptedAt: string | null;
}

export interface StoredIssue extends IssueRecord {
  processId: string;
  /** Account, vehicle or service the agent works on. */
  subject: string;
  questionCount: number;
  /** Runs left before a person has to look; refilled when a person asks the agents again. */
  runBudget: number;
  hasDeepSearch: boolean;
  isHandoffSent: boolean;
}

/** Work that waits for a free agent. Together with `processes` it is the checkpoint of the engine. */
export interface Job {
  processId: string;
  ticketId: string;
  issueId: string | null;
  purpose: JobPurpose;
  agentId: string;
}

export interface SystemState {
  isHealthy: boolean;
  value: string;
  updatedAt: string;
}

export interface Database {
  schemaVersion: number;
  /** Last number used for each id prefix. */
  sequences: Record<string, number>;
  scenario: DemoScenario;
  tickets: TicketRecord[];
  comments: TicketComment[];
  history: TicketHistoryEntry[];
  tasks: TicketTask[];
  worklogs: Worklog[];
  analyses: Record<string, TicketAnalysis>;
  agents: AgentRecord[];
  agentVersions: AgentVersion[];
  runs: StoredRun[];
  workflows: Workflow[];
  workflowRuns: StoredWorkflowRun[];
  articles: KnowledgeArticle[];
  notifications: AppNotification[];
  technicians: Technician[];
  currentTechnicianId: string;
  automation: AutomationSettings;
  processes: StoredProcess[];
  issues: StoredIssue[];
  jobs: Job[];
  events: AutomationEvent[];
  /** State of the simulated systems, by action and subject. */
  systems: Record<string, SystemState>;
  licensesLeft: number;
  toolHealth: ToolHealth[];
  feedback: HumanFeedback[];
  /** What the last demo scenario switched off, so the next one starts from a clean setup. */
  scenarioUndo: {
    technicians: { id: string; availability: TechnicianAvailability }[];
    agentIds: string[];
  };
}

const FIRST_NUMBER = 1000;

export function nextId(db: Database, prefix: string): string {
  const number = (db.sequences[prefix] ?? FIRST_NUMBER) + 1;
  db.sequences[prefix] = number;
  return `${prefix}-${number}`;
}
