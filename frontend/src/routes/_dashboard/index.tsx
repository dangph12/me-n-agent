import { createFileRoute } from "@tanstack/react-router";

import { OverviewPage } from "@/feature/reports";

export const Route = createFileRoute("/_dashboard/")({
  component: OverviewPage,
  staticData: { breadcrumb: "Tổng quan" },
});
