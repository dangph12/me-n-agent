import { createFileRoute } from "@tanstack/react-router";

import { WorkflowListPage } from "@/feature/workflows";

export const Route = createFileRoute("/_dashboard/agents/workflows/")({
  component: WorkflowListPage,
});
