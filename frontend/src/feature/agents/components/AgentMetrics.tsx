import { Stack } from "@mantine/core";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { MetricStrip } from "@/components/MetricStrip";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { automationQueries, isActivityLive } from "@/lib/automationApi";
import { formatDuration, formatPercent } from "@/lib/format";
import type { AgentStatus } from "@/types/agent";

import { agentQueries } from "../queries/agentQueries";

interface AgentMetricsProps {
  status: AgentStatus | undefined;
  onStatusChange: (status: AgentStatus | undefined) => void;
}

/** First the agents themselves, then what they did with the tickets. */
export function AgentMetrics({ status, onStatusChange }: AgentMetricsProps) {
  const navigate = useNavigate();
  const overview = useQuery(agentQueries.overview()).data;
  const metrics = useQuery(automationQueries.metrics()).data;
  const activity = useQuery(automationQueries.activity()).data;
  useLiveRefresh(isActivityLive(activity));
  const showActivity = () => void navigate({ to: "/agents/activity" });

  return (
    <Stack gap="xs">
      <MetricStrip
        label="Tình trạng Agent"
        metrics={[
          {
            key: "total",
            label: "Tổng số Agent",
            value: overview?.total ?? null,
            isActive: !status,
            onSelect: () => onStatusChange(undefined),
          },
          {
            key: "active",
            label: "Đang bật",
            value: overview?.active ?? null,
            isActive: status === "active",
            onSelect: () => onStatusChange(status === "active" ? undefined : "active"),
          },
          {
            key: "running",
            label: "Đang chạy",
            value: metrics?.runningAgents ?? null,
            onSelect: showActivity,
          },
          { key: "idle", label: "Đang rảnh", value: metrics?.idleAgents ?? null },
          {
            key: "failing",
            label: "Có lỗi",
            value: metrics?.failingAgents ?? null,
            danger: (metrics?.failingAgents ?? 0) > 0,
            onSelect: () => void navigate({ to: "/agents/runs", search: { status: "failed" } }),
          },
        ]}
      />
      <MetricStrip
        label="Kết quả xử lý ticket"
        metrics={[
          {
            key: "queued",
            label: "Ticket chờ",
            value: metrics?.queuedTickets ?? null,
            onSelect: showActivity,
          },
          {
            key: "resolved",
            label: "AI giải quyết trọn vẹn",
            value: metrics?.fullyResolved ?? null,
          },
          { key: "partial", label: "Xử lý một phần", value: metrics?.partiallyResolved ?? null },
          { key: "handedOff", label: "Chuyển người", value: metrics?.handedOff ?? null },
          {
            key: "rate",
            label: "Tỷ lệ tự động",
            value: metrics ? formatPercent(metrics.automationRate) : null,
          },
          {
            key: "duration",
            label: "Thời gian trung bình",
            value: metrics ? formatDuration(metrics.averageProcessingMs) : null,
          },
        ]}
      />
    </Stack>
  );
}
