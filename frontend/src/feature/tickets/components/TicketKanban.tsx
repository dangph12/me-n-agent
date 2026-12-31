import { Text } from "@mantine/core";
import { type DragEvent, useState } from "react";

import { getNextStatuses, TICKET_STATUS_LABELS, TICKET_STATUSES } from "@/lib/ticketRules";
import type { Ticket, TicketStatus } from "@/types/ticket";

import { useTicketActions } from "../hooks/useTicketActions";
import { TicketCard } from "./TicketCard";

import classes from "./TicketList.module.css";
import tableClasses from "@/components/DataTable.module.css";

/** Board by status. Dragging is a shortcut; the card menu changes status by keyboard and touch. */
export function TicketKanban({ tickets }: { tickets: Ticket[] }) {
  const actions = useTicketActions();
  const [dragged, setDragged] = useState<Ticket | null>(null);
  const [hoveredStatus, setHoveredStatus] = useState<TicketStatus | null>(null);
  const allowed = dragged ? getNextStatuses(dragged) : [];

  const stopDragging = () => {
    setDragged(null);
    setHoveredStatus(null);
  };

  const acceptDrag = (event: DragEvent, status: TicketStatus) => {
    if (!allowed.includes(status)) return;
    event.preventDefault();
    setHoveredStatus(status);
  };

  return (
    <div className={classes.board}>
      {TICKET_STATUSES.map((status) => {
        const items = tickets.filter((ticket) => ticket.status === status);
        const canDrop = allowed.includes(status);
        return (
          <section
            key={status}
            className={classes.column}
            aria-label={TICKET_STATUS_LABELS[status]}
            data-can-drop={canDrop}
            data-over={canDrop && hoveredStatus === status}
            onDragEnter={(event) => acceptDrag(event, status)}
            onDragOver={(event) => acceptDrag(event, status)}
            onDrop={(event) => {
              event.preventDefault();
              if (dragged && canDrop) actions.changeStatus(dragged, status);
              stopDragging();
            }}
          >
            <div className={classes.columnHeader}>
              <span>{TICKET_STATUS_LABELS[status]}</span>
              <span className={tableClasses.muted}>{items.length}</span>
            </div>
            <div className={classes.columnBody}>
              {items.length === 0 && (
                <Text size="xs" c="dimmed" ta="center" py="md">
                  Không có ticket
                </Text>
              )}
              {items.map((ticket) => (
                <TicketCard
                  key={ticket.id}
                  ticket={ticket}
                  hideStatus
                  draggable
                  data-dragging={dragged?.id === ticket.id}
                  onDragStart={(event) => {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", ticket.id);
                    setDragged(ticket);
                  }}
                  onDragEnd={stopDragging}
                />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
