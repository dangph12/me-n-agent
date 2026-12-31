import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AgentRun } from "@/types/agent";
import type {
  AutomationMetrics,
  IssueKind,
  MyWork,
  TicketAutomation,
  TicketIssue,
} from "@/types/automation";
import type { AppNotification, Paginated } from "@/types/common";
import type { Ticket, TicketComment, TicketDetail } from "@/types/ticket";

import { mockFetch } from "../mockFetch";
import { getDatabase, resetDatabase } from "../storage";

async function call<Result>(method: string, path: string, body?: object) {
  const pending = mockFetch(`http://localhost/api${path}`, {
    method,
    body: body ? JSON.stringify(body) : undefined,
  });
  // The latency of one request, without letting the simulation run ahead.
  await vi.advanceTimersByTimeAsync(700);
  const response = await pending;
  return { status: response.status, data: (await response.json()) as Result };
}

async function get<Result>(path: string): Promise<Result> {
  return (await call<Result>("GET", path)).data;
}

async function post<Result>(path: string, body?: object): Promise<Result> {
  const { status, data } = await call<Result>("POST", path, body);
  expect(status, JSON.stringify(data)).toBe(200);
  return data;
}

const wait = (milliseconds: number) => vi.advanceTimersByTimeAsync(milliseconds);
const LONG_ENOUGH = 120_000;

const getAutomation = (ticketId: string) =>
  get<TicketAutomation>(`/tickets/${ticketId}/automation`);
const getTicket = (ticketId: string) => get<TicketDetail>(`/tickets/${ticketId}`);
const getRuns = (ticketId: string) => get<AgentRun[]>(`/tickets/${ticketId}/agent-runs`);

async function runScenario(id: string, waitFor = LONG_ENOUGH) {
  const { ticketId } = await post<{ ticketId: string }>(`/automation/scenarios/${id}`);
  await wait(waitFor);
  return ticketId;
}

function pick(automation: TicketAutomation, kind: IssueKind): TicketIssue {
  const issue = automation.issues.find((item) => item.kind === kind);
  if (!issue) throw new Error(`No issue of kind ${kind}`);
  return issue;
}

const statusesOf = (automation: TicketAutomation) =>
  automation.issues.map((issue) => [issue.kind, issue.status]);

function systemValue(key: string) {
  return getDatabase().systems[key];
}

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-06-15T09:00:00+07:00") });
  localStorage.clear();
  resetDatabase();
});

afterEach(() => {
  const blocked = getDatabase().events.filter((event) => event.outcome.startsWith("Đã chặn"));
  expect(blocked).toEqual([]);
  vi.useRealTimers();
});

describe("demo scenarios", () => {
  it("01 unlocks the account, checks it again and resolves the ticket", async () => {
    const id = await runScenario("01");
    const [ticket, automation] = [await getTicket(id), await getAutomation(id)];
    expect(ticket.status).toBe("resolved");
    expect(ticket.ai).toMatchObject({ status: "completed", issueCount: 1, doneCount: 1 });
    expect(automation.issues[0].verification?.isPassed).toBe(true);
    expect(systemValue("unlock_account:NYC-01")).toMatchObject({ isHealthy: true });
    expect(ticket.resolution).toContain("mở khóa");
    const agents = new Set((await getRuns(id)).map((run) => run.agentName));
    expect(agents.size).toBeGreaterThanOrEqual(7);
  });

  it("02 keeps two solved issues and hands only the SAP one to a technician", async () => {
    const id = await runScenario("02");
    const [ticket, automation] = [await getTicket(id), await getAutomation(id)];
    expect(ticket.status).toBe("in_progress");
    expect(ticket.ai).toMatchObject({
      status: "partially_resolved",
      issueCount: 3,
      doneCount: 2,
      handoff: "waiting",
    });
    const sap = pick(automation, "sap_access");
    expect(sap).toMatchObject({ status: "escalated", escalation: { reason: "not_permitted" } });
    expect(sap.technician?.id).toBe(ticket.technicianId);
    expect(sap.match?.explanation).toContain("SAP Authorization");

    // NewDMS signs in with an OTP, so its work starts only after the OTP is fixed.
    const otp = pick(automation, "otp_missing");
    const login = pick(automation, "newdms_login");
    expect(login.dependsOn).toEqual([otp.id]);
    expect(Date.parse(login.actions[0].createdAt)).toBeGreaterThan(
      Date.parse(otp.finishedAt ?? ""),
    );

    await post("/me", { technicianId: ticket.technicianId });
    const [message] = (await get<AppNotification[]>("/notifications")).filter(
      (item) => item.kind === "handoff" && item.ticketId === id,
    );
    expect(message.title).toBe(`AI đã chuyển Ticket ${id} cho bạn`);
    expect(message.message).toContain("Đã xử lý thành công 2/3 vấn đề");
    const work = await get<MyWork>("/my-work");
    expect(work.waiting.map((item) => item.id)).toContain(id);
  });

  it("03 solves both issues side by side", async () => {
    const id = await runScenario("03");
    expect((await getTicket(id)).status).toBe("resolved");
    const { issues } = await getAutomation(id);
    const [first, second] = issues;
    expect(issues.map((issue) => issue.status)).toEqual(["resolved", "resolved"]);
    expect(Date.parse(second.startedAt ?? "")).toBeLessThan(Date.parse(first.finishedAt ?? ""));
  });

  it("04 asks instead of guessing, then continues with the answer", async () => {
    const id = await runScenario("04");
    const automation = await getAutomation(id);
    const [issue] = automation.issues;
    expect(issue.status).toBe("waiting_input");
    expect(issue.confidence).toBeLessThan(70);
    expect((await getTicket(id)).status).toBe("pending");
    const comments = await get<TicketComment[]>(`/tickets/${id}/comments`);
    expect(comments[0].content).toContain("Tên hệ thống");

    await post(`/issues/${issue.id}/reply`, { content: "Tôi không truy cập được Teams." });
    await wait(LONG_ENOUGH);
    expect((await getTicket(id)).status).toBe("resolved");
    expect((await getAutomation(id)).issues).toHaveLength(1);
  });

  it("05 waits for approval, saves its place and resumes", async () => {
    const id = await runScenario("05");
    const [issue] = (await getAutomation(id)).issues;
    expect(issue).toMatchObject({ status: "waiting_approval", approval: { kind: "action" } });
    expect(issue.actions).toEqual([]);
    expect((await getTicket(id)).status).toBe("waiting_approval");

    await post(`/issues/${issue.id}/approve`);
    await wait(LONG_ENOUGH);
    expect((await getTicket(id)).status).toBe("resolved");
    expect((await getAutomation(id)).issues[0].actions).toHaveLength(1);
    expect(getDatabase().licensesLeft).toBe(7);
  });

  it("05 records why an approval was refused and passes the issue on", async () => {
    const id = await runScenario("05");
    const [issue] = (await getAutomation(id)).issues;
    expect((await call("POST", `/issues/${issue.id}/reject`, {})).status).toBe(422);
    await post(`/issues/${issue.id}/reject`, { reason: "Hết ngân sách" });
    await wait(LONG_ENOUGH);
    const [refused] = (await getAutomation(id)).issues;
    expect(refused).toMatchObject({
      status: "escalated",
      escalation: { reason: "approval_rejected", detail: "Hết ngân sách" },
      actions: [],
    });
  });

  it("06 retries a timeout twice, then gives it to NewDMS Support", async () => {
    const id = await runScenario("06");
    const [issue] = (await getAutomation(id)).issues;
    expect(issue).toMatchObject({ status: "escalated", group: { name: "NewDMS Support" } });
    expect(issue.escalation?.reason).toBe("execution_failed");
    const failed = (await getRuns(id)).find((run) => run.purpose === "action");
    expect(failed).toMatchObject({ status: "failed", retryCount: 2 });
    expect(failed?.previousErrors).toHaveLength(2);
    expect((await getTicket(id)).status).not.toBe("resolved");
  });

  it("07 alerts the group at once while the agents keep working", async () => {
    const id = await runScenario("07", 0);
    const ticket = await getTicket(id);
    expect(ticket.priority).toBe("P1");
    expect(ticket.technicianId).not.toBeNull();
    expect(ticket.ai.status).not.toBe("completed");
    const alerts = getDatabase().notifications.filter(
      (item) => item.ticketId === id && item.title.startsWith("Ticket khẩn cấp"),
    );
    expect(alerts.length).toBeGreaterThan(0);
    await wait(LONG_ENOUGH);
    expect((await getAutomation(id)).issues[0]).toMatchObject({
      status: "escalated",
      escalation: { reason: "needs_expert" },
    });
  });

  it("08 skips the best technician when they are on leave", async () => {
    const id = await runScenario("08");
    const { match, technician } = (await getAutomation(id)).issues[0];
    const absent = getDatabase().technicians.find((person) => person.availability === "on_leave");
    expect(match?.excluded).toContainEqual({ name: absent?.name, reason: "Đang nghỉ phép" });
    expect(technician).not.toBeNull();
    expect(technician?.id).not.toBe(absent?.id);
  });

  it("09 leaves the issue with the group and tells the lead when nobody fits", async () => {
    const id = await runScenario("09");
    const automation = await getAutomation(id);
    expect(automation.issues[0]).toMatchObject({ technician: null, group: { name: "SAP AMS" } });
    expect(automation.handoff.status).toBe("group_queue");
    const toLead = getDatabase().notifications.filter(
      (item) => item.ticketId === id && item.recipientId === "KTV-04",
    );
    expect(toLead).toHaveLength(1);
    await post("/me", { technicianId: "KTV-05" });
    expect((await get<MyWork>("/my-work")).waiting.map((item) => item.id)).toContain(id);
    await post(`/tickets/${id}/automation/accept`);
    expect((await getAutomation(id)).issues[0].technician?.id).toBe("KTV-05");
    // The next scenario starts with everybody back.
    await runScenario("01");
    expect(getDatabase().technicians.every((person) => person.availability === "available")).toBe(
      true,
    );
  });

  it("10 uses the fallback agent, and a person where there is none", async () => {
    const id = await runScenario("10");
    const automation = await getAutomation(id);
    expect(pick(automation, "newdms_login")).toMatchObject({
      status: "resolved",
      agent: { name: "Application Agent" },
    });
    expect(pick(automation, "vpn_failure")).toMatchObject({
      status: "escalated",
      escalation: { reason: "agent_paused" },
    });
  });

  it("11 stops unstarted actions on takeover and never overwrites the technician", async () => {
    const id = await runScenario("11", 15_000);
    expect((await getTicket(id)).ai.status).toBe("executing");
    await post(`/tickets/${id}/automation/takeover`);
    const before = await getAutomation(id);
    const actionCount = before.issues.flatMap((issue) => issue.actions).length;
    expect(before.process.isAssisting).toBe(true);
    expect((await getRuns(id)).some((run) => run.status === "cancelled")).toBe(true);
    await wait(LONG_ENOUGH);
    const after = await getAutomation(id);
    expect(after.issues.flatMap((issue) => issue.actions)).toHaveLength(actionCount);
    expect(statusesOf(after)).toEqual(statusesOf(before));

    // Asked for help again, the agent proposes and waits instead of acting.
    const open = after.issues.find((issue) => issue.status === "human_in_progress");
    await post(`/issues/${open?.id}/rerun`);
    await wait(LONG_ENOUGH);
    const helped = (await getAutomation(id)).issues.find((issue) => issue.id === open?.id);
    expect(helped).toMatchObject({ status: "waiting_approval", approval: { kind: "review" } });
  });

  it("12 gives five issues their own outcome", async () => {
    const id = await runScenario("12");
    const automation = await getAutomation(id);
    expect(Object.fromEntries(statusesOf(automation))).toEqual({
      account_locked: "resolved",
      teams_access: "resolved",
      license_request: "waiting_approval",
      dms_lookup: "waiting_input",
      sap_access: "escalated",
    });
    const ticket = await getTicket(id);
    expect(ticket.ai).toMatchObject({ issueCount: 5, doneCount: 2 });
    expect(ticket.priority, "as urgent as its most urgent issue").toBe("P2");
  });
});

describe("handover to people", () => {
  it("finishes a ticket only after every issue is done and confirmed", async () => {
    const id = await runScenario("02");
    const { technicianId } = await getTicket(id);
    await post("/me", { technicianId });
    await post(`/tickets/${id}/automation/accept`);
    const early = await call<{ code: string }>("POST", `/tickets/${id}/status`, {
      status: "resolved",
      resolution: "Xong",
    });
    expect(early.data.code).toBe("OPEN_ISSUES");

    const before = await getAutomation(id);
    const runCount = (await getRuns(id)).length;
    const sap = pick(before, "sap_access");
    await post(`/issues/${sap.id}/complete`, { resolution: "Đã gán vai trò Z_REPORT." });
    await wait(LONG_ENOUGH);
    expect((await getTicket(id)).status).toBe("in_progress");
    await post(`/tickets/${id}/automation/confirm`);
    const ticket = await getTicket(id);
    expect(ticket).toMatchObject({ status: "resolved", ai: { status: "completed", doneCount: 3 } });
    expect(ticket.resolution).toContain("Z_REPORT");
    // Nothing the agents had solved was run again.
    expect(await getRuns(id)).toHaveLength(runCount);
  });

  it("keeps the SLA running while a technician holds one part and another waits", async () => {
    const { id } = await post<Ticket>("/tickets", {
      title: "Cần cấp license Power BI và SAP báo thiếu quyền.",
      description: "Phục vụ báo cáo tháng của phòng kế toán.",
      requesterId: "NYC-01",
      businessUnitId: "PL-01",
      categoryId: "CAT-NET",
      priority: "P3",
    });
    await wait(LONG_ENOUGH);
    const automation = await getAutomation(id);
    expect(automation.issues.map(({ status }) => status).sort()).toEqual([
      "escalated",
      "waiting_approval",
    ]);
    expect((await getTicket(id)).status).toBe("in_progress");
  });

  it("passes an issue to someone else with a reason and a message", async () => {
    const id = await runScenario("02");
    const sap = pick(await getAutomation(id), "sap_access");
    const technicianId = sap.technicianId === "KTV-05" ? "KTV-04" : "KTV-05";
    await post(`/issues/${sap.id}/transfer`, { technicianId, reason: "Đúng chuyên môn hơn" });
    expect((await getTicket(id)).technicianId).toBe(technicianId);
    const received = getDatabase().notifications.filter(
      (item) => item.recipientId === technicianId && item.ticketId === id,
    );
    expect(received.length).toBeGreaterThan(0);
  });

  it("gives a reopened ticket to a person without running the agents again", async () => {
    const id = await runScenario("01");
    const runCount = (await getRuns(id)).length;
    await post(`/tickets/${id}/reopen`);
    await wait(LONG_ENOUGH);
    const [issue] = (await getAutomation(id)).issues;
    expect(issue).toMatchObject({ status: "escalated", escalation: { reason: "reopened" } });
    expect(await getRuns(id)).toHaveLength(runCount);
  });

  it("reruns one failed issue and leaves the others alone", async () => {
    await call("PATCH", "/automation/settings", { faults: { silentFailure: true } });
    const id = await runScenario("03");
    const failed = await getAutomation(id);
    expect(failed.issues.map((issue) => issue.escalation?.reason)).toEqual([
      "verification_failed",
      "verification_failed",
    ]);
    expect((await getTicket(id)).status).not.toBe("resolved");

    await call("PATCH", "/automation/settings", { faults: { silentFailure: false } });
    const [first, second] = failed.issues;
    await post(`/issues/${first.id}/rerun`);
    await wait(LONG_ENOUGH);
    const after = await getAutomation(id);
    expect(after.issues[0].status).toBe("resolved");
    expect(after.issues[1].actions).toHaveLength(second.actions.length);
  });
});

describe("agent configuration", () => {
  it("lets SAP Agent act once the action, the tool and an approval allow it", async () => {
    await call("PATCH", "/agents/AG-13", {
      config: {
        allowedActions: ["grant_sap_role"],
        allowedTools: ["search_knowledge", "read_system", "manage_sap"],
      },
    });
    const id = await runScenario("08");
    const [issue] = (await getAutomation(id)).issues;
    expect(issue.status).toBe("waiting_approval");
    await post(`/issues/${issue.id}/approve`);
    await wait(LONG_ENOUGH);
    expect((await getTicket(id)).status).toBe("resolved");
  });

  it("asks for a review when the threshold is above the agent's confidence", async () => {
    await call("PATCH", "/agents/AG-10", { config: { confidenceThreshold: 99 } });
    const id = await runScenario("01");
    expect((await getAutomation(id)).issues[0]).toMatchObject({
      status: "waiting_approval",
      approval: { kind: "review" },
    });
  });

  it("times out sooner and retries as often as configured", async () => {
    await call("PATCH", "/agents/AG-10", { config: { timeoutSeconds: 2, retryCount: 1 } });
    const id = await runScenario("01");
    const failed = (await getRuns(id)).find((run) => run.purpose === "action");
    expect(failed).toMatchObject({ status: "failed", retryCount: 1 });
  });

  it("does not act at all while nobody can verify the result", async () => {
    await call("POST", "/agents/AG-17/pause");
    const id = await runScenario("01");
    const [issue] = (await getAutomation(id)).issues;
    expect(issue).toMatchObject({ status: "escalated", actions: [] });
  });

  it("falls back to a person when every attempt of an agent fails", async () => {
    await call("PATCH", "/automation/settings", { faults: { agentError: true } });
    const id = await runScenario("01");
    const [issue] = (await getAutomation(id)).issues;
    expect(issue.escalation?.reason).toBe("execution_failed");
    const failed = await get<Paginated<Ticket>>("/tickets?ai=failed");
    expect(failed.items.map((ticket) => ticket.id)).toContain(id);
  });
});

describe("queue and recovery", () => {
  it("continues where it was after a page reload, without repeating work", async () => {
    const id = await runScenario("02", 9000);
    const before = await getRuns(id);
    expect(before.some((run) => run.status === "running" || run.status === "queued")).toBe(true);

    vi.resetModules();
    const reloaded = await import("../mockFetch");
    const load = async <Result>(path: string) => {
      const pending = reloaded.mockFetch(`http://localhost/api${path}`);
      await vi.advanceTimersByTimeAsync(700);
      return (await (await pending).json()) as Result;
    };
    await wait(LONG_ENOUGH);
    const runs = await load<AgentRun[]>(`/tickets/${id}/agent-runs`);
    const automation = await load<TicketAutomation>(`/tickets/${id}/automation`);
    expect(automation.issues.map((issue) => issue.status)).toEqual([
      "resolved",
      "resolved",
      "escalated",
    ]);
    const work = runs
      .filter((run) => run.purpose !== "knowledge")
      .map((run) => `${run.purpose}:${run.issueId}`);
    expect(new Set(work).size).toBe(work.length);
    for (const run of before) expect(runs.map((item) => item.id)).toContain(run.id);
  });

  it("does not start a second process for the same ticket", async () => {
    const id = await runScenario("01", 1000);
    const again = await call<{ code: string }>("POST", `/tickets/${id}/automation/start`);
    expect(again.data.code).toBe("ALREADY_STARTED");
    expect(getDatabase().processes.filter((process) => process.ticketId === id)).toHaveLength(1);
  });

  it("keeps to its limits and still finishes every ticket", async () => {
    await call("PATCH", "/automation/settings", { maxConcurrentTickets: 2, maxConcurrentRuns: 3 });
    const { ticketIds } = await post<{ ticketIds: string[] }>("/automation/bulk", { count: 8 });
    for (let second = 0; second < 15; second += 1) {
      await wait(300);
      const { runs } = await get<{ runs: AgentRun[] }>("/automation/activity");
      expect(runs.length).toBeLessThanOrEqual(3);
    }
    await wait(600_000);
    await get("/automation/activity");
    const statuses = getDatabase()
      .processes.filter((process) => ticketIds.includes(process.ticketId))
      .map((process) => process.status);
    expect(statuses).toHaveLength(8);
    expect(statuses.some((status) => ["queued", "analyzing", "executing"].includes(status))).toBe(
      false,
    );
  });

  it("holds the queue while paused and picks it up again", async () => {
    await call("PATCH", "/automation/settings", { isPaused: true });
    const id = await runScenario("01");
    expect((await getTicket(id)).ai.status).toBe("queued");
    await call("PATCH", "/automation/settings", { isPaused: false });
    await wait(LONG_ENOUGH);
    expect((await getTicket(id)).status).toBe("resolved");
  });

  it("pauses and resumes a single ticket", async () => {
    const id = await runScenario("01", 5000);
    await post(`/tickets/${id}/automation/pause`);
    await wait(LONG_ENOUGH);
    expect((await getTicket(id)).ai.status).toBe("paused");
    await post(`/tickets/${id}/automation/resume`);
    await wait(LONG_ENOUGH);
    expect((await getTicket(id)).status).toBe("resolved");
  });

  it("stays out of the way of small edits and its own changes", async () => {
    const id = await runScenario("02");
    const runCount = (await getRuns(id)).length;
    await call("PATCH", `/tickets/${id}`, { tags: ["ưu tiên"] });
    await post(`/tickets/${id}/comments`, { content: "Đang kiểm tra", visibility: "internal" });
    await wait(LONG_ENOUGH);
    expect(await getRuns(id)).toHaveLength(runCount);
    expect(getDatabase().events.filter((event) => event.ticketId === id).length).toBeLessThan(10);
  });

  it("adds a problem the requester describes later without redoing the first ones", async () => {
    const id = await runScenario("02");
    const { description } = await getTicket(id);
    await call("PATCH", `/tickets/${id}`, {
      description: `${description} VPN cũng không vào được.`,
    });
    await wait(LONG_ENOUGH);
    const automation = await getAutomation(id);
    expect(automation.issues).toHaveLength(4);
    expect(pick(automation, "vpn_failure").status).toBe("resolved");
    expect(pick(automation, "otp_missing").actions).toHaveLength(1);
  });

  it("alerts people when the SLA is running out", async () => {
    const id = await runScenario("05");
    const db = getDatabase();
    const ticket = db.tickets.find((item) => item.id === id);
    // Waiting for approval stops the clock, so the ticket has to be active again first.
    await post(`/tickets/${id}/automation/takeover`);
    if (ticket) ticket.slaDueAt = new Date(Date.now() + 60_000).toISOString();
    await getTicket(id);
    expect(db.notifications.some((item) => item.ticketId === id && item.kind === "sla")).toBe(true);
    expect(db.processes.find((item) => item.ticketId === id)?.isGroupAlerted).toBe(true);
  });

  it("closes resolved tickets only when the policy says so", async () => {
    const id = await runScenario("01");
    await wait(5 * 3_600_000);
    expect((await getTicket(id)).status).toBe("resolved");
    await call("PATCH", "/automation/settings", { autoCloseHours: 2 });
    expect((await getTicket(id)).status).toBe("closed");
  });
});

describe("numbers", () => {
  it("shows the same tickets in the filters and the metrics", async () => {
    await runScenario("01");
    await runScenario("02");
    const metrics = await get<AutomationMetrics>("/automation/metrics");
    const resolved = await get<Paginated<Ticket>>("/tickets?ai=resolved&pageSize=500");
    expect(resolved.total).toBe(metrics.fullyResolved);
    expect(metrics.automationRate).toBeGreaterThan(0);
    expect(metrics.runningAgents + metrics.idleAgents).toBeGreaterThan(0);
  });
});
