import { Group, Progress, ScrollArea, SimpleGrid, Table, Text } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import dayjs from "dayjs";

import { RunStatusBadge } from "@/components/AgentBadges";
import { Page, Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import { PriorityBadge } from "@/components/TicketBadges";
import { TOOLS } from "@/lib/agentCatalog";
import { automationQueries } from "@/lib/automationApi";
import { formatDateTime, formatDuration, formatSpan } from "@/lib/format";
import type { AutomationActivity, LiveRun, QueuedTicket, ToolHealth } from "@/types/automation";

import { AgentAreaTabs } from "./AgentAreaTabs";
import { OrchestratorPanel } from "./OrchestratorPanel";

import tableClasses from "@/components/DataTable.module.css";

const SECOND_MS = 1000;
const MINUTE_MS = 60_000;

/** Whole seconds during the first minute, larger units after that. */
function formatElapsed(since: string, now: number): string {
  const elapsed = Math.max(0, now - Date.parse(since));
  if (elapsed >= MINUTE_MS) return formatSpan(elapsed);
  return formatDuration(Math.floor(elapsed / SECOND_MS) * SECOND_MS);
}

function TicketLink({ ticketId }: { ticketId: string }) {
  return (
    <Link to="/tickets/$ticketId" params={{ ticketId }} className={tableClasses.link}>
      {ticketId}
    </Link>
  );
}

function LiveRunsTable({ runs, now }: { runs: LiveRun[]; now: number }) {
  return (
    <ScrollArea type="auto" offsetScrollbars="present">
      <Table className={tableClasses.table} verticalSpacing={8} horizontalSpacing={12}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Ticket</Table.Th>
            <Table.Th>Vấn đề</Table.Th>
            <Table.Th>Agent</Table.Th>
            <Table.Th>Bước hiện tại</Table.Th>
            <Table.Th>Tiến độ</Table.Th>
            <Table.Th>Bắt đầu</Table.Th>
            <Table.Th>Đã chạy</Table.Th>
            <Table.Th>Trạng thái</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {runs.map((run) => {
            const issueTitle = run.issueTitle ?? "Toàn bộ ticket";
            return (
              <Table.Tr key={run.id}>
                <Table.Td>
                  {run.ticketId ? (
                    <TicketLink ticketId={run.ticketId} />
                  ) : (
                    <span className={tableClasses.muted}>Không có</span>
                  )}
                </Table.Td>
                <Table.Td>
                  <span className={tableClasses.clip} title={issueTitle}>
                    {issueTitle}
                  </span>
                </Table.Td>
                <Table.Td>
                  <Link
                    to="/agents/$agentId"
                    params={{ agentId: run.agentId }}
                    className={tableClasses.link}
                  >
                    {run.agentName}
                  </Link>
                </Table.Td>
                <Table.Td>{run.currentStep}</Table.Td>
                <Table.Td>
                  <Group gap={8} wrap="nowrap">
                    <Progress
                      w={96}
                      size={6}
                      value={run.progress}
                      aria-label={`Tiến độ lượt chạy ${run.id}`}
                    />
                    {Math.round(run.progress)}%
                  </Group>
                </Table.Td>
                <Table.Td>{formatDateTime(run.startedAt)}</Table.Td>
                <Table.Td>{formatElapsed(run.startedAt, now)}</Table.Td>
                <Table.Td>
                  <RunStatusBadge status={run.status} />
                </Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}

function QueueTable({ queue, now }: { queue: QueuedTicket[]; now: number }) {
  return (
    <ScrollArea type="auto" offsetScrollbars="present">
      <Table className={tableClasses.table} verticalSpacing={8} horizontalSpacing={12}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Thứ tự</Table.Th>
            <Table.Th>Ticket</Table.Th>
            <Table.Th>Ưu tiên</Table.Th>
            <Table.Th>Đã chờ</Table.Th>
            <Table.Th>Tiêu đề</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {queue.map(({ ticketId, title, priority, queuedAt }, index) => (
            <Table.Tr key={ticketId}>
              <Table.Td>{index + 1}</Table.Td>
              <Table.Td>
                <TicketLink ticketId={ticketId} />
              </Table.Td>
              <Table.Td>
                <PriorityBadge priority={priority} />
              </Table.Td>
              <Table.Td>{formatElapsed(queuedAt, now)}</Table.Td>
              <Table.Td>
                <span className={tableClasses.clip} title={title}>
                  {title}
                </span>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}

function FailingToolsTable({ tools, now }: { tools: ToolHealth[]; now: number }) {
  return (
    <ScrollArea type="auto" offsetScrollbars="present">
      <Table className={tableClasses.table} verticalSpacing={8} horizontalSpacing={12}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Công cụ</Table.Th>
            <Table.Th>Số lần lỗi</Table.Th>
            <Table.Th>Tình trạng</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {tools.map(({ tool, failureCount, openUntil }) => (
            <Table.Tr key={tool}>
              <Table.Td>{TOOLS[tool].label}</Table.Td>
              <Table.Td>{failureCount}</Table.Td>
              <Table.Td>
                {openUntil && Date.parse(openUntil) > now
                  ? `Tạm ngắt đến ${dayjs(openUntil).format("HH:mm:ss")}`
                  : "Vẫn nhận lượt gọi"}
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
}

function Activity({ activity, now }: { activity: AutomationActivity; now: number }) {
  const { runs, queue, settings, tools } = activity;
  return (
    <>
      {tools.length > 0 && (
        <Panel title="Công cụ đang gặp lỗi" flush>
          <FailingToolsTable tools={tools} now={now} />
        </Panel>
      )}
      <Panel title="Agent đang chạy" flush>
        {runs.length > 0 ? (
          <LiveRunsTable runs={runs} now={now} />
        ) : (
          <EmptyState
            title="Không có Agent nào đang chạy"
            description="Lượt chạy hiện ở đây khi Agent bắt đầu xử lý một ticket."
          />
        )}
      </Panel>
      <SimpleGrid cols={{ base: 1, lg: 2 }} style={{ alignItems: "start" }}>
        <Panel title="Hàng đợi" flush>
          {settings.isPaused && (
            <Text size="sm" c="dimmed" px={16} pt={12}>
              Hàng đợi đang tạm dừng. Ticket chờ đến khi hàng đợi chạy lại.
            </Text>
          )}
          {queue.length > 0 ? (
            <QueueTable queue={queue} now={now} />
          ) : (
            <EmptyState
              title="Không có ticket nào đang chờ"
              description="Ticket vào hàng đợi khi số ticket đang xử lý đã đạt giới hạn."
            />
          )}
        </Panel>
        <OrchestratorPanel settings={settings} />
      </SimpleGrid>
    </>
  );
}

export function ActivityPage() {
  const activity = useQuery(automationQueries.activity());
  return (
    <Page
      title="Hoạt động"
      description="Agent nào đang xử lý ticket nào, ticket nào đang chờ và giới hạn của bộ điều phối."
    >
      <AgentAreaTabs />
      <QueryView query={activity}>
        {/* The query polls every second while agents work, so its own time drives the counters. */}
        {(data) => <Activity activity={data} now={activity.dataUpdatedAt} />}
      </QueryView>
    </Page>
  );
}
