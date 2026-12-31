import { describe, expect, it } from "vitest";

import { SLA_HOURS } from "@/lib/ticketRules";
import type { TicketPriority } from "@/types/ticket";

import { queueScore } from "./queue";

const NOW = Date.parse("2026-06-15T10:00:00.000Z");
const HOUR_MS = 3_600_000;
const iso = (time: number) => new Date(time).toISOString();

const entry = (
  priority: TicketPriority,
  { waitedMinutes = 0, slaHoursLeft = SLA_HOURS[priority] } = {},
) => ({
  priority,
  queuedAt: iso(NOW - waitedMinutes * 60_000),
  slaDueAt: iso(NOW + slaHoursLeft * HOUR_MS),
});

const score = (...input: Parameters<typeof entry>) => queueScore(entry(...input), NOW);

describe("queueScore", () => {
  it("ranks tickets that arrive together by priority", () => {
    const scores = (["P1", "P2", "P3", "P4"] as const).map((priority) => score(priority));
    expect(scores).toEqual(scores.toSorted((left, right) => right - left));
    expect(new Set(scores).size).toBe(4);
  });

  it("lets a P4 that waited long enough pass a new P1", () => {
    expect(score("P4", { waitedMinutes: 29 })).toBeLessThan(score("P1"));
    expect(score("P4", { waitedMinutes: 31 })).toBeGreaterThan(score("P1"));
  });

  it("puts the ticket with less SLA left first at the same priority", () => {
    expect(score("P3", { slaHoursLeft: 2 })).toBeGreaterThan(score("P3", { slaHoursLeft: 20 }));
  });

  it("stops adding SLA points once the ticket is overdue", () => {
    expect(score("P3", { slaHoursLeft: -50 })).toBe(score("P3", { slaHoursLeft: 0 }));
  });
});
