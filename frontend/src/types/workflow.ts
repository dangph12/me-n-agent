import type { StepStatus } from "./agent";

export type NodeCategory =
  | "trigger"
  | "agent"
  | "ai"
  | "logic"
  | "approval"
  | "action"
  | "notification";

export type NodeKind =
  | "ticket_created"
  | "ticket_updated"
  | "status_changed"
  | "email_received"
  | "webhook_received"
  | "sla_warning"
  | "scheduled"
  | "manual"
  | "run_agent"
  | "ocr"
  | "data_extraction"
  | "classification"
  | "summarization"
  | "knowledge_search"
  | "response_generation"
  | "confidence_scoring"
  | "if_else"
  | "switch"
  | "delay"
  | "retry"
  | "loop"
  | "condition"
  | "manager_approval"
  | "pl_approval"
  | "cab_approval"
  | "multi_level_approval"
  | "create_ticket"
  | "update_ticket"
  | "assign_ticket"
  | "merge_ticket"
  | "create_task"
  | "create_jira"
  | "create_change"
  | "close_ticket"
  | "publish_article"
  | "send_email"
  | "send_teams"
  | "send_in_app"
  | "send_sms";

export interface WorkflowNodeData {
  id: string;
  kind: NodeKind;
  label: string;
  position: { x: number; y: number };
  config: Record<string, string>;
}

export interface WorkflowEdgeData {
  id: string;
  source: string;
  target: string;
  /** Branch the edge leaves from, for nodes with more than one output. */
  sourceHandle: string | null;
}

export interface WorkflowGraph {
  nodes: WorkflowNodeData[];
  edges: WorkflowEdgeData[];
}

export type WorkflowStatus = "draft" | "published" | "disabled";

export interface WorkflowVersion {
  version: number;
  publishedAt: string;
  publishedBy: string;
  graph: WorkflowGraph;
}

export interface Workflow {
  id: string;
  name: string;
  description: string;
  status: WorkflowStatus;
  /** Graph being edited; live runs use the latest entry in `versions`. */
  draft: WorkflowGraph;
  versions: WorkflowVersion[];
  updatedAt: string;
}

export interface WorkflowSummary extends Omit<Workflow, "draft" | "versions"> {
  version: number;
  nodeCount: number;
  runCount: number;
  agentIds: string[];
  /** Agents the workflow calls that cannot take new runs right now. */
  unavailableAgents: string[];
}

export type WorkflowRunStatus = "running" | "waiting_approval" | "success" | "failed" | "cancelled";

export interface NodeRun {
  nodeId: string;
  label: string;
  status: StepStatus;
  startedAt: string;
  durationMs: number;
  detail: string;
  agentRunId: string | null;
  /** How often the step ran, more than one after a retry or in a loop. */
  attempts: number;
  /** People who approved so far, and how many have to. Zero for steps without approval. */
  approvedBy: string[];
  requiredApprovals: number;
}

export interface WorkflowRun {
  id: string;
  workflowId: string;
  workflowName: string;
  version: number;
  ticketId: string | null;
  isTest: boolean;
  /** The failed run this one continues. */
  rerunOfId: string | null;
  status: WorkflowRunStatus;
  startedAt: string;
  finishedAt: string | null;
  nodes: NodeRun[];
}

export interface ValidationIssue {
  nodeId: string | null;
  message: string;
}
