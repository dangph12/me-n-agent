import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/assigned")({
  component: AssignedTicketsRoute,
});

function AssignedTicketsRoute() {
  return null;
}
