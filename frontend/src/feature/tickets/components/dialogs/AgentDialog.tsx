import { Select } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { DialogForm } from "@/components/DialogForm";
import { agentQueries } from "@/feature/agents";
import { useApiMutation } from "@/hooks/useApiMutation";
import { toOptions } from "@/lib/referenceQueries";
import type { Ticket } from "@/types/ticket";

import { ticketApi } from "../../api/ticketApi";

export function AgentDialog({ ticket }: { ticket: Pick<Ticket, "id" | "agentId"> }) {
  const [agentId, setAgentId] = useState(ticket.agentId);
  const agents = useQuery(agentQueries.options());
  const assign = useApiMutation({
    mutationFn: () => ticketApi.update(ticket.id, { agentId }),
    successMessage: agentId ? "Đã gán Agent phụ trách" : "Đã bỏ Agent phụ trách",
    onSuccess: () => modals.closeAll(),
  });
  return (
    <DialogForm
      submitLabel="Lưu"
      isPending={assign.isPending}
      isDisabled={agentId === ticket.agentId}
      onSubmit={() => assign.mutate()}
    >
      <Select
        label="Agent phụ trách"
        description="Chỉ gán Agent. Dùng Chạy Agent để bắt đầu xử lý."
        placeholder="Chọn Agent"
        clearable
        data={toOptions(agents.data?.items)}
        value={agentId}
        onChange={setAgentId}
      />
    </DialogForm>
  );
}
