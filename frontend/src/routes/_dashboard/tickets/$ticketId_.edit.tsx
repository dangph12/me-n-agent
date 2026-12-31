import { createFileRoute } from "@tanstack/react-router";

import { TicketEditPage } from "@/feature/tickets";

export const Route = createFileRoute("/_dashboard/tickets/$ticketId_/edit")({
  component: TicketEditRoute,
  staticData: { breadcrumb: ({ ticketId }) => `Chỉnh sửa ${ticketId}` },
});

function TicketEditRoute() {
  return <TicketEditPage ticketId={Route.useParams().ticketId} />;
}
