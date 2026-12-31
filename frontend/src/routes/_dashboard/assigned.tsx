import { createFileRoute } from "@tanstack/react-router";

import { MyWorkPage } from "@/feature/my-work";

export const Route = createFileRoute("/_dashboard/assigned")({
  component: MyWorkPage,
  staticData: { breadcrumb: "Việc của tôi" },
});
