import { Button, Drawer, Group, Modal, Stack, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useState } from "react";

import { DialogForm } from "@/components/DialogForm";
import { EmptyState } from "@/components/QueryView";
import { TicketSelect } from "@/components/TicketSelect";
import { useApiMutation } from "@/hooks/useApiMutation";
import { formatDateTime } from "@/lib/format";
import type { WorkflowGraph, WorkflowRun, WorkflowVersion } from "@/types/workflow";

import { workflowApi } from "../../api/workflowApi";

import classes from "./Designer.module.css";

export interface TestDialogProps {
  workflowId: string;
  onStarted: (run: WorkflowRun) => void;
}

export function TestDialog({ workflowId, onStarted }: TestDialogProps) {
  const [ticketId, setTicketId] = useState<string | null>(null);
  const start = useApiMutation({
    mutationFn: () => workflowApi.test(workflowId, ticketId ?? ""),
    onSuccess: (run) => {
      modals.closeAll();
      onStarted(run);
    },
  });
  return (
    <DialogForm
      submitLabel="Chạy thử"
      isPending={start.isPending}
      isDisabled={!ticketId}
      onSubmit={() => start.mutate()}
    >
      <Text size="sm">
        Chạy thử dùng bản nháp vừa lưu, không thay đổi ticket và không gửi thông báo.
      </Text>
      <TicketSelect label="Ticket mẫu" withAsterisk value={ticketId} onChange={setTicketId} />
    </DialogForm>
  );
}

interface VersionsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  versions: WorkflowVersion[];
  onRestore: (graph: WorkflowGraph) => void;
}

export function VersionsDrawer({ isOpen, onClose, versions, onRestore }: VersionsDrawerProps) {
  return (
    <Drawer
      opened={isOpen}
      onClose={onClose}
      position="right"
      title={<Text fw={600}>Lịch sử phiên bản</Text>}
    >
      {versions.length === 0 && (
        <EmptyState
          title="Chưa có phiên bản"
          description="Mỗi lần xuất bản sẽ lưu lại một phiên bản để quay về khi cần."
        />
      )}
      <Stack gap={0}>
        {versions.toReversed().map(({ version, publishedAt, publishedBy, graph }, index) => (
          <div key={version} className={classes.version}>
            <div>
              <Text size="sm" fw={600}>
                Phiên bản {version}
                {index === 0 ? " (mới nhất)" : ""}
              </Text>
              <Text size="xs" c="dimmed">
                {publishedBy}, {formatDateTime(publishedAt)}, {graph.nodes.length} node
              </Text>
            </div>
            <Button size="compact-xs" variant="default" onClick={() => onRestore(graph)}>
              Nạp vào bản nháp
            </Button>
          </div>
        ))}
      </Stack>
    </Drawer>
  );
}

interface LeaveDialogProps {
  isOpen: boolean;
  onStay: () => void;
  onLeave: () => void;
}

export function LeaveDialog({ isOpen, onStay, onLeave }: LeaveDialogProps) {
  return (
    <Modal opened={isOpen} onClose={onStay} title="Bỏ các thay đổi chưa lưu?">
      <Text size="sm">Sơ đồ có thay đổi chưa lưu. Rời trang sẽ mất những thay đổi này.</Text>
      <Group justify="flex-end" gap="xs" mt="md">
        <Button variant="default" onClick={onStay}>
          Ở lại
        </Button>
        <Button color="red" onClick={onLeave}>
          Bỏ thay đổi
        </Button>
      </Group>
    </Modal>
  );
}
