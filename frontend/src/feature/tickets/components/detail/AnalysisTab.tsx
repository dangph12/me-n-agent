import { Button, Stack } from "@mantine/core";
import { IconPlayerPlay } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";

import { Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { openRunAgentDialog, RunsTable } from "@/feature/agents";
import { WorkflowRunList } from "@/feature/workflows";
import { isFinished } from "@/lib/ticketRules";
import type { TicketDetail } from "@/types/ticket";

import { ticketQueries } from "../../queries/ticketQueries";

interface AnalysisTabProps {
  ticket: TicketDetail;
  onOpenRun: (runId: string) => void;
}

/** Everything agents and workflows did on the ticket; the Copilot panel shows the analysis itself. */
export function AnalysisTab({ ticket, onOpenRun }: AnalysisTabProps) {
  const runs = useQuery(ticketQueries.agentRuns(ticket.id));
  const workflowRuns = useQuery(ticketQueries.workflowRuns(ticket.id));
  return (
    <Stack gap="md">
      <Panel
        title="Lịch sử chạy Agent"
        flush
        actions={
          <Button
            size="compact-sm"
            variant="default"
            leftSection={<IconPlayerPlay size={14} />}
            disabled={isFinished(ticket.status) && ticket.status !== "closed"}
            onClick={() =>
              openRunAgentDialog({ ticketId: ticket.id, onStarted: (run) => onOpenRun(run.id) })
            }
          >
            Chạy Agent
          </Button>
        }
      >
        <QueryView
          query={runs}
          isEmpty={(items) => items.length === 0}
          empty={
            <EmptyState
              title="Chưa có Agent nào xử lý ticket này"
              description="Chọn một Agent để phân loại, điều phối hoặc tìm hướng xử lý."
            />
          }
        >
          {(items) => <RunsTable runs={items} hideTicket onOpen={onOpenRun} />}
        </QueryView>
      </Panel>
      <Panel title="Workflow đã chạy">
        <QueryView
          query={workflowRuns}
          isEmpty={(items) => items.length === 0}
          empty={<EmptyState title="Chưa có workflow nào chạy trên ticket này" />}
        >
          {(items) => <WorkflowRunList runs={items} />}
        </QueryView>
      </Panel>
    </Stack>
  );
}
