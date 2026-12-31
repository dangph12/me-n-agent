import { queryOptions } from "@tanstack/react-query";

import { api } from "@/lib/apiClient";
import type { AppNotification } from "@/types/common";
import type { SearchResults } from "@/types/statistics";

const NOTIFICATION_POLL_MS = 15_000;

export const shellQueries = {
  notifications: () =>
    queryOptions({
      queryKey: ["notifications"],
      queryFn: ({ signal }) => api.get<AppNotification[]>("notifications", {}, signal),
      refetchInterval: NOTIFICATION_POLL_MS,
    }),
  search: (text: string) =>
    queryOptions({
      queryKey: ["search", text],
      queryFn: ({ signal }) => api.get<SearchResults>("search", { q: text }, signal),
      enabled: text.length > 0,
    }),
};

export function markNotificationsRead(ids?: string[]): Promise<unknown> {
  return api.post("notifications/read", { ids });
}
