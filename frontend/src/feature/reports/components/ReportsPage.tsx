import { SimpleGrid } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";

import { BarList, DailyRunsChart, TicketTrendChart } from "@/components/Charts";
import { MetricStrip } from "@/components/MetricStrip";
import { Page, Panel } from "@/components/Page";
import { QueryView, RowsSkeleton } from "@/components/QueryView";
import { formatPercent, formatSpan } from "@/lib/format";
import { TICKET_PRIORITY_LABELS, TICKET_STATUS_LABELS } from "@/lib/ticketRules";
import type { DashboardStatistics } from "@/types/statistics";

import { statisticsQuery } from "../queries/statisticsQuery";

function toItems(rows: { name: string; count: number }[]) {
  return rows.map(({ name, count }) => ({ key: name, label: name, value: count }));
}

function ReportContent({ statistics }: { statistics: DashboardStatistics }) {
  const { tickets, agents, averageResolutionMs } = statistics;
  return (
    <>
      <MetricStrip
        label="Chỉ số chính"
        metrics={[
          { key: "total", label: "Tổng số ticket", value: tickets.total },
          { key: "sla", label: "Đạt SLA", value: formatPercent(statistics.slaCompliance) },
          {
            key: "resolution",
            label: "Thời gian xử lý trung bình",
            value: averageResolutionMs === null ? "Chưa có" : formatSpan(averageResolutionMs),
          },
          { key: "handled", label: "Ticket có Agent xử lý", value: tickets.agent_handled },
          {
            key: "success",
            label: "Agent chạy thành công",
            value: formatPercent(agents.successRate),
          },
        ]}
      />
      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <Panel title="Ticket mới và đã xử lý trong 14 ngày">
          <TicketTrendChart data={statistics.daily} />
        </Panel>
        <Panel title="Lượt chạy Agent trong 14 ngày">
          <DailyRunsChart data={statistics.dailyRuns} />
        </Panel>
        <Panel title="Ticket theo trạng thái">
          <BarList
            items={statistics.byStatus.map(({ status, count }) => ({
              key: status,
              label: TICKET_STATUS_LABELS[status],
              value: count,
            }))}
          />
        </Panel>
        <Panel title="Ticket theo danh mục">
          <BarList items={toItems(statistics.byCategory)} />
        </Panel>
        <Panel title="Ticket theo mức ưu tiên">
          <BarList
            items={statistics.byPriority.map(({ priority, count }) => ({
              key: priority,
              label: `${priority} ${TICKET_PRIORITY_LABELS[priority]}`,
              value: count,
            }))}
          />
        </Panel>
        <Panel title="Ticket theo P&L">
          <BarList items={toItems(statistics.byBusinessUnit)} />
        </Panel>
        <Panel title="Tỷ lệ thành công của từng Agent">
          <BarList
            max={100}
            items={statistics.agentPerformance.map(({ id, name, successRate, runs }) => ({
              key: id,
              label: name,
              value: successRate ?? 0,
              valueLabel:
                successRate === null ? "Chưa chạy" : `${formatPercent(successRate)} (${runs})`,
            }))}
          />
        </Panel>
      </SimpleGrid>
    </>
  );
}

export function ReportsPage() {
  const statistics = useQuery(statisticsQuery);
  return (
    <Page
      title="Báo cáo"
      description="Khối lượng ticket, mức đạt SLA và hiệu quả của các Agent, tính từ dữ liệu demo."
    >
      <QueryView query={statistics} loading={<RowsSkeleton rows={6} height={80} />}>
        {(data) => <ReportContent statistics={data} />}
      </QueryView>
    </Page>
  );
}
