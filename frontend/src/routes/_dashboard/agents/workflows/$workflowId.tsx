import { createFileRoute } from "@tanstack/react-router";

import { WorkflowDesignerPage } from "@/feature/workflows";

export const Route = createFileRoute("/_dashboard/agents/workflows/$workflowId")({
  component: WorkflowRoute,
  staticData: { breadcrumb: ({ workflowId }) => workflowId },
});

function WorkflowRoute() {
  return <WorkflowDesignerPage workflowId={Route.useParams().workflowId} />;
}
