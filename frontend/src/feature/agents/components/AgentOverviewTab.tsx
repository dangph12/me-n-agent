import { Button, SimpleGrid } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";

import { DailyRunsChart } from "@/components/Charts";
import { MetricStrip } from "@/components/MetricStrip";
import { Panel } from "@/components/Page";
import { EmptyState, QueryView } from "@/components/QueryView";
import {
  AGENT_TYPE_LABELS,
  EXECUTION_MODE_HINTS,
  FALLBACK_LABELS,
  TRIGGER_LABELS,
} from "@/lib/agentCatalog";
import { formatDateTime, formatDuration, formatPercent, formatRelative } from "@/lib/format";
import type { Agent } from "@/types/agent";

import { agentQueries } from "../queries/agentQueries";
import { AgentAutomationFacts } from "./AgentAutomationFacts";
import { RunsTable } from "./RunsTable";

import classes from "./RunDetail.module.css";

const RECENT_RUN_COUNT = 5;

interface AgentOverviewTabProps {
  agent: Agent;
  onOpenRun: (runId: string) => void;
  onShowAllRuns: () => void;
}

export function AgentOverviewTab({ agent, onOpenRun, onShowAllRuns }: AgentOverviewTabProps) {
  const { stats, config } = agent;
  const dailyRuns = useQuery(agentQueries.dailyRuns(agent.id));
  const recentRuns = useQuery(
    agentQueries.runs({ agentId: agent.id, page: 1, pageSize: RECENT_RUN_COUNT }),
  );

  return (
    <>
      <MetricStrip
        label="Hiệu suất"
        metrics={[
          { key: "runs", label: "Lượt thực thi", value: stats.totalRuns },
          { key: "success", label: "Tỷ lệ thành công", value: formatPercent(stats.successRate) },
          { key: "tickets", label: "Ticket đã xử lý", value: stats.ticketsHandled },
          {
            key: "duration",
            label: "Thời gian trung bình",
            value: formatDuration(stats.averageDurationMs),
          },
          {
            key: "failed",
            label: "Lượt lỗi",
            value: stats.failedRuns,
            danger: stats.failedRuns > 0,
          },
          { key: "waiting", label: "Chờ phê duyệt", value: stats.waitingRuns },
          { key: "last", label: "Chạy gần nhất", value: formatRelative(stats.lastRunAt) },
        ]}
      />
      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <Panel title="Lượt chạy trong 14 ngày">
          <QueryView query={dailyRuns}>{(data) => <DailyRunsChart data={data} />}</QueryView>
        </Panel>
        <Panel title="Thông tin Agent">
          <dl className={classes.facts}>
            <dt>Loại</dt>
            <dd>{AGENT_TYPE_LABELS[agent.type]}</dd>
            <dt>Trách nhiệm</dt>
            <dd>{agent.responsibilities.join(", ") || "Chưa khai báo"}</dd>
            <dt>Cách hoạt động</dt>
            <dd>{EXECUTION_MODE_HINTS[agent.executionMode]}</dd>
            <dt>Khi không đủ tin cậy</dt>
            <dd>{FALLBACK_LABELS[config.fallbackAction]}</dd>
            <dt>Model</dt>
            <dd>
              {config.model}, {config.provider}
            </dd>
            <dt>Kích hoạt</dt>
            <dd>{TRIGGER_LABELS[config.trigger]}</dd>
            <dt>Tạo bởi</dt>
            <dd>
              {agent.createdBy}, {formatDateTime(agent.createdAt)}
            </dd>
          </dl>
        </Panel>
      </SimpleGrid>
      <AgentAutomationFacts agent={agent} />
      <Panel
        title="Lượt chạy gần đây"
        flush
        actions={
          <Button size="compact-sm" variant="subtle" onClick={onShowAllRuns}>
            Xem tất cả
          </Button>
        }
      >
        <QueryView
          query={recentRuns}
          isEmpty={(data) => data.total === 0}
          empty={
            <EmptyState
              title="Agent chưa chạy lần nào"
              description="Chạy thử trên một ticket để xem Agent xử lý từng bước."
            />
          }
        >
          {(data) => <RunsTable runs={data.items} hideAgent onOpen={onOpenRun} />}
        </QueryView>
      </Panel>
    </>
  );
}
