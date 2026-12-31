import { Text } from "@mantine/core";
import { Link } from "@tanstack/react-router";

import { TicketStatusBadge } from "@/components/TicketBadges";
import type { TicketLink } from "@/types/ticket";

import classes from "./TicketDetail.module.css";

interface TicketLinksProps {
  tickets: TicketLink[];
  emptyText: string;
}

export function TicketLinks({ tickets, emptyText }: TicketLinksProps) {
  if (tickets.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        {emptyText}
      </Text>
    );
  }
  return (
    <ul className={classes.links}>
      {tickets.map(({ id, title, status }) => (
        <li key={id} className={classes.linkRow}>
          <Link to="/tickets/$ticketId" params={{ ticketId: id }} className={classes.textLink}>
            {id} {title}
          </Link>
          <TicketStatusBadge status={status} />
        </li>
      ))}
    </ul>
  );
}
