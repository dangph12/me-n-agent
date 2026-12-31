import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/agents")({
  component: Outlet,
  staticData: { breadcrumb: "AI Agent" },
});
