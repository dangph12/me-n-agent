import { Button, Group, Text } from "@mantine/core";
import { modals } from "@mantine/modals";

import { openRejectDialog } from "@/components/openRejectDialog";
import { useApiMutation } from "@/hooks/useApiMutation";
import { automationApi } from "@/lib/automationApi";
import type { TicketIssue } from "@/types/automation";

import { TextDialog, TransferDialog } from "./IssueDialogs";

import detailClasses from "../detail/TicketDetail.module.css";

function openNote({ id, title }: TicketIssue): void {
  modals.open({
    title: `Ghi chú cho ${id}`,
    children: (
      <TextDialog
        label="Nội dung"
        submitLabel="Thêm ghi chú"
        successMessage="Đã thêm ghi chú"
        submit={(content) => automationApi.addIssueNote(id, content)}
      >
        <Text size="sm">{title}</Text>
      </TextDialog>
    ),
  });
}

function openComplete({ id, title, nextAction }: TicketIssue): void {
  modals.open({
    title: `Hoàn thành ${id}`,
    children: (
      <TextDialog
        label="Cách xử lý"
        submitLabel="Hoàn thành"
        successMessage={`Đã hoàn thành ${id}`}
        initialValue={nextAction}
        submit={(resolution) => automationApi.completeIssue(id, resolution)}
      >
        <Text size="sm">{title}</Text>
      </TextDialog>
    ),
  });
}

function openReply({ id, title, missingData }: TicketIssue): void {
  modals.open({
    title: `Bổ sung thông tin cho ${id}`,
    children: (
      <TextDialog
        label="Câu trả lời của người yêu cầu"
        submitLabel="Gửi câu trả lời"
        successMessage="Đã bổ sung thông tin, Agent xử lý tiếp"
        submit={(content) => automationApi.replyIssue(id, content)}
      >
        <Text size="sm">{title}. Agent cần biết:</Text>
        <ul className={detailClasses.list}>
          {missingData.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <Text size="sm" c="dimmed">
          Bản demo không có hộp thư, nên kỹ thuật viên nhập thay câu trả lời của người yêu cầu.
        </Text>
      </TextDialog>
    ),
  });
}

function openReject({ id }: TicketIssue): void {
  openRejectDialog({
    runId: id,
    description: "Agent không thực hiện hành động này. Vấn đề được chuyển cho kỹ thuật viên.",
    reject: ({ id: issueId, reason }) => automationApi.rejectIssue(issueId, reason),
  });
}

/** What a person can do with one issue; only the actions its status allows are offered. */
export function IssueActions({ issue }: { issue: TicketIssue }) {
  const { id, status } = issue;
  const accept = useApiMutation({
    mutationFn: () => automationApi.acceptIssue(id),
    successMessage: `Bạn đã nhận ${id}`,
  });
  const rerun = useApiMutation({
    mutationFn: () => automationApi.rerunIssue(id),
    successMessage: `Agent đang chạy lại ${id}`,
  });
  const approve = useApiMutation({
    mutationFn: () => automationApi.approveIssue(id),
    successMessage: "Đã phê duyệt, Agent thực hiện hành động",
  });
  const isEscalated = status === "escalated";
  const isWithTechnician = isEscalated || status === "human_in_progress";

  return (
    <Group gap="xs" role="group" aria-label={`Thao tác với ${id}`}>
      {isEscalated && (
        <Button size="xs" loading={accept.isPending} onClick={() => accept.mutate()}>
          Nhận xử lý
        </Button>
      )}
      {isWithTechnician && (
        <>
          <Button
            size="xs"
            variant={isEscalated ? "default" : "filled"}
            onClick={() => openComplete(issue)}
          >
            Hoàn thành
          </Button>
          <Button
            size="xs"
            variant="default"
            onClick={() =>
              modals.open({ title: `Chuyển ${id}`, children: <TransferDialog issue={issue} /> })
            }
          >
            Chuyển người khác
          </Button>
          <Button
            size="xs"
            variant="default"
            loading={rerun.isPending}
            onClick={() => rerun.mutate()}
          >
            Chạy lại Agent
          </Button>
        </>
      )}
      {status === "waiting_approval" && (
        <>
          <Button size="xs" loading={approve.isPending} onClick={() => approve.mutate()}>
            Phê duyệt
          </Button>
          <Button
            size="xs"
            variant="default"
            disabled={approve.isPending}
            onClick={() => openReject(issue)}
          >
            Từ chối
          </Button>
        </>
      )}
      {status === "waiting_input" && (
        <Button size="xs" onClick={() => openReply(issue)}>
          Bổ sung thông tin
        </Button>
      )}
      <Button size="xs" variant="subtle" onClick={() => openNote(issue)}>
        Thêm ghi chú
      </Button>
    </Group>
  );
}
