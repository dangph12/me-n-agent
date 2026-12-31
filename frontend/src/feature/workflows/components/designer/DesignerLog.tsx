import { ScrollArea, Tabs, Text, UnstyledButton } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";

import { RunStatusBadge } from "@/components/AgentBadges";
import { EmptyState, QueryView } from "@/components/QueryView";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import type { ValidationIssue, WorkflowRun } from "@/types/workflow";

import { workflowQueries } from "../../queries/workflowQueries";
import { WorkflowRunList, WorkflowRunTrace } from "../WorkflowRunList";

import classes from "./Designer.module.css";

export type LogTab = "test" | "runs" | "issues";

interface DesignerLogProps {
  workflowId: string;
  tab: LogTab;
  onTabChange: (tab: LogTab) => void;
  testRun: WorkflowRun | undefined;
  issues: ValidationIssue[];
  onPickNode: (nodeId: string) => void;
}

export function DesignerLog({
  workflowId,
  tab,
  onTabChange,
  testRun,
  issues,
  onPickNode,
}: DesignerLogProps) {
  const runs = useQuery(workflowQueries.runs(workflowId));
  useLiveRefresh(runs.data?.some((run) => run.status === "running") ?? false);
  return (
    <section className={classes.log} aria-label="Nhật ký thực thi">
      <Tabs value={tab} onChange={(value) => onTabChange((value ?? "test") as LogTab)}>
        <Tabs.List>
          <Tabs.Tab value="test">Nhật ký chạy thử</Tabs.Tab>
          <Tabs.Tab value="runs">Lịch sử chạy</Tabs.Tab>
          <Tabs.Tab value="issues">
            {issues.length > 0 ? `Cần sửa (${issues.length})` : "Kiểm tra"}
          </Tabs.Tab>
        </Tabs.List>
      </Tabs>
      <ScrollArea className={classes.logBody} type="auto">
        {tab === "test" && !testRun && (
          <Text size="sm" c="dimmed">
            Bấm Chạy thử để xem workflow đi qua từng node trên một ticket. Chạy thử không thay đổi
            ticket.
          </Text>
        )}
        {tab === "test" && testRun && (
          <>
            <div className={classes.logStatus}>
              <RunStatusBadge status={testRun.status} />
              <Text size="xs" c="dimmed">
                {testRun.id}, {testRun.ticketId}
              </Text>
            </div>
            <WorkflowRunTrace run={testRun} />
          </>
        )}
        {tab === "runs" && (
          <QueryView
            query={runs}
            isEmpty={(items) => items.length === 0}
            empty={<EmptyState title="Workflow chưa chạy lần nào" />}
          >
            {(items) => <WorkflowRunList runs={items} />}
          </QueryView>
        )}
        {tab === "issues" && issues.length === 0 && (
          <Text size="sm" c="dimmed">
            Sơ đồ hợp lệ, có thể chạy thử hoặc xuất bản.
          </Text>
        )}
        {tab === "issues" && (
          <ul className={classes.issues}>
            {issues.map(({ nodeId, message }) => (
              <li key={message}>
                {nodeId ? (
                  <UnstyledButton className={classes.issueLink} onClick={() => onPickNode(nodeId)}>
                    {message}
                  </UnstyledButton>
                ) : (
                  message
                )}
              </li>
            ))}
          </ul>
        )}
      </ScrollArea>
    </section>
  );
}
