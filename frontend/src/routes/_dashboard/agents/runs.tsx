import { createFileRoute } from "@tanstack/react-router";

import { parseRunSearch, RunsPage } from "@/feature/agents";

export const Route = createFileRoute("/_dashboard/agents/runs")({
  validateSearch: parseRunSearch,
  component: RunsRoute,
  staticData: { breadcrumb: "Lượt chạy" },
});

function RunsRoute() {
  const navigate = Route.useNavigate();
  return (
    <RunsPage
      search={Route.useSearch()}
      onSearchChange={(search) => void navigate({ search, replace: true })}
    />
  );
}
