import { Alert, Button, Code, Drawer, Group, Stack, Text } from "@mantine/core";
import { IconCheck, IconPlayerStop, IconRefresh, IconX } from "@tabler/icons-react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { RunStatusBadge } from "@/components/AgentBadges";
import { QueryView, RowsSkeleton } from "@/components/QueryView";
import { StepTrace } from "@/components/StepTrace";
import { useLiveRefresh } from "@/hooks/useLiveRefresh";
import { isRunLive, TOOLS } from "@/lib/agentCatalog";
import { RUN_TRIGGER_LABELS } from "@/lib/automationRules";
import { formatDateTime, formatDuration, formatPercent } from "@/lib/format";
import type { AgentRun } from "@/types/agent";

import { useRunActions } from "../hooks/useRunActions";
import { agentQueries } from "../queries/agentQueries";
import { canRetryRun, describePurpose } from "../utils/runRules";

import classes from "./RunDetail.module.css";

function RunButtons({ run }: { run: AgentRun }) {
  const { retry, cancel, approve, apply, openReject } = useRunActions();
  const canApply = run.status === "success" && run.proposalState === "pending" && !run.isTest;
  return (
    <div className={classes.actions}>
      {isRunLive(run.status) && (
        <Button
          size="xs"
          variant="default"
          leftSection={<IconPlayerStop size={14} />}
          loading={cancel.isPending}
          onClick={() => cancel.mutate(run.id)}
        >
          Dừng
        </Button>
      )}
      {canRetryRun(run) && (
        <Button
          size="xs"
          leftSection={<IconRefresh size={14} />}
          loading={retry.isPending}
          onClick={() => retry.mutate(run.id)}
        >
          {run.issueId ? "Chạy lại vấn đề này" : "Chạy lại"}
        </Button>
      )}
      {run.status === "waiting_approval" && (
        <>
          <Button
            size="xs"
            leftSection={<IconCheck size={14} />}
            loading={approve.isPending}
            onClick={() => approve.mutate(run.id)}
          >
            Phê duyệt
          </Button>
          <Button
            size="xs"
            variant="default"
            leftSection={<IconX size={14} />}
            onClick={() => openReject(run.id)}
          >
            Từ chối
          </Button>
        </>
      )}
      {canApply && (
        <Button
          size="xs"
          leftSection={<IconCheck size={14} />}
          loading={apply.isPending}
          onClick={() => apply.mutate({ id: run.id })}
        >
          Áp dụng đề xuất
        </Button>
      )}
    </div>
  );
}

function RunFacts({ run }: { run: AgentRun }) {
  const workflowRunId = run.workflowRunId ?? run.processId;
  return (
    <dl className={classes.facts}>
      <dt>Agent</dt>
      <dd>
        <Link to="/agents/$agentId" params={{ agentId: run.agentId }}>
          {run.agentName}
        </Link>
      </dd>
      <dt>Ticket</dt>
      <dd>
        {run.ticketId ? (
          <Link to="/tickets/$ticketId" params={{ ticketId: run.ticketId }}>
            {run.ticketId}
          </Link>
        ) : (
          "Không gắn ticket"
        )}
      </dd>
      <dt>Nhiệm vụ</dt>
      <dd>{describePurpose(run)}</dd>
      {run.issueId && (
        <>
          <dt>Mã vấn đề</dt>
          <dd>{run.issueId}</dd>
        </>
      )}
      {workflowRunId && (
        <>
          <dt>Mã quy trình</dt>
          <dd>{workflowRunId}</dd>
        </>
      )}
      <dt>Kích hoạt</dt>
      <dd>{run.isTest ? "Chạy thử" : RUN_TRIGGER_LABELS[run.trigger]}</dd>
      <dt>Bắt đầu</dt>
      <dd>{formatDateTime(run.startedAt)}</dd>
      <dt>Kết thúc</dt>
      <dd>{formatDateTime(run.finishedAt)}</dd>
      <dt>Thời gian chạy</dt>
      <dd>{formatDuration(run.durationMs)}</dd>
      <dt>Độ tin cậy</dt>
      <dd>{formatPercent(run.confidence)}</dd>
      <dt>Số lần thử lại</dt>
      <dd>{run.retryCount}</dd>
    </dl>
  );
}

function GuardNotice({ guard }: Pick<AgentRun, "guard">) {
  return (
    <>
      {guard.isSuspicious && (
        <Alert color="red" variant="light" title="Nội dung có dấu hiệu điều khiển Agent">
          Đọc lại ticket trước khi áp dụng kết quả này.
        </Alert>
      )}
      {guard.masked.length > 0 && (
        <Text size="sm" c="dimmed">
          Đã che trước khi Agent đọc: {guard.masked.join(", ")}
        </Text>
      )}
    </>
  );
}

function RunDetail({ run }: { run: AgentRun }) {
  return (
    <Stack gap="md">
      <Group justify="space-between">
        <RunStatusBadge status={run.status} />
        <RunButtons run={run} />
      </Group>
      {run.error && (
        <Alert color="red" variant="light" title="Lượt chạy không hoàn thành">
          {run.error}
        </Alert>
      )}
      <GuardNotice guard={run.guard} />
      <RunFacts run={run} />

      <section className={classes.section}>
        <h3 className={classes.heading}>Các bước thực thi</h3>
        <StepTrace
          steps={run.steps.map(({ name, tool, status, durationMs, detail }) => ({
            key: name,
            name,
            status,
            durationMs,
            detail,
            note: tool ? `Công cụ: ${TOOLS[tool].label}` : undefined,
          }))}
        />
      </section>

      {run.output && (
        <section className={classes.section}>
          <h3 className={classes.heading}>Kết quả</h3>
          <Text size="sm" mb="sm">
            {run.output.summary}
          </Text>
          <dl className={classes.facts}>
            {run.output.findings.flatMap(({ label, value }) => [
              <dt key={`${label}-name`}>{label}</dt>,
              <dd key={`${label}-value`}>{value}</dd>,
            ])}
          </dl>
        </section>
      )}

      {run.previousErrors.length > 0 && (
        <section className={classes.section}>
          <h3 className={classes.heading}>Lỗi ở các lần chạy trước</h3>
          {run.previousErrors.map((error, index) => (
            <Text key={index} size="sm" c="dimmed">
              Lần {index + 1}: {error}
            </Text>
          ))}
        </section>
      )}

      <section className={classes.section}>
        <h3 className={classes.heading}>Dữ liệu đầu vào</h3>
        <Code block style={{ whiteSpace: "pre-wrap" }}>
          {run.input}
        </Code>
      </section>
    </Stack>
  );
}

interface RunDetailDrawerProps {
  runId: string | undefined;
  onClose: () => void;
}

/** Execution trace of one run. It follows the run live while the agent is still working. */
export function RunDetailDrawer({ runId, onClose }: RunDetailDrawerProps) {
  const run = useQuery({ ...agentQueries.run(runId ?? ""), enabled: Boolean(runId) });
  useLiveRefresh(run.data ? isRunLive(run.data.status) : false);

  return (
    <Drawer
      opened={Boolean(runId)}
      onClose={onClose}
      position="right"
      size="min(520px, 100vw)"
      title={<Text fw={600}>Lượt chạy {runId}</Text>}
    >
      {runId && (
        <QueryView query={run} loading={<RowsSkeleton rows={8} />}>
          {(data) => <RunDetail run={data} />}
        </QueryView>
      )}
    </Drawer>
  );
}
