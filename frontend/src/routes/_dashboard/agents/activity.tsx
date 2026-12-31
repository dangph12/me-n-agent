import { createFileRoute } from "@tanstack/react-router";

import { ActivityPage } from "@/feature/agents";

export const Route = createFileRoute("/_dashboard/agents/activity")({
  component: ActivityPage,
  staticData: { breadcrumb: "Hoạt động" },
});
