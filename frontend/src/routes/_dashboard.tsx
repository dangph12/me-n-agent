import { createFileRoute, Outlet } from "@tanstack/react-router";

import { DashboardShell } from "@/feature/dashboard";

export const Route = createFileRoute("/_dashboard")({
  component: DashboardLayoutRoute,
});

function DashboardLayoutRoute() {
  return (
    <DashboardShell>
      <Outlet />
    </DashboardShell>
  );
}
