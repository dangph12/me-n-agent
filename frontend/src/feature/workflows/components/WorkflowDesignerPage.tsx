import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense } from "react";

import { QueryView, RowsSkeleton } from "@/components/QueryView";

import { workflowQueries } from "../queries/workflowQueries";

// The canvas library is heavy and only this page needs it.
const WorkflowDesigner = lazy(() => import("./designer/WorkflowDesigner"));

export function WorkflowDesignerPage({ workflowId }: { workflowId: string }) {
  const workflow = useQuery(workflowQueries.detail(workflowId));
  const loading = <RowsSkeleton rows={8} height={36} />;
  return (
    <QueryView query={workflow} loading={loading}>
      {(data) => (
        <Suspense fallback={loading}>
          <WorkflowDesigner key={data.id} workflow={data} />
        </Suspense>
      )}
    </QueryView>
  );
}
