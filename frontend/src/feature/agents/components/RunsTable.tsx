import { Button, ScrollArea, Table, UnstyledButton } from "@mantine/core";
import { IconRefresh } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";

import { RunStatusBadge } from "@/components/AgentBadges";
import { RUN_TRIGGER_LABELS } from "@/lib/automationRules";
import { formatDateTime, formatDuration, formatPercent } from "@/lib/format";
import type { AgentRun } from "@/types/agent";

import { useRunActions } from "../hooks/useRunActions";
import { canRetryRun, describePurpose } from "../utils/runRules";

import tableClasses from "@/components/DataTable.module.css";

interface RunsTableProps {
  runs: AgentRun[];
  onOpen: (runId: string) => void;
  hideAgent?: boolean;
  hideTicket?: boolean;
}

export function RunsTable({ runs, onOpen, hideAgent, hideTicket }: RunsTableProps) {
  const { retry } = useRunActions();
  return (
    <ScrollArea type="auto" offsetScrollbars="present">
      <Table
        className={tableClasses.table}
        highlightOnHover
        verticalSpacing={8}
        horizontalSpacing={12}
      >
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Lượt chạy</Table.Th>
            {!hideAgent && <Table.Th>Agent</Table.Th>}
            {!hideTicket && <Table.Th>Ticket</Table.Th>}
            <Table.Th>Nhiệm vụ</Table.Th>
            <Table.Th>Trạng thái</Table.Th>
            <Table.Th>Kết quả</Table.Th>
            <Table.Th>Kích hoạt</Table.Th>
            <Table.Th>Bắt đầu</Table.Th>
            <Table.Th>Thời gian</Table.Th>
            <Table.Th>Tin cậy</Table.Th>
            <Table.Th>Thử lại</Table.Th>
            <Table.Th aria-label="Thao tác" />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {runs.map((run) => {
            const outcome = run.error ?? run.output?.summary ?? "Đang xử lý";
            return (
              <Table.Tr key={run.id}>
                <Table.Td>
                  <UnstyledButton className={tableClasses.link} onClick={() => onOpen(run.id)}>
                    {run.id}
                  </UnstyledButton>
                </Table.Td>
                {!hideAgent && <Table.Td>{run.agentName}</Table.Td>}
                {!hideTicket && (
                  <Table.Td>
                    {run.ticketId ? (
                      <Link
                        to="/tickets/$ticketId"
                        params={{ ticketId: run.ticketId }}
                        className={tableClasses.link}
                      >
                        {run.ticketId}
                      </Link>
                    ) : (
                      <span className={tableClasses.muted}>Không có</span>
                    )}
                  </Table.Td>
                )}
                <Table.Td>
                  {describePurpose(run)}
                  {run.issueId && <div className={tableClasses.muted}>{run.issueId}</div>}
                </Table.Td>
                <Table.Td>
                  <RunStatusBadge status={run.status} />
                </Table.Td>
                <Table.Td>
                  <span className={tableClasses.clip} title={outcome}>
                    {outcome}
                  </span>
                </Table.Td>
                <Table.Td>{run.isTest ? "Chạy thử" : RUN_TRIGGER_LABELS[run.trigger]}</Table.Td>
                <Table.Td>{formatDateTime(run.startedAt)}</Table.Td>
                <Table.Td>{formatDuration(run.durationMs)}</Table.Td>
                <Table.Td>{formatPercent(run.confidence)}</Table.Td>
                <Table.Td>{run.retryCount}</Table.Td>
                <Table.Td>
                  {canRetryRun(run) && (
                    <Button
                      size="compact-xs"
                      variant="default"
                      leftSection={<IconRefresh size={13} />}
                      loading={retry.isPending && retry.variables === run.id}
                      onClick={() => retry.mutate(run.id)}
                    >
                      Chạy lại
                    </Button>
                  )}
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}
