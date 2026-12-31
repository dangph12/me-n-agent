import { createFileRoute } from "@tanstack/react-router";

import { SettingsPage } from "@/feature/settings";

export const Route = createFileRoute("/_dashboard/settings")({
  component: SettingsPage,
  staticData: { breadcrumb: "Cài đặt" },
});
