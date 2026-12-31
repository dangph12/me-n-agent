import { api } from "@/lib/apiClient";
import type {
  Agent,
  AgentDefinition,
  AgentListParams,
  AgentOverview,
  AgentRun,
  AgentVersion,
  HumanFeedback,
  RunListParams,
  RunScenario,
} from "@/types/agent";
import type { Paginated } from "@/types/common";
import type { DailyRuns } from "@/types/statistics";
import type { Ticket, TicketProposal } from "@/types/ticket";

export type AgentUpdate = Partial<Omit<AgentDefinition, "config">> & {
  config?: Partial<AgentDefinition["config"]>;
  note?: string;
};

export interface RunAgentInput {
  agentId: string;
  ticketId: string | null;
  scenario: RunScenario;
  isTest: boolean;
}

interface PageParams {
  page: number;
  pageSize: number;
}

export const agentApi = {
  list: (params: AgentListParams, signal?: AbortSignal) =>
    api.get<Paginated<Agent>>("agents", params, signal),
  overview: (signal?: AbortSignal) => api.get<AgentOverview>("agents/overview", {}, signal),
  detail: (id: string, signal?: AbortSignal) => api.get<Agent>(`agents/${id}`, {}, signal),
  dailyRuns: (id: string, signal?: AbortSignal) =>
    api.get<DailyRuns[]>(`agents/${id}/daily-runs`, {}, signal),
  tickets: (id: string, params: PageParams, signal?: AbortSignal) =>
    api.get<Paginated<Ticket>>(`agents/${id}/tickets`, params, signal),
  versions: (id: string, signal?: AbortSignal) =>
    api.get<AgentVersion[]>(`agents/${id}/versions`, {}, signal),
  feedback: (id: string, signal?: AbortSignal) =>
    api.get<HumanFeedback[]>(`agents/${id}/feedback`, {}, signal),
  runs: (params: RunListParams, signal?: AbortSignal) =>
    api.get<Paginated<AgentRun>>("runs", params, signal),
  run: (id: string, signal?: AbortSignal) => api.get<AgentRun>(`runs/${id}`, {}, signal),

  create: (definition: AgentDefinition) => api.post<Agent>("agents", definition),
  update: (id: string, changes: AgentUpdate) => api.patch<Agent>(`agents/${id}`, changes),
  remove: (id: string) => api.delete<{ id: string }>(`agents/${id}`),
  activate: (id: string) => api.post<Agent>(`agents/${id}/activate`),
  pause: (id: string) => api.post<Agent>(`agents/${id}/pause`),
  archive: (id: string) => api.post<Agent>(`agents/${id}/archive`),
  duplicate: (id: string) => api.post<Agent>(`agents/${id}/duplicate`),
  restoreVersion: ({ agentId, version }: Pick<AgentVersion, "agentId" | "version">) =>
    api.post<Agent>(`agents/${agentId}/versions/${version}/restore`),
  start: ({ agentId, ticketId, scenario, isTest }: RunAgentInput) =>
    api.post<AgentRun>(`agents/${agentId}/${isTest ? "test" : "run"}`, { ticketId, scenario }),

  retryRun: (id: string) => api.post<AgentRun>(`runs/${id}/retry`),
  cancelRun: (id: string) => api.post<AgentRun>(`runs/${id}/cancel`),
  approveRun: (id: string) => api.post<AgentRun>(`runs/${id}/approve`),
  rejectRun: ({ id, reason }: { id: string; reason: string }) =>
    api.post<AgentRun>(`runs/${id}/reject`, { reason }),
  applyRun: ({ id, fields }: { id: string; fields?: (keyof TicketProposal)[] }) =>
    api.post<AgentRun>(`runs/${id}/apply`, { fields }),
};
