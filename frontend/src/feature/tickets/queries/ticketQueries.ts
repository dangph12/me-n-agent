import { keepPreviousData, queryOptions } from "@tanstack/react-query";

import type { TicketFilters, TicketListParams } from "@/types/ticket";

import { ticketApi } from "../api/ticketApi";

export const ticketQueries = {
  list: (params: TicketListParams) =>
    queryOptions({
      queryKey: ["tickets", "list", params],
      queryFn: ({ signal }) => ticketApi.list(params, signal),
      placeholderData: keepPreviousData,
    }),
  metrics: (filters: TicketFilters) =>
    queryOptions({
      queryKey: ["tickets", "metrics", filters],
      queryFn: ({ signal }) => ticketApi.metrics(filters, signal),
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: ["tickets", "detail", id],
      queryFn: ({ signal }) => ticketApi.detail(id, signal),
    }),
  comments: (id: string) =>
    queryOptions({
      queryKey: ["tickets", "comments", id],
      queryFn: ({ signal }) => ticketApi.comments(id, signal),
    }),
  history: (id: string) =>
    queryOptions({
      queryKey: ["tickets", "history", id],
      queryFn: ({ signal }) => ticketApi.history(id, signal),
    }),
  tasks: (id: string) =>
    queryOptions({
      queryKey: ["tickets", "tasks", id],
      queryFn: ({ signal }) => ticketApi.tasks(id, signal),
    }),
  worklogs: (id: string) =>
    queryOptions({
      queryKey: ["tickets", "worklogs", id],
      queryFn: ({ signal }) => ticketApi.worklogs(id, signal),
    }),
  agentRuns: (id: string) =>
    queryOptions({
      queryKey: ["tickets", "agent-runs", id],
      queryFn: ({ signal }) => ticketApi.agentRuns(id, signal),
    }),
  workflowRuns: (id: string) =>
    queryOptions({
      queryKey: ["tickets", "workflow-runs", id],
      queryFn: ({ signal }) => ticketApi.workflowRuns(id, signal),
    }),
};
