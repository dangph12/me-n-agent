import type { ActionId, IssueKind } from "@/types/automation";
import type { TicketFields, TicketPriority } from "@/types/ticket";

/** The text an agent reads. A ticket that has not been saved yet has no id. */
export type TicketText = Pick<TicketFields, "title" | "description" | "requesterId"> & {
  id?: string;
};

export interface Classification {
  /** With what usually causes and solves its tickets. */
  category: { id: string; name: string; causes: string[]; solution: string[] };
  confidence: number;
  proposal: Pick<
    TicketFields,
    "type" | "categoryId" | "subcategory" | "priority" | "businessUnitId"
  >;
}

export interface IssueDraft {
  kind: IssueKind;
  title: string;
  /** The part of the ticket that describes this problem. */
  description: string;
  categoryId: string;
  subcategory: string;
  priority: TicketPriority;
  requiredSkills: string[];
  dependsOnKinds: IssueKind[];
}

export interface DiagnosisInput {
  kind: IssueKind;
  text: string;
  /** Data already known about the ticket, by name. */
  facts: { vin: string; dealerCode: string; errorCode: string };
  hasKnowledge: boolean;
  /** Solved tickets that look alike, found by a wider search. */
  extraEvidence: number;
}

export interface Diagnosis {
  confidence: number;
  summary: string;
  missingData: string[];
  action: ActionId | null;
  resolution: string;
  nextAction: string;
}

/**
 * The part of the agents that reads language. The orchestrator only knows this contract, so a real
 * model can replace the simulated one without touching the rules or the screens.
 */
export interface AgentBrain {
  classify: (ticket: TicketText) => Classification;
  extract: (ticket: TicketText) => { vin: string; dealerCode: string; errorCode: string };
  decompose: (text: string) => IssueDraft[];
  diagnose: (input: DiagnosisInput) => Diagnosis;
  wantsHuman: (text: string) => boolean;
}

export interface ToolCall {
  action: ActionId;
  /** The account, vehicle or service the action works on. */
  subject: string;
}

/** Access to the systems agents act on. Reading is separate from acting, so results can be checked. */
export interface ToolGateway<Store> {
  /** Seconds the system needs to answer; Infinity when it never does. */
  latency: (store: Store, call: ToolCall) => number;
  execute: (store: Store, call: ToolCall, at: string) => string;
  read: (store: Store, call: ToolCall) => { isHealthy: boolean; detail: string };
}
