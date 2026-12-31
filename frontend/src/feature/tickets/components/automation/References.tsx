import { UnstyledButton } from "@mantine/core";
import { Link } from "@tanstack/react-router";

import { openArticle } from "@/components/openArticle";
import type { KnowledgeRef } from "@/types/ticket";

import classes from "../detail/TicketDetail.module.css";

const ARTICLE_PREFIX = "KB-";

/** Articles open in a dialog, similar tickets open their own page. */
export function References({ items }: { items: KnowledgeRef[] }) {
  return (
    <ul className={classes.links}>
      {items.map(({ id, title }) => (
        <li key={id}>
          {id.startsWith(ARTICLE_PREFIX) ? (
            <UnstyledButton className={classes.textLink} onClick={() => openArticle(id)}>
              {id} {title}
            </UnstyledButton>
          ) : (
            <Link to="/tickets/$ticketId" params={{ ticketId: id }} className={classes.textLink}>
              {id} {title}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}
