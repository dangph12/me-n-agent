import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/")({
  component: DashboardIndexRoute,
});

function DashboardIndexRoute() {
  return null;
}
