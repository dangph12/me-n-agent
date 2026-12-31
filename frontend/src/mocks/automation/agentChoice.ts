import { isSpecialist } from "@/lib/agentCatalog";
import type { AgentRecord, AgentType } from "@/types/agent";
import type { EscalationReason, JobPurpose } from "@/types/automation";

import type { Database, StoredIssue } from "../database";

/** The agent type that does each kind of work for the ticket as a whole. */
const CORE_AGENTS: Partial<Record<JobPurpose, AgentType>> = {
  intake: "intake",
  classification: "classification",
  decomposition: "decomposition",
  knowledge: "knowledge",
  verification: "verification",
  resolution: "resolution",
  routing: "routing",
};

export function isReady(agent: AgentRecord | undefined): agent is AgentRecord {
  return agent?.status === "active" && agent.config.autoRun;
}

export function findCoreAgent(db: Database, purpose: JobPurpose): AgentRecord | null {
  const type = CORE_AGENTS[purpose];
  return db.agents.find((agent) => agent.type === type && isReady(agent)) ?? null;
}

function covers(agent: AgentRecord, issue: StoredIssue): boolean {
  const { supportedKinds, supportedCategoryIds } = agent.config;
  const hasCategory =
    supportedCategoryIds.length === 0 || supportedCategoryIds.includes(issue.categoryId);
  return isSpecialist(agent.type) && supportedKinds.includes(issue.kind) && hasCategory;
}

/** The specialist for an issue, or the fallback its paused specialist names. */
export function pickSpecialist(
  db: Database,
  issue: StoredIssue,
): { agent: AgentRecord } | { agent: null; reason: EscalationReason } {
  const isUntried = (agent: AgentRecord) => !issue.triedAgentIds.includes(agent.id);
  const capable = db.agents.filter(
    (agent) => covers(agent, issue) && isUntried(agent) && agent.status !== "archived",
  );
  const [ready] = capable.filter(isReady);
  if (ready) return { agent: ready };
  for (const { config } of capable) {
    const fallback = db.agents.find((agent) => agent.id === config.fallbackAgentId);
    if (isReady(fallback) && isUntried(fallback)) return { agent: fallback };
  }
  return { agent: null, reason: capable.length > 0 ? "agent_paused" : "no_agent" };
}
