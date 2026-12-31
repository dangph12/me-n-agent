import { createFileRoute } from "@tanstack/react-router";

import { parseTicketSearch, TicketListPage } from "@/feature/tickets";

export const Route = createFileRoute("/_dashboard/resolved")({
  validateSearch: parseTicketSearch,
  component: ResolvedRoute,
  staticData: { breadcrumb: "Đã xử lý" },
});

function ResolvedRoute() {
  const navigate = Route.useNavigate();
  return (
    <TicketListPage
      title="Đã xử lý"
      description="Ticket đã xử lý xong hoặc đã đóng, dùng để tra cứu và mở lại khi cần."
      preset={{ status: ["resolved", "closed"] }}
      metricKeys={["total", "agent_handled"]}
      search={Route.useSearch()}
      onSearchChange={(search) => void navigate({ search, replace: true })}
    />
  );
}
