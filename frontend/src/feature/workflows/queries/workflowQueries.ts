import { queryOptions } from "@tanstack/react-query";

import { workflowApi } from "../api/workflowApi";

export const workflowQueries = {
  list: () =>
    queryOptions({
      queryKey: ["workflows", "list"],
      queryFn: ({ signal }) => workflowApi.list(signal),
    }),
  detail: (id: string) =>
    queryOptions({
      queryKey: ["workflows", "detail", id],
      queryFn: ({ signal }) => workflowApi.detail(id, signal),
    }),
  runs: (id: string) =>
    queryOptions({
      queryKey: ["workflow-runs", "list", id],
      queryFn: ({ signal }) => workflowApi.runs(id, signal),
    }),
  run: (id: string) =>
    queryOptions({
      queryKey: ["workflow-runs", "detail", id],
      queryFn: ({ signal }) => workflowApi.run(id, signal),
    }),
};
