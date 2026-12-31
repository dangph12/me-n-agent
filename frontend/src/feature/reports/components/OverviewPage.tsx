import { Button, SimpleGrid } from "@mantine/core";
import { IconPlus } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { DailyRunsChart } from "@/components/Charts";
import { MetricStrip } from "@/components/MetricStrip";
import { Page, Panel } from "@/components/Page";
import { EmptyState, QueryView, RowsSkeleton } from "@/components/QueryView";
import { PriorityBadge, SlaBadge } from "@/components/TicketBadges";
import { agentQueries } from "@/feature/agents";
import { ticketQueries } from "@/feature/tickets";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { formatPercent, formatRelative } from "@/lib/format";
import { TICKET_METRIC_FILTERS, TICKET_METRIC_LABELS } from "@/lib/ticketRules";
import type { TicketListParams, TicketMetricKey } from "@/types/ticket";

import { statisticsQuery } from "../queries/statisticsQuery";

import classes from "./Reports.module.css";

const LIST_SIZE = 6;
const METRIC_KEYS = Object.keys(TICKET_METRIC_LABELS) as TicketMetricKey[];
const ALERT_METRICS: readonly TicketMetricKey[] = ["sla_warning", "sla_breached"];

const MOST_URGENT: TicketListParams = {
  status: ["new", "open", "in_progress"],
  sort: "slaDueAt",
  order: "asc",
};
const UNASSIGNED: TicketListParams = {
  status: ["new", "open"],
  unassigned: true,
  sort: "priority",
  order: "asc",
};

interface TicketShortlistProps {
  title: string;
  params: TicketListParams;
  emptyTitle: string;
}

function TicketShortlist({ title, params, emptyTitle }: TicketShortlistProps) {
  const tickets = useQuery(ticketQueries.list({ ...params, page: 1, pageSize: LIST_SIZE }));
  return (
    <Panel
      title={title}
      flush
      actions={
        <Button
          renderRoot={(props) => <Link to="/tickets" search={params} {...props} />}
          size="compact-sm"
          variant="subtle"
        >
          Xem tất cả
        </Button>
      }
    >
      <QueryView
        query={tickets}
        isEmpty={(data) => data.total === 0}
        empty={<EmptyState title={emptyTitle} />}
      >
        {(data) => (
          <ul className={classes.items}>
            {data.items.map((ticket) => (
              <li key={ticket.id} className={classes.item}>
                <div className={classes.itemMain}>
                  <Link
                    to="/tickets/$ticketId"
                    params={{ ticketId: ticket.id }}
                    className={classes.itemTitle}
                  >
                    {ticket.title}
                  </Link>
                  <span className={classes.itemMeta}>
                    {ticket.id}, {ticket.technician?.name ?? "chưa phân công"}
                  </span>
                </div>
                <div className={classes.itemSide}>
                  <PriorityBadge priority={ticket.priority} />
                  <SlaBadge ticket={ticket} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
    </Panel>
  );
}

function ApprovalList(): ReactNode {
  const runs = useQuery(
    agentQueries.runs({ status: "waiting_approval", page: 1, pageSize: LIST_SIZE }),
  );
  return (
    <Panel
      title="Đề xuất chờ bạn duyệt"
      flush
      actions={
        <Button
          renderRoot={(props) => (
            <Link to="/agents/runs" search={{ status: "waiting_approval" }} {...props} />
          )}
          size="compact-sm"
          variant="subtle"
        >
          Xem tất cả
        </Button>
      }
    >
      <QueryView
        query={runs}
        isEmpty={(data) => data.total === 0}
        empty={<EmptyState title="Không có đề xuất nào đang chờ" />}
      >
        {(data) => (
          <ul className={classes.items}>
            {data.items.map(({ id, agentName, ticketId, output, startedAt }) => (
              <li key={id} className={classes.item}>
                <div className={classes.itemMain}>
                  <Link to="/agents/runs" search={{ runId: id }} className={classes.itemTitle}>
                    {output?.summary ?? id}
                  </Link>
                  <span className={classes.itemMeta}>
                    {agentName}, {ticketId ?? "không gắn ticket"},{" "}
                    {formatRelative(startedAt).toLowerCase()}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </QueryView>
    </Panel>
  );
}

export function OverviewPage() {
  const navigate = useNavigate();
  const statistics = useQuery(statisticsQuery);
  const waiting = useQuery(ticketQueries.list({ ...UNASSIGNED, page: 1, pageSize: LIST_SIZE }));
  useLiveRefresh(waiting.data?.items.some((ticket) => ticket.activeRunCount > 0) ?? false);

  return (
    <Page
      title="Tổng quan"
      description="Việc cần xử lý trước, đề xuất đang chờ duyệt và hoạt động của các Agent."
      actions={
        <Button component={Link} to="/tickets/create" leftSection={<IconPlus size={16} />}>
          Tạo ticket
        </Button>
      }
    >
      <MetricStrip
        label="Ticket"
        metrics={METRIC_KEYS.map((key) => ({
          key,
          label: TICKET_METRIC_LABELS[key],
          value: statistics.data?.tickets[key] ?? null,
          danger: ALERT_METRICS.includes(key) && (statistics.data?.tickets[key] ?? 0) > 0,
          onSelect: () => void navigate({ to: "/tickets", search: TICKET_METRIC_FILTERS[key] }),
        }))}
      />
      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <TicketShortlist
          title="Gần hoặc quá hạn SLA nhất"
          params={MOST_URGENT}
          emptyTitle="Không có ticket nào đang mở"
        />
        <TicketShortlist
          title="Chưa có người nhận"
          params={UNASSIGNED}
          emptyTitle="Mọi ticket đã có người nhận"
        />
        <ApprovalList />
        <Panel
          title="Lượt chạy Agent trong 14 ngày"
          actions={
            statistics.data && (
              <span className={classes.itemMeta}>
                {statistics.data.agents.active}/{statistics.data.agents.total} Agent hoạt động,
                thành công {formatPercent(statistics.data.agents.successRate)}
              </span>
            )
          }
        >
          <QueryView query={statistics} loading={<RowsSkeleton rows={1} height={190} />}>
            {(data) => <DailyRunsChart data={data.dailyRuns} />}
          </QueryView>
        </Panel>
      </SimpleGrid>
    </Page>
  );
}
