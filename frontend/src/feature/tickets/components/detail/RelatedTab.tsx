import { Button, Stack } from "@mantine/core";
import { IconArrowMerge } from "@tabler/icons-react";

import { Panel } from "@/components/Page";
import type { TicketDetail } from "@/types/ticket";

import { useTicketActions } from "../../hooks/useTicketActions";
import { TicketLinks } from "./TicketLinks";

export function RelatedTab({ ticket }: { ticket: TicketDetail }) {
  const { merge } = useTicketActions();
  return (
    <Stack gap="md">
      <Panel title="Ticket liên quan">
        <TicketLinks tickets={ticket.relatedTickets} emptyText="Chưa có ticket liên quan." />
      </Panel>
      <Panel
        title="Ticket đã gộp vào đây"
        actions={
          <Button
            size="compact-sm"
            variant="default"
            leftSection={<IconArrowMerge size={14} />}
            disabled={ticket.mergedIntoId !== null}
            onClick={() => merge(ticket)}
          >
            Gộp vào ticket khác
          </Button>
        }
      >
        <TicketLinks tickets={ticket.mergedTickets} emptyText="Chưa có ticket nào được gộp." />
      </Panel>
      <Panel title="Ticket tương tự do Copilot tìm thấy">
        <TicketLinks
          tickets={ticket.analysis?.similarTickets ?? []}
          emptyText="Chạy phân tích ở khung AI Copilot để tìm ticket tương tự."
        />
      </Panel>
    </Stack>
  );
}
