import { Select, Text, Textarea } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";

import { DialogForm } from "@/components/DialogForm";
import { useApiMutation } from "@/hooks/useApiMutation";
import { automationApi } from "@/lib/automationApi";
import { AVAILABILITY_LABELS } from "@/lib/automationRules";
import { referenceQueries } from "@/lib/referenceQueries";
import type { TicketIssue } from "@/types/automation";

interface TextDialogProps {
  label: string;
  submitLabel: string;
  successMessage: string;
  initialValue?: string;
  submit: (text: string) => Promise<unknown>;
  /** Shown above the field. */
  children?: ReactNode;
}

/** Dialog body that asks for one required text. */
export function TextDialog({
  label,
  submitLabel,
  successMessage,
  initialValue = "",
  submit,
  children,
}: TextDialogProps) {
  const [text, setText] = useState(initialValue);
  const save = useApiMutation({
    mutationFn: () => submit(text.trim()),
    successMessage,
    onSuccess: () => modals.closeAll(),
  });
  return (
    <DialogForm
      submitLabel={submitLabel}
      isPending={save.isPending}
      isDisabled={!text.trim()}
      onSubmit={() => save.mutate()}
    >
      {children}
      <Textarea
        label={label}
        withAsterisk
        autosize
        minRows={3}
        value={text}
        onChange={(event) => setText(event.currentTarget.value)}
        data-autofocus
      />
    </DialogForm>
  );
}

export function TransferDialog({ issue }: { issue: TicketIssue }) {
  const [technicianId, setTechnicianId] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const technicians = useQuery(referenceQueries.technicians());
  const transfer = useApiMutation({
    mutationFn: (receiverId: string) =>
      automationApi.transferIssue(issue.id, { technicianId: receiverId, reason: reason.trim() }),
    successMessage: ({ technician }) => `Đã chuyển vấn đề cho ${technician?.name ?? "người nhận"}`,
    onSuccess: () => modals.closeAll(),
  });
  return (
    <DialogForm
      submitLabel="Chuyển"
      isPending={transfer.isPending}
      isDisabled={!technicianId || !reason.trim()}
      onSubmit={() => technicianId && transfer.mutate(technicianId)}
    >
      <Text size="sm">{issue.title}</Text>
      <Select
        label="Kỹ thuật viên"
        withAsterisk
        placeholder="Chọn người nhận"
        searchable
        data={(technicians.data ?? [])
          .filter((person) => person.id !== issue.technicianId)
          .map((person) => ({
            value: person.id,
            label: `${person.name} (${AVAILABILITY_LABELS[person.availability]}, ${person.openTickets}/${person.maxOpenTickets} ticket)`,
          }))}
        value={technicianId}
        onChange={setTechnicianId}
      />
      <Textarea
        label="Lý do"
        withAsterisk
        autosize
        minRows={2}
        value={reason}
        onChange={(event) => setReason(event.currentTarget.value)}
      />
    </DialogForm>
  );
}
