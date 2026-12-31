import { createFileRoute } from "@tanstack/react-router";

import { AgentCreatePage } from "@/feature/agents";

export const Route = createFileRoute("/_dashboard/agents/create")({
  component: AgentCreatePage,
  staticData: { breadcrumb: "Tạo Agent" },
});
