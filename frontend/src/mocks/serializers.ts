import { isRunLive } from "@/lib/agentCatalog";
import { getSlaState } from "@/lib/ticketRules";
import { NODE_DEFINITIONS } from "@/lib/workflowRules";
import type { Agent, AgentRecord, AgentRun, AgentStats } from "@/types/agent";
import type { Ticket, TicketDetail, TicketLink, TicketRecord } from "@/types/ticket";
import type { Workflow, WorkflowRun, WorkflowSummary } from "@/types/workflow";

import { toAiSummary } from "./automation/views";
import type { Database, StoredRun, StoredWorkflowRun } from "./database";
import { onlyChanges } from "./engine/analysis";
import { findOrThrow } from "./errors";
import { categoryKnowledge } from "./fixtures/catalog";
import { businessUnits, groups, requesters, technicians } from "./fixtures/people";

function toRef(items: { id: string; name: string }[], id: string | null) {
  const item = items.find((candidate) => candidate.id === id);
  return item ? { id: item.id, name: item.name } : null;
}

export function toRun({ plan: _plan, ...run }: StoredRun): AgentRun {
  return run;
}

export function toWorkflowRun(run: StoredWorkflowRun): WorkflowRun {
  const { graph: _graph, pendingNodeIds: _pending, confidence: _confidence, ...visible } = run;
  return visible;
}

export function toTicket(db: Database, ticket: TicketRecord, now: number): Ticket {
  const runs = db.runs.filter((run) => run.ticketId === ticket.id && !run.isTest);
  const liveRuns = runs.filter((run) => isRunLive(run.status)).length;
  const liveWorkflows = db.workflowRuns.filter(
    (run) => run.ticketId === ticket.id && run.status === "running" && !run.isTest,
  ).length;
  return {
    ...ticket,
    requester: findOrThrow(requesters, ticket.requesterId, "người yêu cầu"),
    businessUnit: toRef(businessUnits, ticket.businessUnitId) ?? businessUnits[0],
    category: toRef(categoryKnowledge, ticket.categoryId) ?? categoryKnowledge[0],
    group: toRef(groups, ticket.groupId),
    technician: toRef(technicians, ticket.technicianId),
    agent: toRef(db.agents, ticket.agentId),
    slaState: getSlaState(ticket, now),
    handledByAgent: runs.some((run) => run.status === "success"),
    activeRunCount: liveRuns + liveWorkflows,
    ai: toAiSummary(db, ticket.id),
  };
}

function toLink({ id, title, status }: TicketRecord): TicketLink {
  return { id, title, status };
}

export function toTicketDetail(db: Database, ticket: TicketRecord, now: number): TicketDetail {
  const analysis = db.analyses[ticket.id];
  const findLinks = (ids: string[]) =>
    db.tickets.filter((item) => ids.includes(item.id)).map(toLink);
  const people = [...technicians, ...requesters];
  return {
    ...toTicket(db, ticket, now),
    // The ticket may have moved on since the analysis, so both parts are compared again.
    analysis: analysis
      ? {
          ...analysis,
          proposal: onlyChanges(ticket, analysis.proposal),
          similarTickets: findLinks(analysis.similarTickets.map((item) => item.id)),
        }
      : null,
    followers: ticket.followerIds.flatMap((id) => toRef(people, id) ?? []),
    relatedTickets: findLinks(ticket.relatedIds),
    mergedTickets: db.tickets.filter((item) => item.mergedIntoId === ticket.id).map(toLink),
  };
}

export function average(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

export function summarizeRuns(runs: StoredRun[]): AgentStats {
  const succeeded = runs.filter((run) => run.status === "success");
  const failed = runs.filter((run) => run.status === "failed");
  const decided = succeeded.length + failed.length;
  const starts = runs.map((run) => run.startedAt).toSorted();
  return {
    totalRuns: runs.length,
    ticketsHandled: new Set(succeeded.flatMap((run) => run.ticketId ?? [])).size,
    successRate: decided > 0 ? (succeeded.length / decided) * 100 : null,
    averageDurationMs: average(runs.flatMap((run) => run.durationMs ?? [])),
    failedRuns: failed.length,
    waitingRuns: runs.filter((run) => run.status === "waiting_approval").length,
    lastRunAt: starts.at(-1) ?? null,
  };
}

export function toAgent(db: Database, agent: AgentRecord): Agent {
  const runs = db.runs.filter((run) => run.agentId === agent.id && !run.isTest);
  return { ...agent, stats: summarizeRuns(runs) };
}

export function toWorkflowSummary(db: Database, workflow: Workflow): WorkflowSummary {
  const { draft, versions, ...rest } = workflow;
  const agentIds = draft.nodes
    .filter((node) => NODE_DEFINITIONS[node.kind].category === "agent" && node.config.agentId)
    .map((node) => node.config.agentId);
  const uniqueIds = [...new Set(agentIds)];
  return {
    ...rest,
    version: versions.at(-1)?.version ?? 0,
    nodeCount: draft.nodes.length,
    runCount: db.workflowRuns.filter((run) => run.workflowId === workflow.id).length,
    agentIds: uniqueIds,
    unavailableAgents: uniqueIds.flatMap((id) => {
      const agent = db.agents.find((item) => item.id === id);
      if (!agent) return `${id} (đã xóa)`;
      return agent.status === "active" ? [] : agent.name;
    }),
  };
}
