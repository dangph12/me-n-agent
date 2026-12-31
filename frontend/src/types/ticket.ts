import type { TicketAiSummary } from "./automation";
import type { Actor, EntityRef, Requester } from "./common";

export type TicketType = "incident" | "service_request";

export type TicketStatus =
  | "new"
  | "open"
  | "in_progress"
  | "pending"
  | "waiting_approval"
  | "waiting_third_party"
  | "resolved"
  | "closed"
  | "cancelled";

export type TicketPriority = "P1" | "P2" | "P3" | "P4";

export type SlaState = "on_track" | "warning" | "breached" | "paused" | "met" | "missed";

export interface Attachment {
  name: string;
  size: number;
}

/** Fields a person (or an agent proposal) can write directly. */
export interface TicketFields {
  title: string;
  description: string;
  type: TicketType;
  requesterId: string;
  businessUnitId: string;
  categoryId: string;
  subcategory: string;
  priority: TicketPriority;
  groupId: string | null;
  technicianId: string | null;
  vin: string;
  dealerCode: string;
  errorCode: string;
  tags: string[];
  attachments: Attachment[];
}

export interface TicketRecord extends TicketFields {
  id: string;
  status: TicketStatus;
  agentId: string | null;
  followerIds: string[];
  relatedIds: string[];
  mergedIntoId: string | null;
  resolution: string;
  createdAt: string;
  updatedAt: string;
  slaDueAt: string;
  slaPausedAt: string | null;
  slaWarned: boolean;
  resolvedAt: string | null;
  /** Fields a person has edited; an autonomous agent never overwrites them. */
  manualFields: (keyof TicketProposal)[];
}

/** What the API returns: the record joined with the entities it points at. */
export interface Ticket extends TicketRecord {
  requester: Requester;
  businessUnit: EntityRef;
  category: EntityRef;
  group: EntityRef | null;
  technician: EntityRef | null;
  agent: EntityRef | null;
  slaState: SlaState;
  handledByAgent: boolean;
  /** Agent or workflow runs that are still moving; the UI polls while this is above zero. */
  activeRunCount: number;
  ai: TicketAiSummary;
}

export interface TicketDetail extends Ticket {
  analysis: TicketAnalysis | null;
  followers: EntityRef[];
  relatedTickets: TicketLink[];
  mergedTickets: TicketLink[];
}

export interface TicketLink {
  id: string;
  title: string;
  status: TicketStatus;
}

export interface TicketComment {
  id: string;
  ticketId: string;
  author: Actor;
  visibility: "public" | "internal";
  content: string;
  createdAt: string;
}

export interface TicketHistoryEntry {
  id: string;
  ticketId: string;
  actor: Actor;
  action: string;
  detail: string;
  createdAt: string;
}

export interface TicketTask {
  id: string;
  ticketId: string;
  title: string;
  done: boolean;
  createdAt: string;
}

export interface Worklog {
  id: string;
  ticketId: string;
  technicianName: string;
  minutes: number;
  note: string;
  createdAt: string;
}

/** Ticket fields an agent is allowed to propose changing. */
export type TicketProposal = Partial<
  Pick<
    TicketFields,
    | "type"
    | "businessUnitId"
    | "categoryId"
    | "subcategory"
    | "priority"
    | "groupId"
    | "technicianId"
    | "vin"
    | "dealerCode"
    | "errorCode"
  >
>;

export interface KnowledgeRef {
  id: string;
  title: string;
}

export interface TicketAnalysis {
  runId: string;
  analyzedAt: string;
  confidence: number;
  summary: string;
  proposal: TicketProposal;
  similarTickets: TicketLink[];
  articles: KnowledgeRef[];
  causes: string[];
  solution: string[];
  replyDraft: string;
  jira: { title: string; reason: string } | null;
}

export type TicketMetricKey =
  | "total"
  | "new"
  | "in_progress"
  | "pending"
  | "waiting_approval"
  | "sla_warning"
  | "sla_breached"
  | "resolved"
  | "agent_handled";

export type TicketMetrics = Record<TicketMetricKey, number>;

export type TicketSortKey =
  | "id"
  | "title"
  | "priority"
  | "status"
  | "slaDueAt"
  | "createdAt"
  | "updatedAt";

/** Quick filters on how far the agents got with a ticket. */
export type AiFilter =
  | "processing"
  | "resolved"
  | "partial"
  | "needs_human"
  | "handed_off"
  | "waiting_approval"
  | "failed";

export interface TicketFilters {
  q?: string;
  type?: TicketType;
  status?: TicketStatus[];
  priority?: TicketPriority[];
  businessUnitId?: string;
  categoryId?: string;
  groupId?: string;
  technicianId?: string;
  agentId?: string;
  sla?: SlaState;
  unassigned?: boolean;
  handledByAgent?: boolean;
  ai?: AiFilter;
  /** Tickets owned by the current technician or holding an issue assigned to them. */
  mine?: boolean;
  from?: string;
  to?: string;
}

export interface TicketListParams extends TicketFilters {
  sort?: TicketSortKey;
  order?: "asc" | "desc";
  page?: number;
  pageSize?: number;
}

export type BulkAction =
  | { action: "assign"; technicianId: string }
  | { action: "status"; status: TicketStatus; resolution?: string }
  | { action: "priority"; priority: TicketPriority }
  | { action: "merge"; targetId: string };

export interface BulkResult {
  updated: string[];
  skipped: { id: string; reason: string }[];
}
