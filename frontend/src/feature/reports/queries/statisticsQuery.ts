import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/apiClient";
import type { DashboardStatistics } from "@/types/statistics";

export const statisticsQuery = queryOptions({
  queryKey: ["dashboard", "statistics"],
  queryFn: ({ signal }) => api.get<DashboardStatistics>("dashboard/statistics", {}, signal),
});
