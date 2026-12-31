import type { HumanFeedback } from "@/types/agent";
import type { TicketHistoryEntry, TicketProposal, TicketRecord } from "@/types/ticket";

import { type Database, nextId, type StoredRun } from "../database";
import { onlyChanges } from "./analysis";
import { describeField, FIELD_LABELS } from "./ticketChanges";

/** Keeps what a person changed in an agent's result, so its thresholds can be tuned later. */
export function recordFeedback(
  db: Database,
  feedback: Omit<HumanFeedback, "id" | "createdAt">,
  at: string,
): void {
  db.feedback.push({ id: nextId(db, "PH"), createdAt: at, ...feedback });
}

/** Lines `changeFields` writes for the fields whose correction says something about an agent. */
const CORRECTION_LINE = /^(Danh mục|Mức ưu tiên|Loại yêu cầu): (.+) → (.+)$/gm;
/** Last line of a change a person made by accepting the proposal of a run. */
const APPLIED_RUN_LINE = /^Lý do: Theo đề xuất từ .* \((RUN-\d+)\)$/m;

function agentBehind(db: Database, { actor, detail }: TicketHistoryEntry): string | undefined {
  if (actor.type === "agent") return actor.id;
  const runId = detail.match(APPLIED_RUN_LINE)?.[1];
  return db.runs.find((run) => run.id === runId)?.agentId;
}

/**
 * Compares the change a person just made with the one before it. Every write to a field leaves a
 * line in the ticket history, whoever made it, so the history knows if an agent set the old value.
 */
export function recordCorrections(
  db: Database,
  ticketId: string,
  { actorName, at }: { actorName: string; at: string },
): void {
  const earlier = db.history.filter(
    (entry) => entry.ticketId === ticketId && entry.action === "Cập nhật ticket",
  );
  const latest = earlier.pop();
  for (const [, field, predicted, corrected] of latest?.detail.matchAll(CORRECTION_LINE) ?? []) {
    const setBy = earlier.findLast(({ detail }) =>
      detail.split("\n").some((line) => line.startsWith(`${field}: `)),
    );
    const agentId = setBy && agentBehind(db, setBy);
    if (!agentId) continue;
    recordFeedback(db, { agentId, ticketId, field, predicted, corrected, actorName }, at);
  }
}

/** Records the proposed values a person left out. Call it once the accepted ones are written. */
export function recordSkippedFields(
  db: Database,
  run: StoredRun,
  ticket: TicketRecord,
  { actorName, at }: { actorName: string; at: string },
): void {
  const proposal = onlyChanges(ticket, run.proposal ?? {});
  for (const field of Object.keys(proposal) as (keyof TicketProposal)[]) {
    const predicted = describeField(field, { ...ticket, ...proposal });
    const corrected = describeField(field, ticket);
    const feedback = { field: FIELD_LABELS[field], predicted, corrected, actorName };
    recordFeedback(db, { agentId: run.agentId, ticketId: ticket.id, ...feedback }, at);
  }
}
