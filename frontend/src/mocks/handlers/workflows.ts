import { validateWorkflow } from "@/lib/workflowRules";
import type { Workflow, WorkflowGraph } from "@/types/workflow";

import { nextId } from "../database";
import { currentActor } from "../engine/ticketChanges";
import { decideWorkflowRun, rerunWorkflowRun, startWorkflowRun } from "../engine/workflowRuns";
import { findOrThrow, MockApiError } from "../errors";
import { type MockRequest, type MockRoute, readBody, requireText } from "../router";
import { toWorkflowRun, toWorkflowSummary } from "../serializers";

function getWorkflow({ db, params }: MockRequest): Workflow {
  return findOrThrow(db.workflows, params.id, "workflow");
}

function assertValid(graph: WorkflowGraph): void {
  const [issue] = validateWorkflow(graph);
  if (issue) throw new MockApiError(422, "INVALID_WORKFLOW", issue.message);
}

const EMPTY_GRAPH: WorkflowGraph = {
  nodes: [
    {
      id: "start",
      kind: "ticket_created",
      label: "Ticket mới",
      position: { x: 0, y: 0 },
      config: {},
    },
  ],
  edges: [],
};

function createWorkflow({ db, body, at }: MockRequest): Workflow {
  const input = readBody<Workflow>(body);
  const workflow: Workflow = {
    id: nextId(db, "WF"),
    name: requireText(input.name, "name", "Nhập tên workflow."),
    description: input.description?.trim() ?? "",
    status: "draft",
    draft: input.draft ?? structuredClone(EMPTY_GRAPH),
    versions: [],
    updatedAt: at,
  };
  db.workflows.push(workflow);
  return workflow;
}

function updateWorkflow(request: MockRequest): Workflow {
  const workflow = getWorkflow(request);
  const { name, description, draft, status } = readBody<Workflow>(request.body);
  if (name !== undefined) workflow.name = requireText(name, "name", "Nhập tên workflow.");
  if (description !== undefined) workflow.description = description.trim();
  if (draft) workflow.draft = draft;
  if (status && workflow.versions.length === 0) {
    throw new MockApiError(409, "NOT_PUBLISHED", "Xuất bản workflow trước khi bật.");
  }
  if (status) workflow.status = status;
  workflow.updatedAt = request.at;
  return workflow;
}

function publishWorkflow(request: MockRequest): Workflow {
  const workflow = getWorkflow(request);
  assertValid(workflow.draft);
  const version = (workflow.versions.at(-1)?.version ?? 0) + 1;
  workflow.versions.push({
    version,
    publishedAt: request.at,
    publishedBy: currentActor(request.db).name,
    graph: structuredClone(workflow.draft),
  });
  workflow.status = "published";
  workflow.updatedAt = request.at;
  return workflow;
}

function testWorkflow(request: MockRequest) {
  const { db, now } = request;
  const workflow = getWorkflow(request);
  const body = readBody<{ ticketId: string }>(request.body);
  assertValid(workflow.draft);
  const run = startWorkflowRun(db, {
    workflow,
    graph: workflow.draft,
    version: workflow.versions.at(-1)?.version ?? 0,
    ticket: findOrThrow(db.tickets, body.ticketId ?? "", "ticket"),
    isTest: true,
    at: now,
  });
  return toWorkflowRun(run);
}

function decide(approved: boolean) {
  return (request: MockRequest) => {
    const { db, params, now, body } = request;
    const run = findOrThrow(db.workflowRuns, params.id, "lượt chạy workflow");
    const { reason } = readBody<{ reason: string }>(body);
    const checkedReason = approved ? "" : requireText(reason, "reason", "Nhập lý do từ chối.");
    decideWorkflowRun(
      db,
      run,
      { approved, reason: checkedReason },
      { actor: currentActor(db), now },
    );
    return toWorkflowRun(run);
  };
}

export const workflowRoutes: MockRoute[] = [
  {
    method: "GET",
    path: "/workflows",
    handler: ({ db }) => db.workflows.map((workflow) => toWorkflowSummary(db, workflow)),
  },
  { method: "GET", path: "/workflows/:id", handler: getWorkflow },
  { method: "POST", path: "/workflows", handler: createWorkflow },
  { method: "PATCH", path: "/workflows/:id", handler: updateWorkflow },
  {
    method: "DELETE",
    path: "/workflows/:id",
    handler: (request) => {
      const { id } = getWorkflow(request);
      request.db.workflows = request.db.workflows.filter((workflow) => workflow.id !== id);
      return { id };
    },
  },
  { method: "POST", path: "/workflows/:id/test", handler: testWorkflow },
  { method: "POST", path: "/workflows/:id/publish", handler: publishWorkflow },
  {
    method: "GET",
    path: "/workflows/:id/runs",
    handler: ({ db, params }) =>
      db.workflowRuns
        .filter((run) => run.workflowId === params.id)
        .toReversed()
        .map(toWorkflowRun),
  },
  {
    method: "GET",
    path: "/workflow-runs/:id",
    handler: ({ db, params }) =>
      toWorkflowRun(findOrThrow(db.workflowRuns, params.id, "lượt chạy workflow")),
  },
  { method: "POST", path: "/workflow-runs/:id/approve", handler: decide(true) },
  { method: "POST", path: "/workflow-runs/:id/reject", handler: decide(false) },
  {
    method: "POST",
    path: "/workflow-runs/:id/rerun",
    handler: ({ db, params, now }) => {
      const failedRun = findOrThrow(db.workflowRuns, params.id, "lượt chạy workflow");
      return toWorkflowRun(rerunWorkflowRun(db, failedRun, now));
    },
  },
];
