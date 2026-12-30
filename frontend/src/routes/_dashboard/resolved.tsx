import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/resolved")({
  component: ResolvedTicketsRoute,
});

function ResolvedTicketsRoute() {
  return null;
}
