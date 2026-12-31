import { SLA_HOURS } from "@/lib/ticketRules";
import type { TicketPriority } from "@/types/ticket";

export interface QueueEntry {
  priority: TicketPriority;
  slaDueAt: string;
  queuedAt: string;
}

const PRIORITY_POINTS: Record<TicketPriority, number> = { P1: 100, P2: 70, P3: 40, P4: 10 };
const SLA_POINTS = 40;
const POINTS_PER_WAITING_MINUTE = 3;
const HOUR_MS = 3_600_000;
const MINUTE_MS = 60_000;

/**
 * Priority first, then how much of the SLA is used up. Waiting time adds points without a limit,
 * so a P4 ticket cannot be pushed back forever by newer urgent ones.
 */
export function queueScore({ priority, slaDueAt, queuedAt }: QueueEntry, now: number): number {
  const remaining = (Date.parse(slaDueAt) - now) / (SLA_HOURS[priority] * HOUR_MS);
  const usedShare = Math.min(1, Math.max(0, 1 - remaining));
  const waitedMinutes = Math.max(0, now - Date.parse(queuedAt)) / MINUTE_MS;
  return (
    PRIORITY_POINTS[priority] + usedShare * SLA_POINTS + waitedMinutes * POINTS_PER_WAITING_MINUTE
  );
}
