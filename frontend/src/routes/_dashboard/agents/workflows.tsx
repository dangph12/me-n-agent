import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/agents/workflows")({
  component: Outlet,
  staticData: { breadcrumb: "Workflow" },
});
