import { type Query, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

const POLL_MS = 700;

const LIVE_KEYS: ReadonlySet<unknown> = new Set([
  "tickets",
  "agents",
  "runs",
  "workflows",
  "workflow-runs",
  "notifications",
  "dashboard",
  "automation",
  "my-work",
  "technicians",
  "me",
  "audit",
]);

function isLiveQuery(query: Query): boolean {
  return LIVE_KEYS.has(query.queryKey[0]);
}

/** Reloads what is on screen while agents are working, and once more right after they stop. */
export function useLiveRefresh(isLive: boolean): void {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!isLive) return;
    // Without `cancelRefetch: false` each poll would cancel the previous one before it arrives.
    const refresh = () =>
      void queryClient.invalidateQueries({ predicate: isLiveQuery }, { cancelRefetch: false });
    const timer = setInterval(refresh, POLL_MS);
    return () => {
      clearInterval(timer);
      refresh();
    };
  }, [isLive, queryClient]);
}
