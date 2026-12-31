import { createFileRoute } from "@tanstack/react-router";

import { parseTicketSearch, TicketListPage } from "@/feature/tickets";

export const Route = createFileRoute("/_dashboard/tickets/")({
  validateSearch: parseTicketSearch,
  component: TicketsRoute,
});

function TicketsRoute() {
  const navigate = Route.useNavigate();
  return (
    <TicketListPage
      title="Tất cả ticket"
      description="Tìm, lọc và xử lý sự cố cùng yêu cầu hỗ trợ của toàn đội."
      search={Route.useSearch()}
      onSearchChange={(search) => void navigate({ search, replace: true })}
    />
  );
}
