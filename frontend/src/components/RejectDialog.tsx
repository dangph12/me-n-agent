import { Text, Textarea } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useState } from "react";

import { DialogForm } from "@/components/DialogForm";
import { useApiMutation } from "@/hooks/useApiMutation";

export interface RejectDialogProps {
  runId: string;
  description: string;
  reject: (input: { id: string; reason: string }) => Promise<unknown>;
}

export function RejectDialog({ runId, description, reject }: RejectDialogProps) {
  const [reason, setReason] = useState("");
  const submit = useApiMutation({
    mutationFn: reject,
    successMessage: `Đã từ chối ${runId}`,
    onSuccess: () => modals.closeAll(),
  });
  return (
    <DialogForm
      submitLabel="Từ chối"
      isDanger
      isPending={submit.isPending}
      isDisabled={!reason.trim()}
      onSubmit={() => submit.mutate({ id: runId, reason: reason.trim() })}
    >
      <Text size="sm">{description}</Text>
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
