import { getSlaState } from "@/lib/ticketRules";

import { emitTicketEvent } from "../automation/events";
import { advanceAutomation } from "../automation/orchestrator";
import { closeResolvedTickets } from "../automation/ticketOutcome";
import type { Database } from "../database";
import { advanceRuns } from "./agentRuns";
import { notify } from "./ticketChanges";
import { advanceWorkflowRuns } from "./workflowRuns";

function warnAboutSla(db: Database, now: number): boolean {
  const dueSoon = db.tickets.filter(
    (ticket) => !ticket.slaWarned && getSlaState(ticket, now) === "warning",
  );
  for (const ticket of dueSoon) {
    ticket.slaWarned = true;
    notify(
      db,
      {
        kind: "sla",
        title: `${ticket.id} sắp quá hạn SLA`,
        message: ticket.title,
        ticketId: ticket.id,
        isUrgent: true,
      },
      new Date(now).toISOString(),
    );
    emitTicketEvent(db, ticket, { kind: "sla_warning" }, now);
  }
  return dueSoon.length > 0;
}

/**
 * Brings the simulation up to `now`. It runs before every request instead of using timers, so a
 * run started before a page refresh still finishes, with the right timestamps.
 */
export function advanceClock(db: Database, now: number): boolean {
  // Agents first: work that ended before the SLA warning must not be treated as still open.
  let hasChanged = advanceAutomation(db, now);
  hasChanged = warnAboutSla(db, now) || hasChanged;
  hasChanged = closeResolvedTickets(db, now) || hasChanged;
  let isMoving = true;
  while (isMoving) {
    const hasRunFinished = advanceRuns(db, now);
    const hasWorkflowMoved = advanceWorkflowRuns(db, now);
    isMoving = hasRunFinished || hasWorkflowMoved;
    hasChanged ||= isMoving;
  }
  return hasChanged;
}
