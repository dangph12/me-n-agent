import { Button, Menu, Select, Text, Textarea } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { DialogForm } from "@/components/DialogForm";
import { useApiMutation } from "@/hooks/useApiMutation";
import { referenceQueries, toOptions } from "@/lib/referenceQueries";
import {
  TICKET_PRIORITIES,
  TICKET_PRIORITY_LABELS,
  TICKET_STATUS_LABELS,
  TICKET_STATUSES,
} from "@/lib/ticketRules";
import type { BulkAction, TicketStatus } from "@/types/ticket";

import { ticketApi } from "../api/ticketApi";
import { reportBulkResult } from "../utils/reportBulkResult";
import { MergeDialog } from "./dialogs/MergeDialog";

import classes from "./TicketList.module.css";

interface BulkDialogProps {
  ids: string[];
  onDone: () => void;
}

function useBulkUpdate({ ids, onDone }: BulkDialogProps) {
  return useApiMutation({
    mutationFn: (action: BulkAction) => ticketApi.bulkUpdate(ids, action),
    onSuccess: (result) => {
      reportBulkResult(result);
      modals.closeAll();
      onDone();
    },
  });
}

function BulkAssignDialog(props: BulkDialogProps) {
  const [technicianId, setTechnicianId] = useState<string | null>(null);
  const technicians = useQuery(referenceQueries.technicians());
  const update = useBulkUpdate(props);
  return (
    <DialogForm
      submitLabel={`Giao ${props.ids.length} ticket`}
      isPending={update.isPending}
      isDisabled={!technicianId}
      onSubmit={() => technicianId && update.mutate({ action: "assign", technicianId })}
    >
      <Select
        label="Kỹ thuật viên"
        description="Nhóm xử lý sẽ đổi theo nhóm của kỹ thuật viên"
        withAsterisk
        searchable
        data={toOptions(technicians.data)}
        value={technicianId}
        onChange={setTechnicianId}
      />
    </DialogForm>
  );
}

function BulkStatusDialog({ status, ...props }: BulkDialogProps & { status: TicketStatus }) {
  const [resolution, setResolution] = useState("");
  const update = useBulkUpdate(props);
  const isResolving = status === "resolved";
  return (
    <DialogForm
      submitLabel="Đổi trạng thái"
      isDanger={status === "cancelled"}
      isPending={update.isPending}
      isDisabled={isResolving && !resolution.trim()}
      onSubmit={() => update.mutate({ action: "status", status, resolution })}
    >
      <Text size="sm">
        Chuyển {props.ids.length} ticket sang {TICKET_STATUS_LABELS[status].toLowerCase()}. Ticket
        không đủ điều kiện sẽ giữ nguyên và được báo lại.
      </Text>
      {isResolving && (
        <Textarea
          label="Cách xử lý chung"
          withAsterisk
          autosize
          minRows={3}
          value={resolution}
          onChange={(event) => setResolution(event.currentTarget.value)}
        />
      )}
    </DialogForm>
  );
}

export function BulkActionBar(props: BulkDialogProps) {
  const { ids, onDone } = props;
  const update = useBulkUpdate(props);

  return (
    <div className={classes.bulkBar} role="toolbar" aria-label="Thao tác hàng loạt">
      <Text size="sm" fw={600} mr={4}>
        Đã chọn {ids.length}
      </Text>
      <Button
        size="xs"
        variant="default"
        onClick={() =>
          modals.open({ title: "Phân công hàng loạt", children: <BulkAssignDialog {...props} /> })
        }
      >
        Phân công
      </Button>
      <Menu>
        <Menu.Target>
          <Button size="xs" variant="default">
            Đổi trạng thái
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          {TICKET_STATUSES.filter((status) => status !== "new").map((status) => (
            <Menu.Item
              key={status}
              onClick={() =>
                modals.open({
                  title: "Đổi trạng thái hàng loạt",
                  children: <BulkStatusDialog {...props} status={status} />,
                })
              }
            >
              {TICKET_STATUS_LABELS[status]}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
      <Menu>
        <Menu.Target>
          <Button size="xs" variant="default" loading={update.isPending}>
            Đổi ưu tiên
          </Button>
        </Menu.Target>
        <Menu.Dropdown>
          {TICKET_PRIORITIES.map((priority) => (
            <Menu.Item
              key={priority}
              onClick={() =>
                modals.openConfirmModal({
                  title: "Đổi mức ưu tiên hàng loạt",
                  children: `Đặt ${ids.length} ticket về ${priority} ${TICKET_PRIORITY_LABELS[priority].toLowerCase()} và tính lại hạn SLA.`,
                  labels: { confirm: "Đổi ưu tiên", cancel: "Hủy" },
                  onConfirm: () => update.mutate({ action: "priority", priority }),
                })
              }
            >
              {priority} {TICKET_PRIORITY_LABELS[priority]}
            </Menu.Item>
          ))}
        </Menu.Dropdown>
      </Menu>
      <Button
        size="xs"
        variant="default"
        onClick={() =>
          modals.open({
            title: "Gộp ticket đã chọn",
            children: <MergeDialog ticketIds={ids} onMerged={onDone} />,
          })
        }
      >
        Gộp
      </Button>
      <Button size="xs" variant="subtle" onClick={onDone}>
        Bỏ chọn
      </Button>
    </div>
  );
}
