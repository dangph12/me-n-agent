import { api } from "@/lib/apiClient";
import type { Workflow, WorkflowRun, WorkflowSummary } from "@/types/workflow";

export type WorkflowUpdate = Partial<Pick<Workflow, "name" | "description" | "draft" | "status">>;

export const workflowApi = {
  list: (signal?: AbortSignal) => api.get<WorkflowSummary[]>("workflows", {}, signal),
  detail: (id: string, signal?: AbortSignal) => api.get<Workflow>(`workflows/${id}`, {}, signal),
  runs: (id: string, signal?: AbortSignal) =>
    api.get<WorkflowRun[]>(`workflows/${id}/runs`, {}, signal),
  run: (id: string, signal?: AbortSignal) =>
    api.get<WorkflowRun>(`workflow-runs/${id}`, {}, signal),

  create: (input: Pick<Workflow, "name" | "description">) => api.post<Workflow>("workflows", input),
  update: (id: string, changes: WorkflowUpdate) => api.patch<Workflow>(`workflows/${id}`, changes),
  remove: (id: string) => api.delete<{ id: string }>(`workflows/${id}`),
  publish: (id: string) => api.post<Workflow>(`workflows/${id}/publish`),
  test: (id: string, ticketId: string) =>
    api.post<WorkflowRun>(`workflows/${id}/test`, { ticketId }),
  approveRun: (id: string) => api.post<WorkflowRun>(`workflow-runs/${id}/approve`),
  rejectRun: ({ id, reason }: { id: string; reason: string }) =>
    api.post<WorkflowRun>(`workflow-runs/${id}/reject`, { reason }),
  rerun: (id: string) => api.post<WorkflowRun>(`workflow-runs/${id}/rerun`),
};
