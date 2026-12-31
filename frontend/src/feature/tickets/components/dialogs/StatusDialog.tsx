import { Text, Textarea } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useState } from "react";

import { DialogForm } from "@/components/DialogForm";
import { useApiMutation } from "@/hooks/useApiMutation";
import { TICKET_PRIORITY_LABELS, TICKET_STATUS_LABELS } from "@/lib/ticketRules";
import type { Ticket, TicketPriority, TicketStatus } from "@/types/ticket";

import { ticketApi } from "../../api/ticketApi";
import type { StatusDialogCopy } from "../../utils/confirmedStatuses";

interface StatusDialogProps {
  ticket: Pick<Ticket, "id" | "resolution">;
  status: TicketStatus;
  copy: StatusDialogCopy;
}

export function StatusDialog({ ticket, status, copy }: StatusDialogProps) {
  const [resolution, setResolution] = useState(ticket.resolution);
  const [reason, setReason] = useState("");
  const isResolving = status === "resolved";
  const change = useApiMutation({
    mutationFn: () =>
      ticketApi.changeStatus(ticket.id, {
        status,
        reason: reason.trim(),
        ...(isResolving ? { resolution } : {}),
      }),
    successMessage: `${ticket.id}: ${TICKET_STATUS_LABELS[status].toLowerCase()}`,
    onSuccess: () => modals.closeAll(),
  });
  const isMissing = isResolving ? !resolution.trim() : copy.needsReason && !reason.trim();

  return (
    <DialogForm
      submitLabel={copy.submitLabel}
      isDanger={copy.isDanger}
      isPending={change.isPending}
      isDisabled={isMissing}
      onSubmit={() => change.mutate()}
    >
      <Text size="sm">{copy.description}</Text>
      {isResolving ? (
        <Textarea
          label="Cách xử lý"
          withAsterisk
          autosize
          minRows={4}
          value={resolution}
          onChange={(event) => setResolution(event.currentTarget.value)}
          data-autofocus
        />
      ) : (
        <Textarea
          label="Lý do"
          withAsterisk={copy.needsReason}
          autosize
          minRows={2}
          value={reason}
          onChange={(event) => setReason(event.currentTarget.value)}
          data-autofocus
        />
      )}
    </DialogForm>
  );
}

interface LowerPriorityDialogProps {
  ticketId: string;
  priority: TicketPriority;
}

export function LowerPriorityDialog({ ticketId, priority }: LowerPriorityDialogProps) {
  const [reason, setReason] = useState("");
  const change = useApiMutation({
    mutationFn: () => ticketApi.update(ticketId, { priority, reason: reason.trim() }),
    successMessage: `${ticketId}: ưu tiên ${TICKET_PRIORITY_LABELS[priority].toLowerCase()}`,
    onSuccess: () => modals.closeAll(),
  });
  return (
    <DialogForm
      submitLabel="Hạ mức ưu tiên"
      isPending={change.isPending}
      isDisabled={!reason.trim()}
      onSubmit={() => change.mutate()}
    >
      <Text size="sm">
        Hạ xuống {priority} {TICKET_PRIORITY_LABELS[priority].toLowerCase()} sẽ nới hạn SLA của
        ticket. Lý do được lưu vào lịch sử.
      </Text>
      <Textarea
        label="Lý do"
        withAsterisk
        autosize
        minRows={2}
        value={reason}
        onChange={(event) => setReason(event.currentTarget.value)}
        data-autofocus
      />
    </DialogForm>
  );
}
