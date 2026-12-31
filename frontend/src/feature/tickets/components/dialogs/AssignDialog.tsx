import { Select, Textarea } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { DialogForm } from "@/components/DialogForm";
import { useApiMutation } from "@/hooks/useApiMutation";
import { referenceQueries, toOptions } from "@/lib/referenceQueries";
import type { Ticket } from "@/types/ticket";

import { ticketApi } from "../../api/ticketApi";

export type AssignableTicket = Pick<Ticket, "id" | "groupId" | "technicianId">;

export function AssignDialog({ ticket }: { ticket: AssignableTicket }) {
  const [groupId, setGroupId] = useState(ticket.groupId);
  const [technicianId, setTechnicianId] = useState<string | null>(ticket.technicianId);
  const [reason, setReason] = useState("");
  const groups = useQuery(referenceQueries.groups());
  const technicians = useQuery(referenceQueries.technicians());
  const isHandover = ticket.technicianId !== null;

  const assign = useApiMutation({
    mutationFn: () =>
      technicianId
        ? ticketApi.assign(ticket.id, { technicianId, reason: reason.trim() })
        : ticketApi.update(ticket.id, { groupId, reason: reason.trim() }),
    successMessage: (updated) =>
      updated.technician
        ? `${updated.id} đã giao cho ${updated.technician.name}`
        : `${updated.id} đã chuyển sang nhóm ${updated.group?.name ?? ""}`,
    onSuccess: () => modals.closeAll(),
  });

  const members = (technicians.data ?? []).filter(
    (person) => !groupId || person.groupId === groupId,
  );
  const isUnchanged = technicianId === ticket.technicianId && groupId === ticket.groupId;

  return (
    <DialogForm
      submitLabel={isHandover ? "Chuyển giao" : "Phân công"}
      isPending={assign.isPending}
      isDisabled={isUnchanged || (isHandover && !reason.trim())}
      onSubmit={() => assign.mutate()}
    >
      <Select
        label="Nhóm xử lý"
        data={toOptions(groups.data)}
        value={groupId}
        allowDeselect={false}
        onChange={(value) => {
          setGroupId(value);
          setTechnicianId(null);
        }}
      />
      <Select
        label="Kỹ thuật viên"
        description="Để trống nếu chỉ chuyển nhóm"
        placeholder="Chọn người xử lý"
        searchable
        clearable
        data={members.map((person) => ({
          value: person.id,
          label: `${person.name} (${person.level}, ${person.openTickets}/${person.maxOpenTickets} ticket${person.onShift ? "" : ", ngoài ca"})`,
        }))}
        value={technicianId}
        onChange={setTechnicianId}
      />
      <Textarea
        label="Lý do"
        withAsterisk={isHandover}
        description={isHandover ? "Bắt buộc khi chuyển giao" : undefined}
        autosize
        minRows={2}
        value={reason}
        onChange={(event) => setReason(event.currentTarget.value)}
      />
    </DialogForm>
  );
}
