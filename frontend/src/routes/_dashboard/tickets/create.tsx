import { createFileRoute } from "@tanstack/react-router";

import { TicketCreatePage } from "@/feature/tickets";

export const Route = createFileRoute("/_dashboard/tickets/create")({
  component: TicketCreatePage,
  staticData: { breadcrumb: "Tạo ticket" },
});
