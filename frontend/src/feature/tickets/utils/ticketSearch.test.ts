import { describe, expect, it } from "vitest";

import { TICKET_METRIC_FILTERS } from "@/lib/ticketRules";

import {
  getFilters,
  hasExactFilters,
  parseTicketSearch,
  patchSearch,
  replaceFilters,
} from "./ticketSearch";

describe("parseTicketSearch", () => {
  it("keeps known values and drops everything else", () => {
    const search = parseTicketSearch({
      q: 1001,
      status: ["new", "nope"],
      priority: "P1",
      sla: "late",
      page: -2,
      ai: "nope",
      mine: "yes",
      from: "not a date",
      view: "kanban",
      extra: "x",
    });
    expect(search).toEqual({ q: "1001", status: ["new"], priority: ["P1"], view: "kanban" });
  });

  it("reads the agent and personal filters and passes them on to the API", () => {
    const search = parseTicketSearch({ ai: "needs_human", mine: true, page: 2 });
    expect(search).toEqual({ ai: "needs_human", mine: true, page: 2 });
    expect(getFilters(search)).toEqual({ ai: "needs_human", mine: true });
  });
});

describe("changing the search", () => {
  const search = parseTicketSearch({ q: "sap", page: 3, view: "card", pageSize: 50 });

  it("returns to the first page when a filter changes", () => {
    expect(patchSearch(search, { type: "incident" })).toEqual({
      q: "sap",
      type: "incident",
      view: "card",
      pageSize: 50,
    });
    expect(patchSearch(search, { page: 4 }).page).toBe(4);
  });

  it("swaps all filters for the ones behind a metric", () => {
    const next = replaceFilters(search, TICKET_METRIC_FILTERS.sla_breached);
    expect(next).toEqual({ sla: "breached", view: "card", pageSize: 50 });
    expect(hasExactFilters(next, TICKET_METRIC_FILTERS.sla_breached)).toBe(true);
    expect(hasExactFilters(search, TICKET_METRIC_FILTERS.total)).toBe(false);
  });
});
