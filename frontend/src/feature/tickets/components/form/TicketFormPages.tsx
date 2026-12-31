import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";

import { Page } from "@/components/Page";
import { QueryView, RowsSkeleton } from "@/components/QueryView";
import { useApiMutation } from "@/hooks/useApiMutation";
import type { TicketFields } from "@/types/ticket";

import { ticketApi } from "../../api/ticketApi";
import { ticketQueries } from "../../queries/ticketQueries";
import { EMPTY_TICKET, pickTicketFields } from "../../utils/ticketForm";
import { TicketForm } from "./TicketForm";

export function TicketCreatePage() {
  const navigate = useNavigate();
  const create = useApiMutation({
    mutationFn: ticketApi.create,
    successMessage: (ticket) => `Đã tạo ${ticket.id}`,
    onSuccess: ({ id }) => void navigate({ to: "/tickets/$ticketId", params: { ticketId: id } }),
  });
  return (
    <Page title="Tạo ticket" description="Agent tiếp nhận sẽ tự chạy ngay sau khi ticket được tạo.">
      <TicketForm
        initialValues={EMPTY_TICKET}
        submitLabel="Tạo ticket"
        isPending={create.isPending}
        error={create.error}
        onSubmit={(fields) => create.mutate(fields)}
        onCancel={() => void navigate({ to: "/tickets" })}
      />
    </Page>
  );
}

export function TicketEditPage({ ticketId }: { ticketId: string }) {
  const navigate = useNavigate();
  const ticket = useQuery(ticketQueries.detail(ticketId));
  const openTicket = () => void navigate({ to: "/tickets/$ticketId", params: { ticketId } });
  const save = useApiMutation({
    mutationFn: (fields: TicketFields) => ticketApi.update(ticketId, fields),
    successMessage: `Đã lưu ${ticketId}`,
    onSuccess: openTicket,
  });
  return (
    <Page
      title={`Chỉnh sửa ${ticketId}`}
      description="Agent tự động sẽ không ghi đè những trường bạn sửa ở đây."
    >
      <QueryView query={ticket} loading={<RowsSkeleton rows={8} height={36} />}>
        {(data) => (
          <TicketForm
            initialValues={pickTicketFields(data)}
            submitLabel="Lưu thay đổi"
            isPending={save.isPending}
            error={save.error}
            onSubmit={(fields) => save.mutate(fields)}
            onCancel={openTicket}
          />
        )}
      </QueryView>
    </Page>
  );
}
