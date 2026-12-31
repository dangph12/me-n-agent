import { createFileRoute } from "@tanstack/react-router";

import { parseTicketDetailSearch, TicketDetailPage } from "@/feature/tickets";

export const Route = createFileRoute("/_dashboard/tickets/$ticketId")({
  validateSearch: parseTicketDetailSearch,
  component: TicketRoute,
  staticData: { breadcrumb: ({ ticketId }) => ticketId },
});

function TicketRoute() {
  const navigate = Route.useNavigate();
  const { ticketId } = Route.useParams();
  return (
    <TicketDetailPage
      ticketId={ticketId}
      search={Route.useSearch()}
      onSearchChange={(search) => void navigate({ search, replace: true })}
    />
  );
}
