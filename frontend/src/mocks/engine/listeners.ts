import type { AgentTrigger, AgentType } from "@/types/agent";
import type { TicketRecord, TicketStatus } from "@/types/ticket";
import type { WorkflowGraph } from "@/types/workflow";

import type { Database } from "../database";
import { startRun } from "./agentRuns";
import { startWorkflowRun } from "./workflowRuns";

/** Ticket events that published workflows and standalone agents can listen to. */
export type ListenerEvent =
  | { kind: "ticket_created" }
  | { kind: "ticket_updated" }
  | { kind: "sla_warning" }
  | { kind: "status_changed"; status: TicketStatus };

/** Work the orchestrator does itself on a new ticket. */
const ORCHESTRATED_TYPES: ReadonlySet<AgentType> = new Set([
  "intake",
  "classification",
  "decomposition",
  "knowledge",
  "routing",
]);

function isTriggeredBy(graph: WorkflowGraph, event: ListenerEvent): boolean {
  const trigger = graph.nodes.find((node) => node.kind === event.kind);
  if (!trigger) return false;
  return event.kind !== "status_changed" || trigger.config.status === event.status;
}

function toAgentTrigger(event: ListenerEvent): AgentTrigger | null {
  if (event.kind === "ticket_created" || event.kind === "ticket_updated") return event.kind;
  return event.kind === "status_changed" && event.status === "closed" ? "ticket_closed" : null;
}

/**
 * Starts what listens to a ticket event: published workflows first, then active agents with the
 * same trigger that no started workflow already calls. When the orchestrator owns the ticket,
 * listeners that would repeat its work are left out.
 */
export function startListeners(
  db: Database,
  ticket: TicketRecord,
  event: ListenerEvent,
  options: { now: number; isOrchestrated?: boolean },
): void {
  const { now, isOrchestrated } = options;
  const orchestratedIds = new Set(
    db.agents
      .filter((agent) => isOrchestrated && ORCHESTRATED_TYPES.has(agent.type))
      .map((agent) => agent.id),
  );
  const calledAgentIds = new Set<string>(orchestratedIds);
  for (const workflow of db.workflows) {
    const live = workflow.versions.at(-1);
    if (workflow.status !== "published" || !live || !isTriggeredBy(live.graph, event)) continue;
    if (live.graph.nodes.some((node) => orchestratedIds.has(node.config.agentId))) continue;
    startWorkflowRun(db, {
      workflow,
      graph: live.graph,
      version: live.version,
      ticket,
      isTest: false,
      at: now,
    });
    for (const node of live.graph.nodes) calledAgentIds.add(node.config.agentId);
  }

  const agentTrigger = toAgentTrigger(event);
  if (!agentTrigger) return;
  const listeners = db.agents.filter(
    (agent) =>
      agent.status === "active" &&
      agent.config.trigger === agentTrigger &&
      !calledAgentIds.has(agent.id),
  );
  for (const agent of listeners) startRun(db, { agent, ticket, trigger: agentTrigger, at: now });
}
