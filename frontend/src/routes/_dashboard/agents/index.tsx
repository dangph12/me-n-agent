import { createFileRoute } from "@tanstack/react-router";

import { AgentListPage, parseAgentSearch } from "@/feature/agents";

export const Route = createFileRoute("/_dashboard/agents/")({
  validateSearch: parseAgentSearch,
  component: AgentsRoute,
});

function AgentsRoute() {
  const navigate = Route.useNavigate();
  return (
    <AgentListPage
      search={Route.useSearch()}
      onSearchChange={(search) => void navigate({ search, replace: true })}
    />
  );
}
