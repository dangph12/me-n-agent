import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/reports")({
  component: ReportsRoute,
});

function ReportsRoute() {
  return null;
}
