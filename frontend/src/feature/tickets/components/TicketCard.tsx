import { Checkbox } from "@mantine/core";
import { Link } from "@tanstack/react-router";
import type { HTMLAttributes } from "react";

import { HandoffBadge } from "@/components/AutomationBadges";
import { PriorityBadge, SlaBadge, TicketStatusBadge } from "@/components/TicketBadges";
import { formatRelative } from "@/lib/format";
import type { HandoffStatus } from "@/types/automation";
import type { Ticket } from "@/types/ticket";

import { AiSummary } from "./automation/AiProgress";
import { TicketActionMenu } from "./TicketActionMenu";

import classes from "./TicketList.module.css";
import tableClasses from "@/components/DataTable.module.css";

/** Cards only show a handover while somebody still has to take it. */
const NEEDS_RECEIVER: readonly HandoffStatus[] = ["group_queue", "waiting"];

interface TicketCardProps extends Omit<HTMLAttributes<HTMLElement>, "onSelect"> {
  ticket: Ticket;
  /** The board already groups by status, so it hides the badge. */
  hideStatus?: boolean;
  isSelected?: boolean;
  onSelect?: () => void;
}

export function TicketCard({
  ticket,
  hideStatus,
  isSelected,
  onSelect,
  ...articleProps
}: TicketCardProps) {
  return (
    <article className={classes.card} data-selected={isSelected} {...articleProps}>
      <div className={classes.cardTop}>
        <span className={classes.badges}>
          {onSelect && (
            <Checkbox
              size="xs"
              aria-label={`Chọn ${ticket.id}`}
              checked={isSelected}
              onChange={onSelect}
            />
          )}
          <span className={tableClasses.muted}>{ticket.id}</span>
        </span>
        <TicketActionMenu ticket={ticket} />
      </div>
      <Link
        to="/tickets/$ticketId"
        params={{ ticketId: ticket.id }}
        className={tableClasses.link}
        draggable={false}
      >
        <h3 className={classes.cardTitle}>{ticket.title}</h3>
      </Link>
      <div className={classes.badges}>
        <PriorityBadge priority={ticket.priority} />
        {!hideStatus && <TicketStatusBadge status={ticket.status} />}
        <SlaBadge ticket={ticket} />
        {NEEDS_RECEIVER.includes(ticket.ai.handoff) && <HandoffBadge status={ticket.ai.handoff} />}
      </div>
      <AiSummary ai={ticket.ai} />
      <div className={classes.cardMeta}>
        <span>{ticket.technician?.name ?? "Chưa phân công"}</span>
        <span>{formatRelative(ticket.updatedAt)}</span>
      </div>
    </article>
  );
}
