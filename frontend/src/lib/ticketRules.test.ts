import { describe, expect, it } from "vitest";

import type { TicketRecord } from "@/types/ticket";

import { getNextStatuses, getSlaState } from "./ticketRules";

const DUE = "2026-06-15T10:00:00.000Z";
const at = (time: string) => Date.parse(`2026-06-15T${time}:00.000Z`);

const slaTicket = (changes: Partial<TicketRecord> = {}) => ({
  status: "in_progress" as const,
  priority: "P1" as const,
  slaDueAt: DUE,
  slaPausedAt: null,
  resolvedAt: null,
  ...changes,
});

describe("getSlaState", () => {
  it("warns in the last quarter of the SLA, then reports a breach", () => {
    expect(getSlaState(slaTicket(), at("08:59"))).toBe("on_track");
    expect(getSlaState(slaTicket(), at("09:00"))).toBe("warning");
    expect(getSlaState(slaTicket(), at("10:01"))).toBe("breached");
  });

  it("stops counting while the ticket waits for someone else", () => {
    const paused = slaTicket({ status: "pending", slaPausedAt: "2026-06-15T09:30:00.000Z" });
    expect(getSlaState(paused, at("23:00"))).toBe("paused");
  });

  it("judges a finished ticket by when it was resolved, not by the current time", () => {
    const onTime = slaTicket({ status: "closed", resolvedAt: "2026-06-15T09:59:00.000Z" });
    const late = slaTicket({ status: "resolved", resolvedAt: "2026-06-15T10:01:00.000Z" });
    expect(getSlaState(onTime, at("23:00"))).toBe("met");
    expect(getSlaState(late, at("23:00"))).toBe("missed");
  });
});

describe("getNextStatuses", () => {
  it("lets a closed ticket reopen unless it was merged", () => {
    expect(getNextStatuses({ status: "closed", mergedIntoId: null })).toEqual(["in_progress"]);
    expect(getNextStatuses({ status: "closed", mergedIntoId: "TK-1001" })).toEqual([]);
  });
});
