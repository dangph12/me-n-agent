import { Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useState } from "react";

import { DialogForm } from "@/components/DialogForm";
import { TicketSelect } from "@/components/TicketSelect";
import { useApiMutation } from "@/hooks/useApiMutation";

import { ticketApi } from "../../api/ticketApi";
import { reportBulkResult } from "../../utils/reportBulkResult";

interface MergeDialogProps {
  ticketIds: string[];
  suggestedTargetId?: string;
  onMerged?: () => void;
}

export function MergeDialog({ ticketIds, suggestedTargetId, onMerged }: MergeDialogProps) {
  const [targetId, setTargetId] = useState<string | null>(suggestedTargetId ?? null);
  const merge = useApiMutation({
    mutationFn: () =>
      ticketApi.bulkUpdate(ticketIds, { action: "merge", targetId: targetId ?? "" }),
    onSuccess: (result) => {
      reportBulkResult(result);
      modals.closeAll();
      onMerged?.();
    },
  });

  return (
    <DialogForm
      submitLabel="Gộp ticket"
      isDanger
      isPending={merge.isPending}
      isDisabled={!targetId}
      onSubmit={() => merge.mutate()}
    >
      <Text size="sm">
        {ticketIds.length === 1 ? ticketIds[0] : `${ticketIds.length} ticket đã chọn`} sẽ được đóng
        và liên kết với ticket gốc. Không thể tách ra sau khi gộp.
      </Text>
      <TicketSelect
        label="Ticket gốc"
        withAsterisk
        value={targetId}
        onChange={setTargetId}
        excludedIds={ticketIds.length === 1 ? ticketIds : []}
      />
    </DialogForm>
  );
}
