import { createFileRoute, Outlet } from "@tanstack/react-router";

export const Route = createFileRoute("/_dashboard/tickets")({
  component: Outlet,
  staticData: { breadcrumb: "Ticket" },
});
