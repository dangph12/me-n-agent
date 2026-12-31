import { createFileRoute } from "@tanstack/react-router";

import { ReportsPage } from "@/feature/reports";

export const Route = createFileRoute("/_dashboard/reports")({
  component: ReportsPage,
  staticData: { breadcrumb: "Báo cáo" },
});
