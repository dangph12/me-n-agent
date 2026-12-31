import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { defaultNodeConfig } from "@/lib/workflowRules";
import type { AppNotification } from "@/types/common";
import type { TicketDetail } from "@/types/ticket";
import type { NodeKind, Workflow, WorkflowGraph, WorkflowRun } from "@/types/workflow";

import { mockFetch } from "../mockFetch";
import { getDatabase, resetDatabase } from "../storage";

async function call<Result>(method: string, path: string, body?: object) {
  const pending = mockFetch(`http://localhost/api${path}`, {
    method,
    body: body ? JSON.stringify(body) : undefined,
  });
  await vi.runAllTimersAsync();
  const response = await pending;
  return { status: response.status, data: (await response.json()) as Result };
}

const wait = (milliseconds: number) => vi.advanceTimersByTimeAsync(milliseconds);

const getRun = async (id: string) => (await call<WorkflowRun>("GET", `/workflow-runs/${id}`)).data;

type Step = [kind: NodeKind, config?: Record<string, string>];

/** Builds one path from "Ticket mới" through the steps; the node ids are the step kinds. */
function toGraph(steps: Step[]): WorkflowGraph {
  const all: Step[] = [["ticket_created"], ...steps];
  return {
    nodes: all.map(([kind, config]) => ({
      id: kind,
      kind,
      label: kind,
      position: { x: 0, y: 0 },
      config: { ...defaultNodeConfig(kind), ...config },
    })),
    edges: steps.map(([kind], index) => ({
      id: kind,
      source: all[index][0],
      target: kind,
      sourceHandle: null,
    })),
  };
}

async function createWorkflow(steps: Step[]): Promise<string> {
  const { data } = await call<Workflow>("POST", "/workflows", {
    name: "Quy trình kiểm thử",
    draft: toGraph(steps),
  });
  return data.id;
}

/** Publishes the steps and creates a ticket that triggers them. */
async function startWorkflow(steps: Step[]): Promise<WorkflowRun> {
  const workflowId = await createWorkflow(steps);
  expect((await call("POST", `/workflows/${workflowId}/publish`)).status).toBe(200);
  await call("POST", "/tickets", {
    title: "Không đồng bộ được dữ liệu bảo hành",
    description: "NewDMS báo lỗi SYNC-503.",
    requesterId: "NYC-01",
    businessUnitId: "PL-01",
    categoryId: "CAT-DMS",
    priority: "P3",
  });
  const { data } = await call<WorkflowRun[]>("GET", `/workflows/${workflowId}/runs`);
  return data[0];
}

async function testWorkflow(steps: Step[], ticketId = "TK-1001"): Promise<WorkflowRun> {
  const workflowId = await createWorkflow(steps);
  return (await call<WorkflowRun>("POST", `/workflows/${workflowId}/test`, { ticketId })).data;
}

const findStep = (run: WorkflowRun, nodeId: NodeKind) =>
  run.nodes.find((step) => step.nodeId === nodeId);

beforeEach(async () => {
  vi.useFakeTimers({ now: new Date("2026-06-15T09:00:00+07:00") });
  localStorage.clear();
  resetDatabase();
  // Published workflows only see every new ticket while the orchestrator is off.
  await call("PATCH", "/automation/settings", { isEnabled: false });
});

afterEach(() => {
  vi.useRealTimers();
});

const AGENT_STEP: Step = ["run_agent", { agentId: "AG-03" }];

describe("retry", () => {
  it("runs the step after it again until the agent is back", async () => {
    await call("POST", "/agents/AG-03/pause");
    const { id } = await startWorkflow([["retry", { times: "3" }], AGENT_STEP]);
    await wait(2500);
    const waiting = await getRun(id);
    expect(waiting.status).toBe("running");
    expect(findStep(waiting, "run_agent")?.detail).toContain("Thử lại sau");

    await call("POST", "/agents/AG-03/activate");
    await wait(20_000);
    const finished = await getRun(id);
    expect(finished.status).toBe("success");
    expect(findStep(finished, "run_agent")?.attempts).toBeGreaterThan(1);
  });

  it("waits twice as long before each new attempt and gives up after the last one", async () => {
    await call("POST", "/agents/AG-03/pause");
    const { id } = await startWorkflow([["retry", { times: "2" }], AGENT_STEP]);
    await wait(30_000);
    const run = await getRun(id);
    expect(run.status).toBe("failed");
    const step = findStep(run, "run_agent");
    expect(step?.attempts).toBe(3);
    expect(step?.durationMs).toBeGreaterThanOrEqual(6000);
    expect(step?.durationMs).toBeLessThan(8000);
  });

  it("starts a new agent run when the first one fails", async () => {
    const { id } = await startWorkflow([["retry"], AGENT_STEP]);
    await wait(1000);
    const started = findStep(await getRun(id), "run_agent")?.agentRunId;
    const agentRun = getDatabase().runs.find((item) => item.id === started);
    if (!agentRun?.plan) throw new Error("The agent run should still be going.");
    agentRun.plan.error = "Công cụ trả về lỗi 503.";
    await wait(20_000);
    const run = await getRun(id);
    expect(run.status).toBe("success");
    expect(findStep(run, "run_agent")).toMatchObject({ attempts: 2 });
    expect(findStep(run, "run_agent")?.agentRunId).not.toBe(started);
  });

  it("does not cover the steps after the next one", async () => {
    await call("POST", "/agents/AG-03/pause");
    const { id } = await startWorkflow([["retry"], ["ocr"], AGENT_STEP]);
    await wait(5000);
    const run = await getRun(id);
    expect(run.status).toBe("failed");
    expect(findStep(run, "run_agent")?.attempts).toBe(1);
  });
});

describe("loop", () => {
  it("runs the next step the set number of times and then goes on", async () => {
    const run = await startWorkflow([["loop", { times: "3" }], ["create_task"], ["ocr"]]);
    await wait(10_000);
    const finished = await getRun(run.id);
    expect(finished.status).toBe("success");
    expect(finished.nodes.map((step) => step.attempts)).toEqual([1, 1, 3, 1]);
    const tasks = getDatabase().tasks.filter((task) => task.ticketId === run.ticketId);
    expect(tasks).toHaveLength(3);
  });

  it("runs an agent once per round", async () => {
    const { id } = await startWorkflow([["loop", { times: "2" }], AGENT_STEP]);
    await wait(20_000);
    expect((await getRun(id)).status).toBe("success");
    expect(getDatabase().runs.filter((item) => item.workflowRunId === id)).toHaveLength(2);
  });
});

describe("two-level approval", () => {
  const approve = (id: string) =>
    call<WorkflowRun & { code: string; message: string }>("POST", `/workflow-runs/${id}/approve`);

  it("needs two different people", async () => {
    const { id } = await startWorkflow([["multi_level_approval"], ["create_task"]]);
    await wait(3000);
    expect(findStep(await getRun(id), "multi_level_approval")?.requiredApprovals).toBe(2);

    const first = await approve(id);
    expect(first.data.status).toBe("waiting_approval");
    expect(findStep(first.data, "multi_level_approval")?.approvedBy).toEqual(["Trần Minh Khôi"]);
    const { data: notifications } = await call<AppNotification[]>("GET", "/notifications");
    expect(notifications.some((item) => item.title.includes("cấp 2/2"))).toBe(true);

    const repeated = await approve(id);
    expect(repeated.status).toBe(409);
    expect(repeated.data.code).toBe("SAME_APPROVER");

    await call("POST", "/me", { technicianId: "KTV-02" });
    const second = await approve(id);
    expect(findStep(second.data, "multi_level_approval")).toMatchObject({
      status: "success",
      approvedBy: ["Trần Minh Khôi", "Lê Thu Hà"],
    });
    await wait(3000);
    expect((await getRun(id)).status).toBe("success");
  });

  it("stops when the second level rejects", async () => {
    const { id } = await startWorkflow([["multi_level_approval"], ["create_task"]]);
    await wait(3000);
    await approve(id);
    await call("POST", "/me", { technicianId: "KTV-02" });
    const { data } = await call<WorkflowRun>("POST", `/workflow-runs/${id}/reject`, {
      reason: "Vượt ngân sách",
    });
    expect(data.status).toBe("cancelled");
    expect(findStep(data, "multi_level_approval")?.detail).toContain("Vượt ngân sách");
    expect(findStep(data, "create_task")).toBeUndefined();
  });

  it("asks one person on the other approval steps", async () => {
    const { id } = await startWorkflow([["cab_approval"], ["ocr"]]);
    await wait(3000);
    expect((await approve(id)).data.status).toBe("running");
  });
});

describe("rerun from the failed step", () => {
  const rerun = (id: string) =>
    call<WorkflowRun & { code: string }>("POST", `/workflow-runs/${id}/rerun`);

  it("keeps the finished steps and continues from the failed one", async () => {
    await call("POST", "/agents/AG-03/pause");
    const { id, ticketId } = await startWorkflow([["create_task"], AGENT_STEP, ["ocr"]]);
    await wait(5000);
    const failed = await getRun(id);
    expect(failed.status).toBe("failed");

    await call("POST", "/agents/AG-03/activate");
    const { data: started } = await rerun(id);
    expect(started.rerunOfId).toBe(id);
    expect(started.nodes.slice(0, 2)).toEqual(failed.nodes.slice(0, 2));
    await wait(10_000);
    const finished = await getRun(started.id);
    expect(finished.status).toBe("success");
    expect(finished.nodes.map((step) => step.nodeId)).toEqual([
      "ticket_created",
      "create_task",
      "run_agent",
      "ocr",
    ]);
    expect(getDatabase().tasks.filter((task) => task.ticketId === ticketId)).toHaveLength(1);
    expect((await getRun(id)).status).toBe("failed");

    expect((await rerun(id)).data.code).toBe("ALREADY_RERUN");
  });

  it("still reaches a parallel branch that had not started", async () => {
    await call("POST", "/agents/AG-03/pause");
    const graph = toGraph([AGENT_STEP, ["ocr"]]);
    graph.edges[1].source = "ticket_created";
    const { data: workflow } = await call<Workflow>("POST", "/workflows", {
      name: "Hai nhánh",
      draft: graph,
    });
    const { data: run } = await call<WorkflowRun>("POST", `/workflows/${workflow.id}/test`, {
      ticketId: "TK-1001",
    });
    await wait(3000);
    expect((await getRun(run.id)).status).toBe("failed");
    await call("POST", "/agents/AG-03/activate");
    const { data: started } = await rerun(run.id);
    await wait(5000);
    const finished = await getRun(started.id);
    expect(finished).toMatchObject({ status: "success", isTest: true });
    expect(findStep(finished, "ocr")?.status).toBe("success");
  });

  it("refuses a run that did not fail", async () => {
    const { id } = await startWorkflow([["ocr"]]);
    await wait(5000);
    const { status, data } = await rerun(id);
    expect(status).toBe(409);
    expect(data.code).toBe("NOT_FAILED");
  });
});

describe("technicians on leave", () => {
  it("counts them as unavailable and gives their ticket to somebody else", async () => {
    const db = getDatabase();
    const ticket = db.tickets.find((item) => item.technicianId === "KTV-01");
    if (!ticket) throw new Error("The demo data should give KTV-01 a ticket.");
    await call("PATCH", "/technicians/KTV-01", { availability: "on_leave" });
    const check: Step = ["condition", { check: "technician_available" }];
    const checked = await testWorkflow([check], ticket.id);
    const assigned = await testWorkflow([["assign_ticket"]], ticket.id);
    await wait(5000);
    expect(findStep(await getRun(checked.id), "condition")?.detail).toBe("Kết quả: Sai");
    expect(findStep(await getRun(assigned.id), "assign_ticket")?.detail).toContain("sẽ gán cho");
  });
});

describe("test runs", () => {
  it("change nothing with retry, loop and approval steps", async () => {
    const before = (await call<TicketDetail>("GET", "/tickets/TK-1001")).data;
    const db = getDatabase();
    const count = () => [db.tasks, db.runs, db.notifications, db.history].map((it) => it.length);
    const countsBefore = count();
    const { id } = await testWorkflow([
      ["loop"],
      ["create_task"],
      ["multi_level_approval"],
      ["retry"],
      AGENT_STEP,
    ]);
    await wait(10_000);
    expect((await getRun(id)).status).toBe("success");
    expect(count()).toEqual(countsBefore);
    expect((await call<TicketDetail>("GET", "/tickets/TK-1001")).data).toEqual(before);
  });
});
