import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Agent, AgentOverview, AgentRun } from "@/types/agent";
import type { AppNotification, Paginated } from "@/types/common";
import type {
  BulkResult,
  Ticket,
  TicketDetail,
  TicketHistoryEntry,
  TicketMetrics,
} from "@/types/ticket";
import type { Workflow, WorkflowRun, WorkflowSummary } from "@/types/workflow";

import { mockFetch } from "./mockFetch";
import { getDatabase, resetDatabase } from "./storage";

async function call<Result>(method: string, path: string, body?: object) {
  const pending = mockFetch(`http://localhost/api${path}`, {
    method,
    body: body ? JSON.stringify(body) : undefined,
  });
  await vi.runAllTimersAsync();
  const response = await pending;
  return { status: response.status, data: (await response.json()) as Result };
}

async function get<Result>(path: string): Promise<Result> {
  return (await call<Result>("GET", path)).data;
}

const NEW_TICKET = {
  title: "Không đồng bộ được dữ liệu bảo hành",
  description: "NewDMS báo lỗi SYNC-503 với xe RLDABCDEFGH123456, đại lý DL1008.",
  requesterId: "NYC-01",
  businessUnitId: "PL-01",
  categoryId: "CAT-NET",
  priority: "P4",
};

const createTicket = async () => (await call<TicketDetail>("POST", "/tickets", NEW_TICKET)).data;

const getAgentRuns = (ticketId: string) => get<AgentRun[]>(`/tickets/${ticketId}/agent-runs`);

const wait = (milliseconds: number) => vi.advanceTimersByTimeAsync(milliseconds);

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-06-15T09:00:00+07:00") });
  localStorage.clear();
  resetDatabase();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("seed data", () => {
  it("has the volumes the demo needs", () => {
    const db = getDatabase();
    expect(db.tickets).toHaveLength(100);
    expect(db.agents).toHaveLength(17);
    expect(db.technicians.length).toBeGreaterThanOrEqual(15);
    expect(db.runs.length).toBeGreaterThanOrEqual(300);
    expect(db.articles).toHaveLength(20);
    expect(db.workflows).toHaveLength(4);
    expect(db.notifications.length).toBeGreaterThanOrEqual(30);
  });

  it("spreads tickets over every SLA state and lifecycle status", async () => {
    const metrics = await get<TicketMetrics>("/tickets/metrics");
    expect(Object.values(metrics).every((count) => count > 0)).toBe(true);
  });
});

describe("ticket list", () => {
  it("returns as many rows as the matching metric counts", async () => {
    const metrics = await get<TicketMetrics>("/tickets/metrics");
    const breached = await get<Paginated<Ticket>>("/tickets?sla=breached&pageSize=500");
    const handled = await get<Paginated<Ticket>>("/tickets?handledByAgent=true&pageSize=500");
    expect(breached.items).toHaveLength(metrics.sla_breached);
    expect(handled.items).toHaveLength(metrics.agent_handled);
  });

  it("finds tickets without Vietnamese marks and paginates", async () => {
    const page = await get<Paginated<Ticket>>(
      "/tickets?q=khong%20nhan%20duoc%20ma%20otp&pageSize=3",
    );
    expect(page.total).toBeGreaterThan(3);
    expect(page.items).toHaveLength(3);
    expect(page.items[0].title).toBe("Không nhận được mã OTP");
  });
});

describe("creating a ticket", () => {
  it("leaves new tickets to the workflows while automation is off", async () => {
    await call("PATCH", "/automation/settings", { isEnabled: false });
    const created = await createTicket();
    expect(created.activeRunCount).toBeGreaterThan(0);

    await wait(20_000);
    const ticket = await get<TicketDetail>(`/tickets/${created.id}`);
    expect(ticket.vin).toBe("RLDABCDEFGH123456");
    expect(ticket.dealerCode).toBe("DL1008");
    expect(ticket.errorCode).toBe("SYNC-503");
    expect(ticket.categoryId).toBe("CAT-DMS");
    expect(ticket.technicianId).toBeNull();
    expect(ticket.analysis?.articles.length).toBeGreaterThan(0);

    const routing = (await getAgentRuns(ticket.id)).find((run) => run.agentId === "AG-04");
    expect(routing?.status).toBe("waiting_approval");

    await call("POST", `/runs/${routing?.id}/approve`);
    await wait(10_000);
    const assigned = await get<TicketDetail>(`/tickets/${ticket.id}`);
    expect(assigned.technicianId).not.toBeNull();
    expect(assigned.status).toBe("open");

    const workflowRuns = await get<WorkflowRun[]>(`/tickets/${ticket.id}/workflow-runs`);
    expect(workflowRuns.map((run) => run.status)).toEqual(["success", "success"]);
    const history = await get<TicketHistoryEntry[]>(`/tickets/${ticket.id}/history`);
    expect(history.some((entry) => entry.actor.type === "agent")).toBe(true);
    const notifications = await get<AppNotification[]>("/notifications");
    expect(notifications.some((item) => item.ticketId === ticket.id)).toBe(true);
  });

  it("numbers tickets on their own, whatever else was created in between", async () => {
    const first = await createTicket();
    await wait(20_000);
    const second = await createTicket();
    expect(Number(second.id.slice(3)) - Number(first.id.slice(3))).toBe(1);
  });

  it("rejects a ticket without a title", async () => {
    const { status, data } = await call<{ code: string }>("POST", "/tickets", {
      ...NEW_TICKET,
      title: " ",
    });
    expect(status).toBe(422);
    expect(data.code).toBe("VALIDATION_ERROR");
  });

  it("does not overwrite a field a person has edited", async () => {
    const created = await createTicket();
    await call("PATCH", `/tickets/${created.id}`, { categoryId: "CAT-SAP" });
    await wait(20_000);
    const ticket = await get<TicketDetail>(`/tickets/${created.id}`);
    expect(ticket.categoryId).toBe("CAT-SAP");
    expect(ticket.errorCode).toBe("SYNC-503");
  });
});

describe("agent runs", () => {
  it("keeps a copilot proposal pending until a person applies it", async () => {
    await call("POST", "/agents/AG-02/pause");
    await call("POST", "/agents/AG-09/pause");
    const created = await createTicket();
    const { data: run } = await call<AgentRun>("POST", `/tickets/${created.id}/run-agent`, {
      agentId: "AG-05",
    });
    expect(run.status).toBe("queued");
    await wait(5000);

    const finished = await get<AgentRun>(`/runs/${run.id}`);
    expect(finished).toMatchObject({ status: "success", proposalState: "pending" });
    expect((await get<TicketDetail>(`/tickets/${created.id}`)).categoryId).toBe("CAT-NET");

    await call("POST", `/runs/${run.id}/apply`, { fields: ["categoryId"] });
    const ticket = await get<TicketDetail>(`/tickets/${created.id}`);
    expect(ticket.categoryId).toBe("CAT-DMS");
    expect(ticket.priority).toBe("P4");
    const again = await call<{ code: string }>("POST", `/runs/${run.id}/apply`);
    expect(again.data.code).toBe("NOTHING_TO_APPLY");
  });

  it("records a failure and keeps it after a successful retry", async () => {
    const { data: run } = await call<AgentRun>("POST", "/tickets/TK-1001/run-agent", {
      agentId: "AG-03",
      scenario: "tool_error",
    });
    await wait(5000);
    expect(await get<AgentRun>(`/runs/${run.id}`)).toMatchObject({ status: "failed" });

    await call("POST", `/runs/${run.id}/retry`);
    await wait(5000);
    const retried = await get<AgentRun>(`/runs/${run.id}`);
    expect(retried).toMatchObject({ status: "success", retryCount: 1, error: null });
    expect(retried.previousErrors).toHaveLength(1);
  });

  it("refuses new runs while an agent is paused and warns its workflows", async () => {
    const before = await get<Agent>("/agents/AG-02");
    await call("POST", "/agents/AG-02/pause");
    const { status, data } = await call<{ code: string }>("POST", "/tickets/TK-1001/run-agent", {
      agentId: "AG-02",
    });
    expect(status).toBe(409);
    expect(data.code).toBe("AGENT_NOT_ACTIVE");
    expect((await get<Agent>("/agents/AG-02")).stats.totalRuns).toBe(before.stats.totalRuns);
    const [workflow] = await get<WorkflowSummary[]>("/workflows");
    expect(workflow.unavailableAgents).toEqual(["Classification Agent"]);
  });

  it("needs a reason to reject, then leaves the ticket unchanged", async () => {
    const { items } = await get<Paginated<AgentRun>>("/runs?status=waiting_approval");
    const [run] = items;
    expect((await call("POST", `/runs/${run.id}/reject`, {})).status).toBe(422);
    const rejected = await call<AgentRun>("POST", `/runs/${run.id}/reject`, {
      reason: "Sai nhóm xử lý",
    });
    expect(rejected.data.status).toBe("cancelled");
    expect((await get<TicketDetail>(`/tickets/${run.ticketId}`)).technicianId).toBeNull();
  });

  it("does not touch the ticket or the statistics during a test run", async () => {
    const before = await get<AgentOverview>("/agents/overview");
    const ticketBefore = await get<TicketDetail>("/tickets/TK-1003");
    await call("POST", "/agents/AG-02/test", { ticketId: "TK-1003" });
    await wait(5000);
    expect(await get<AgentOverview>("/agents/overview")).toEqual(before);
    expect((await get<TicketDetail>("/tickets/TK-1003")).updatedAt).toBe(ticketBefore.updatedAt);
  });
});

describe("ticket lifecycle", () => {
  it("blocks jumps the lifecycle does not allow", async () => {
    const ticket = await createTicket();
    const { status, data } = await call<{ code: string }>("POST", `/tickets/${ticket.id}/close`);
    expect(status).toBe(409);
    expect(data.code).toBe("INVALID_TRANSITION");
  });

  it("moves the SLA deadline by the time spent waiting", async () => {
    const { items } = await get<Paginated<Ticket>>("/tickets?status=in_progress&priority=P4,P3,P2");
    const [ticket] = items;
    await call("POST", `/tickets/${ticket.id}/status`, { status: "pending" });
    await wait(3_600_000);
    const { data } = await call<TicketDetail>("POST", `/tickets/${ticket.id}/status`, {
      status: "in_progress",
    });
    const shift = Date.parse(data.slaDueAt) - Date.parse(ticket.slaDueAt);
    expect(shift).toBeGreaterThanOrEqual(3_600_000);
    expect(shift).toBeLessThan(3_610_000);
  });

  it("reports the tickets a bulk action could not change", async () => {
    const closed = await get<Paginated<Ticket>>("/tickets?status=closed");
    const resolved = await get<Paginated<Ticket>>("/tickets?status=resolved");
    const ids = [closed.items[0].id, resolved.items[0].id, "TK-0"];
    const { data } = await call<BulkResult>("POST", "/tickets/bulk-update", {
      ids,
      action: "status",
      status: "closed",
    });
    expect(data.updated).toContain(resolved.items[0].id);
    expect(data.skipped.map((item) => item.id)).toContain("TK-0");
  });

  it("drafts an article when a ticket closes and publishes it after approval", async () => {
    const { items } = await get<Paginated<Ticket>>("/tickets?status=resolved");
    const [ticket] = items;
    await call("POST", `/tickets/${ticket.id}/close`);
    await wait(15_000);
    const [run] = await get<WorkflowRun[]>(`/tickets/${ticket.id}/workflow-runs`);
    expect(run.status).toBe("waiting_approval");
    const findArticle = () =>
      getDatabase().articles.find((article) => article.sourceTicketId === ticket.id);
    expect(findArticle()?.status).toBe("draft");

    await call("POST", `/workflow-runs/${run.id}/approve`);
    await wait(5000);
    await get("/workflows");
    expect(findArticle()?.status).toBe("published");
  });
});

describe("agent configuration", () => {
  it("creates a version per change and restores an earlier one", async () => {
    await call("PATCH", "/agents/AG-01", { config: { confidenceThreshold: 90 } });
    const changed = await get<Agent>("/agents/AG-01");
    expect(changed).toMatchObject({ version: 2, config: { confidenceThreshold: 90 } });
    const { data } = await call<Agent>("POST", "/agents/AG-01/versions/1/restore");
    expect(data).toMatchObject({ version: 3, config: { confidenceThreshold: 60 } });
  });

  it("rejects a schema that is not JSON", async () => {
    const { data } = await call<{ details: Record<string, string> }>("PATCH", "/agents/AG-01", {
      config: { inputSchema: "{ticketId" },
    });
    expect(data.details).toHaveProperty("inputSchema");
  });
});

describe("workflows", () => {
  it("test-runs every sample workflow without changing the ticket", async () => {
    const before = JSON.stringify(getDatabase().tickets[0]);
    for (const { id } of await get<WorkflowSummary[]>("/workflows")) {
      const { data: run } = await call<WorkflowRun>("POST", `/workflows/${id}/test`, {
        ticketId: "TK-1001",
      });
      await wait(20_000);
      expect((await get<WorkflowRun>(`/workflow-runs/${run.id}`)).status).toBe("success");
    }
    expect(JSON.stringify(getDatabase().tickets[0])).toBe(before);
  });

  it("does not publish a workflow with a disconnected node", async () => {
    const workflow = await get<Workflow>("/workflows/WF-01");
    const draft = { ...workflow.draft, edges: workflow.draft.edges.slice(1) };
    await call("PATCH", "/workflows/WF-01", { draft });
    const { status } = await call("POST", "/workflows/WF-01/publish");
    expect(status).toBe(422);
  });
});

describe("persistence and demo scenarios", () => {
  it("writes changes to local storage", async () => {
    const ticket = await createTicket();
    expect(localStorage.getItem("me-n-agent:mock-db")).toContain(ticket.id);
  });

  it("fails lists on demand but keeps the settings reachable", async () => {
    await call("PATCH", "/demo/settings", { scenario: "error" });
    expect((await call("GET", "/tickets")).status).toBe(503);
    expect((await call("PATCH", "/demo/settings", { scenario: "normal" })).status).toBe(200);
    expect((await call("GET", "/tickets")).status).toBe(200);
  });
});
