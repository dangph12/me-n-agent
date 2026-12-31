import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import type { AgentListParams, RunListParams } from "@/types/agent";

import { agentApi } from "../api/agentApi";

const ALL_AGENTS: AgentListParams = { pageSize: 100 };

export const agentQueries = {
  list: (params: AgentListParams) =>
    queryOptions({
      queryKey: ["agents", "list", params],
      queryFn: ({ signal }) => agentApi.list(params, signal),
      placeholderData: keepPreviousData,
    }),
  /** Every agent that is not archived, for selects. */
  options: () =>
    queryOptions({
      queryKey: ["agents", "list", ALL_AGENTS],
      queryFn: ({ signal }) => agentApi.list(ALL_AGENTS, signal),
    }),
  overview: () =>
    queryOptions({
      queryKey: ["agents", "overview"],
      queryFn: ({ signal }) => agentApi.overview(signal),
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: ["agents", "detail", id],
      queryFn: ({ signal }) => agentApi.detail(id, signal),
    }),
  dailyRuns: (id: string) =>
    queryOptions({
      queryKey: ["agents", "daily-runs", id],
      queryFn: ({ signal }) => agentApi.dailyRuns(id, signal),
    }),
  tickets: (id: string, params: { page: number; pageSize: number }) =>
    queryOptions({
      queryKey: ["agents", "tickets", id, params],
      queryFn: ({ signal }) => agentApi.tickets(id, params, signal),
      placeholderData: keepPreviousData,
    }),
  versions: (id: string) =>
    queryOptions({
      queryKey: ["agents", "versions", id],
      queryFn: ({ signal }) => agentApi.versions(id, signal),
    }),
  feedback: (id: string) =>
    queryOptions({
      queryKey: ["agents", "feedback", id],
      queryFn: ({ signal }) => agentApi.feedback(id, signal),
    }),
  runs: (params: RunListParams) =>
    queryOptions({
      queryKey: ["runs", "list", params],
      queryFn: ({ signal }) => agentApi.runs(params, signal),
      placeholderData: keepPreviousData,
    }),
  run: (id: string) =>
    queryOptions({
      queryKey: ["runs", "detail", id],
      queryFn: ({ signal }) => agentApi.run(id, signal),
    }),
};
