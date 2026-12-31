import { api } from "@/lib/apiClient";
import type { AgentRun } from "@/types/agent";
import type { Paginated } from "@/types/common";
import type {
  BulkAction,
  BulkResult,
  Ticket,
  TicketComment,
  TicketDetail,
  TicketFields,
  TicketFilters,
  TicketHistoryEntry,
  TicketListParams,
  TicketMetrics,
  TicketProposal,
  TicketRecord,
  TicketStatus,
  TicketTask,
  Worklog,
} from "@/types/ticket";
import type { WorkflowRun } from "@/types/workflow";

export interface DraftAnalysis {
  confidence: number;
  proposal: TicketProposal;
}

export type TicketUpdate = Partial<TicketFields> &
  Partial<Pick<TicketRecord, "followerIds" | "agentId" | "resolution">> & { reason?: string };

export const ticketApi = {
  list: (params: TicketListParams, signal?: AbortSignal) =>
    api.get<Paginated<Ticket>>("tickets", params, signal),
  metrics: (filters: TicketFilters, signal?: AbortSignal) =>
    api.get<TicketMetrics>("tickets/metrics", filters, signal),
  detail: (id: string, signal?: AbortSignal) => api.get<TicketDetail>(`tickets/${id}`, {}, signal),
  comments: (id: string, signal?: AbortSignal) =>
    api.get<TicketComment[]>(`tickets/${id}/comments`, {}, signal),
  history: (id: string, signal?: AbortSignal) =>
    api.get<TicketHistoryEntry[]>(`tickets/${id}/history`, {}, signal),
  tasks: (id: string, signal?: AbortSignal) =>
    api.get<TicketTask[]>(`tickets/${id}/tasks`, {}, signal),
  worklogs: (id: string, signal?: AbortSignal) =>
    api.get<Worklog[]>(`tickets/${id}/worklogs`, {}, signal),
  agentRuns: (id: string, signal?: AbortSignal) =>
    api.get<AgentRun[]>(`tickets/${id}/agent-runs`, {}, signal),
  workflowRuns: (id: string, signal?: AbortSignal) =>
    api.get<WorkflowRun[]>(`tickets/${id}/workflow-runs`, {}, signal),

  create: (fields: TicketFields) => api.post<TicketDetail>("tickets", fields),
  update: (id: string, changes: TicketUpdate) => api.patch<TicketDetail>(`tickets/${id}`, changes),
  assign: (id: string, body: { technicianId: string; reason: string }) =>
    api.post<TicketDetail>(`tickets/${id}/assign`, body),
  claim: (id: string) => api.post<TicketDetail>(`tickets/${id}/claim`),
  changeStatus: (
    id: string,
    body: { status: TicketStatus; reason?: string; resolution?: string },
  ) => api.post<TicketDetail>(`tickets/${id}/status`, body),
  merge: (id: string, targetId: string) =>
    api.post<TicketDetail>(`tickets/${id}/merge`, { targetId }),
  duplicate: (id: string) => api.post<TicketDetail>(`tickets/${id}/duplicate`),
  bulkUpdate: (ids: string[], action: BulkAction) =>
    api.post<BulkResult>("tickets/bulk-update", { ids, ...action }),
  addComment: (id: string, body: Pick<TicketComment, "content" | "visibility">) =>
    api.post<TicketComment>(`tickets/${id}/comments`, body),
  addTasks: (id: string, titles: string[]) =>
    api.post<TicketTask[]>(`tickets/${id}/tasks`, { titles }),
  toggleTask: ({ ticketId, id, done }: TicketTask) =>
    api.patch<TicketTask>(`tickets/${ticketId}/tasks/${id}`, { done: !done }),
  addWorklog: (id: string, body: Pick<Worklog, "minutes" | "note">) =>
    api.post<Worklog>(`tickets/${id}/worklogs`, body),
  analyze: (id: string) => api.post<AgentRun>(`tickets/${id}/analyze`),
  analyzeDraft: (draft: Pick<TicketFields, "title" | "description" | "requesterId">) =>
    api.post<DraftAnalysis>("tickets/analyze-draft", draft),
};
