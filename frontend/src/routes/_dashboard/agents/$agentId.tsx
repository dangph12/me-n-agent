import { createFileRoute } from "@tanstack/react-router";

import { AgentDetailPage, parseAgentDetailSearch } from "@/feature/agents";
import { AgentWorkflows } from "@/feature/workflows";

export const Route = createFileRoute("/_dashboard/agents/$agentId")({
  validateSearch: parseAgentDetailSearch,
  component: AgentRoute,
  staticData: { breadcrumb: ({ agentId }) => agentId },
});

function AgentRoute() {
  const navigate = Route.useNavigate();
  const { agentId } = Route.useParams();
  return (
    <AgentDetailPage
      agentId={agentId}
      search={Route.useSearch()}
      onSearchChange={(search) => void navigate({ search, replace: true })}
      workflowPanel={<AgentWorkflows agentId={agentId} />}
    />
  );
}
