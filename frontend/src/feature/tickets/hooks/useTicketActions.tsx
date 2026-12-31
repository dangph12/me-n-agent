import { modals } from "@mantine/modals";
import { useNavigate } from "@tanstack/react-router";

import { useApiMutation } from "@/hooks/useApiMutation";
import { isFinished, TICKET_PRIORITY_LABELS, TICKET_STATUS_LABELS } from "@/lib/ticketRules";
import type { Ticket, TicketPriority, TicketStatus } from "@/types/ticket";

import { ticketApi } from "../api/ticketApi";
import { AgentDialog } from "../components/dialogs/AgentDialog";
import { AssignDialog } from "../components/dialogs/AssignDialog";
import { MergeDialog } from "../components/dialogs/MergeDialog";
import { LowerPriorityDialog, StatusDialog } from "../components/dialogs/StatusDialog";
import { CONFIRMED_STATUSES } from "../utils/confirmedStatuses";

/** Every action on one ticket, shared by the table, the cards, the board and the detail page. */
export function useTicketActions() {
  const navigate = useNavigate();
  const claim = useApiMutation({
    mutationFn: ticketApi.claim,
    successMessage: (ticket) => `Bạn đang xử lý ${ticket.id}`,
  });
  const duplicate = useApiMutation({
    mutationFn: ticketApi.duplicate,
    successMessage: (ticket) => `Đã tạo bản sao ${ticket.id}`,
    onSuccess: (ticket) =>
      void navigate({ to: "/tickets/$ticketId", params: { ticketId: ticket.id } }),
  });
  const moveStatus = useApiMutation({
    mutationFn: ({ id, status }: { id: string; status: TicketStatus }) =>
      ticketApi.changeStatus(id, { status }),
    successMessage: ({ id, status }) => `${id}: ${TICKET_STATUS_LABELS[status].toLowerCase()}`,
  });
  const raisePriority = useApiMutation({
    mutationFn: ({ id, priority }: { id: string; priority: TicketPriority }) =>
      ticketApi.update(id, { priority }),
    successMessage: ({ id, priority }) =>
      `${id}: ưu tiên ${TICKET_PRIORITY_LABELS[priority].toLowerCase()}`,
  });

  return {
    claim: (ticket: Ticket) => claim.mutate(ticket.id),
    duplicate: (ticket: Ticket) => duplicate.mutate(ticket.id),
    assign: (ticket: Ticket) =>
      modals.open({
        title: `${ticket.technicianId ? "Chuyển giao" : "Phân công"} ${ticket.id}`,
        children: <AssignDialog ticket={ticket} />,
      }),
    assignAgent: (ticket: Ticket) =>
      modals.open({
        title: `Gán Agent cho ${ticket.id}`,
        children: <AgentDialog ticket={ticket} />,
      }),
    merge: (ticket: Ticket) =>
      modals.open({
        title: `Gộp ${ticket.id}`,
        children: <MergeDialog ticketIds={[ticket.id]} />,
      }),
    changeStatus: (ticket: Ticket, status: TicketStatus) => {
      const isReopening = isFinished(ticket.status) && status === "in_progress";
      const copy = isReopening
        ? {
            submitLabel: "Mở lại ticket",
            description: "Ticket quay về trạng thái đang xử lý.",
            needsReason: true,
          }
        : CONFIRMED_STATUSES[status];
      if (!copy) {
        moveStatus.mutate({ id: ticket.id, status });
        return;
      }
      modals.open({
        title: `${copy.submitLabel}: ${ticket.id}`,
        children: <StatusDialog ticket={ticket} status={status} copy={copy} />,
      });
    },
    changePriority: (ticket: Ticket, priority: TicketPriority) => {
      // "P1" sorts before "P4", so a greater value means a lower priority.
      if (priority < ticket.priority) {
        raisePriority.mutate({ id: ticket.id, priority });
        return;
      }
      modals.open({
        title: `Hạ mức ưu tiên ${ticket.id}`,
        children: <LowerPriorityDialog ticketId={ticket.id} priority={priority} />,
      });
    },
  };
}

export type TicketActions = ReturnType<typeof useTicketActions>;
