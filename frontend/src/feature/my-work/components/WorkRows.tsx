import { Link } from "@tanstack/react-router";

import { HandoffBadge, IssueStatusBadge } from "@/components/AutomationBadges";
import { PriorityBadge, SlaBadge } from "@/components/TicketBadges";
import { automationApi } from "@/lib/automationApi";
import { AI_STATUS_LABELS, ESCALATION_LABELS } from "@/lib/automationRules";
import type { TicketIssue } from "@/types/automation";
import type { Ticket } from "@/types/ticket";

import { AcceptButton } from "./AcceptButton";

import classes from "./MyWork.module.css";
import tableClasses from "@/components/DataTable.module.css";

function describeProgress({ status, doneCount, issueCount }: Ticket["ai"]): string {
  return issueCount > 0
    ? `AI ${doneCount}/${issueCount} vấn đề`
    : `AI: ${AI_STATUS_LABELS[status]}`;
}

function TicketRow({ ticket, canAccept }: { ticket: Ticket; canAccept: boolean }) {
  const { id, title, priority, ai } = ticket;
  const isWaiting = ai.handoff === "waiting" || ai.handoff === "group_queue";
  return (
    <li className={`${classes.row} ${classes.ticketRow}`}>
      <div className={classes.main}>
        <span className={classes.muted}>{id}</span>
        <Link to="/tickets/$ticketId" params={{ ticketId: id }} className={tableClasses.link}>
          {title}
        </Link>
      </div>
      <PriorityBadge priority={priority} />
      <SlaBadge ticket={ticket} />
      <span className={classes.muted}>{describeProgress(ai)}</span>
      <span>{ai.handoff !== "none" && <HandoffBadge status={ai.handoff} />}</span>
      <span>
        {canAccept && isWaiting && (
          <AcceptButton subject={id} accept={() => automationApi.command(id, "accept")} />
        )}
      </span>
    </li>
  );
}

export function TicketRows({ tickets, canAccept = false }: TicketRowsProps) {
  return (
    <ul className={classes.list}>
      {tickets.map((ticket) => (
        <TicketRow key={ticket.id} ticket={ticket} canAccept={canAccept} />
      ))}
    </ul>
  );
}

interface TicketRowsProps {
  tickets: Ticket[];
  /** Offers to take tickets that were handed over and wait for someone. */
  canAccept?: boolean;
}

function IssueRow({ issue }: { issue: TicketIssue }) {
  const { id, ticketId, title, status, escalation, nextAction } = issue;
  return (
    <li className={`${classes.row} ${classes.issueRow}`}>
      <div className={classes.main}>
        <span className={classes.muted}>{ticketId}</span>
        <Link
          to="/tickets/$ticketId"
          params={{ ticketId }}
          search={{ tab: "issues" }}
          className={tableClasses.link}
        >
          {title}
        </Link>
      </div>
      <IssueStatusBadge status={status} />
      <div className={classes.detail}>
        {escalation && (
          <span>
            Lý do: {ESCALATION_LABELS[escalation.reason]}
            {escalation.detail && `. ${escalation.detail}`}
          </span>
        )}
        {nextAction && <span>Bước tiếp theo: {nextAction}</span>}
      </div>
      <span>
        {status === "escalated" && (
          <AcceptButton subject={`"${title}"`} accept={() => automationApi.acceptIssue(id)} />
        )}
      </span>
    </li>
  );
}

export function IssueRows({ issues }: { issues: TicketIssue[] }) {
  return (
    <ul className={classes.list}>
      {issues.map((issue) => (
        <IssueRow key={issue.id} issue={issue} />
      ))}
    </ul>
  );
}
