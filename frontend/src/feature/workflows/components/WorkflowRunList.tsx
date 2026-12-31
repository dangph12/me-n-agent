import { Accordion, Button, Group, Text } from "@mantine/core";
import { IconCheck, IconRefresh, IconX } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";

import { RunStatusBadge } from "@/components/AgentBadges";
import { openRejectDialog } from "@/components/openRejectDialog";
import { StepTrace } from "@/components/StepTrace";
import { useApiMutation } from "@/hooks/useApiMutation";
import { formatDateTime } from "@/lib/format";
import type { NodeRun, WorkflowRun } from "@/types/workflow";

import { workflowApi } from "../api/workflowApi";

import tableClasses from "@/components/DataTable.module.css";

/** A waiting node either asks for a decision here or follows an agent run that asks for one. */
function WorkflowDecision({ run }: { run: WorkflowRun }) {
  const approve = useApiMutation({
    mutationFn: workflowApi.approveRun,
    successMessage: "Đã phê duyệt, workflow chạy tiếp",
  });
  const waitingNode = run.nodes.find((node) => node.status === "waiting");
  if (!waitingNode) return null;
  if (waitingNode.agentRunId) {
    return (
      <Text size="sm" mb="sm">
        Workflow chờ lượt chạy {waitingNode.agentRunId}. Phê duyệt lượt chạy đó để đi tiếp.
      </Text>
    );
  }
  return (
    <Group gap="xs" mb="sm">
      <Text size="sm">
        {waitingNode.label}:{" "}
        {waitingNode.approvedBy.length > 0
          ? `cấp tiếp theo cần một người khác duyệt, không phải ${waitingNode.approvedBy.join(", ")}.`
          : "cần bạn quyết định."}
      </Text>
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
        onClick={() =>
          openRejectDialog({
            runId: run.id,
            description: "Workflow dừng tại bước này. Các bước đã chạy không bị hoàn tác.",
            reject: workflowApi.rejectRun,
          })
        }
      >
        Từ chối
      </Button>
    </Group>
  );
}

function RerunButton({ runId }: { runId: string }) {
  const rerun = useApiMutation({
    mutationFn: workflowApi.rerun,
    successMessage: ({ id }) => `Đang chạy lại từ bước lỗi ở lượt ${id}`,
  });
  return (
    <Button
      size="xs"
      variant="default"
      mb="sm"
      leftSection={<IconRefresh size={14} />}
      loading={rerun.isPending}
      onClick={() => rerun.mutate(runId)}
    >
      Chạy lại từ bước lỗi
    </Button>
  );
}

function describeProgress({ attempts, approvedBy, requiredApprovals }: NodeRun): string {
  const parts: string[] = [];
  if (attempts > 1) parts.push(`Lần chạy thứ ${attempts}`);
  if (requiredApprovals > 1) {
    const names = approvedBy.length > 0 ? `: ${approvedBy.join(", ")}` : "";
    parts.push(`Đã duyệt ${approvedBy.length}/${requiredApprovals}${names}`);
  }
  return parts.join(". ");
}

export function WorkflowRunTrace({ run }: { run: WorkflowRun }) {
  return (
    <StepTrace
      steps={run.nodes.map((step) => ({
        key: step.nodeId,
        name: step.label,
        status: step.status,
        durationMs: step.durationMs,
        detail: step.detail,
        note: describeProgress(step),
      }))}
    />
  );
}

export function WorkflowRunList({ runs }: { runs: WorkflowRun[] }) {
  const firstWaiting = runs.find((run) => run.status === "waiting_approval");
  return (
    <Accordion variant="default" chevronPosition="left" defaultValue={firstWaiting?.id}>
      {runs.map((run) => (
        <Accordion.Item key={run.id} value={run.id}>
          <Accordion.Control>
            <Group gap="xs">
              <Text size="sm" fw={600}>
                {run.workflowName}
              </Text>
              <RunStatusBadge status={run.status} />
              <Text size="xs" c="dimmed">
                {run.id}, {run.isTest ? "chạy thử bản nháp" : `phiên bản ${run.version}`},{" "}
                {formatDateTime(run.startedAt)}
              </Text>
            </Group>
          </Accordion.Control>
          <Accordion.Panel>
            {run.rerunOfId && (
              <Text size="sm" mb="sm">
                Chạy tiếp từ bước lỗi của lượt {run.rerunOfId}. Các bước đã xong được giữ nguyên.
              </Text>
            )}
            <WorkflowDecision run={run} />
            {run.status === "failed" && !runs.some((other) => other.rerunOfId === run.id) && (
              <RerunButton runId={run.id} />
            )}
            <WorkflowRunTrace run={run} />
            <Group gap="md" mt="sm">
              <Link
                to="/agents/workflows/$workflowId"
                params={{ workflowId: run.workflowId }}
                className={tableClasses.link}
              >
                Mở workflow
              </Link>
              {run.ticketId && (
                <Link
                  to="/tickets/$ticketId"
                  params={{ ticketId: run.ticketId }}
                  className={tableClasses.link}
                >
                  Mở {run.ticketId}
                </Link>
              )}
            </Group>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}
